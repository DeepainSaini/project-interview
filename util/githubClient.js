const axios = require('axios');
const path = require('node:path');

const github = axios.create({
  baseURL: 'https://api.github.com',
  timeout: 15000,
  maxContentLength: 4 * 1024 * 1024,
  maxRedirects: 0,
  headers: {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'RehearseIt',
  },
});

function previewError(message, status = 400) {
  const error = new Error(message);
  error.publicMessage = message;
  error.status = status;
  return error;
}

const supportedExtensions = new Set([
  '.js', '.cjs', '.mjs', '.jsx',
  '.ts', '.tsx', '.json',
  '.md', '.txt', '.html', '.css', '.sql',
]);

const excludedFolders = new Set([
  'node_modules', 'vendor', 'dist', 'build',
  'coverage', '.git', '.next',
]);

function isSupportedFile(file) {
  // Only regular files; exclude directories, symlinks, and submodules.
  if (
    file.type !== 'blob' ||
    !['100644', '100755'].includes(file.mode)
  ) {
    return false;
  }

  const parts = file.path.toLowerCase().split('/');
  const filename = parts[parts.length - 1];

  if (parts.some(part => excludedFolders.has(part))) return false;

  if (
    filename.startsWith('.env') ||
    ['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml'].includes(filename) ||
    filename.endsWith('.min.js') ||
    filename.endsWith('.min.css')
  ) {
    return false;
  }

  return (
    supportedExtensions.has(path.posix.extname(filename)) &&
    Number.isInteger(file.size) &&
    file.size > 0 &&
    file.size <= 100 * 1024
  );
}

async function previewRepository(repositoryUrl,requestedCommitSha = null) {
  // Accept a repository root URL, not an arbitrary downloadable URL.
   if (requestedCommitSha !== null && !/^[a-f0-9]{40}$/i.test(requestedCommitSha)) {
        throw previewError('Invalid commit SHA.');
    }
  const match = repositoryUrl.trim().match(
    /^https:\/\/github\.com\/([a-z0-9-]+)\/([a-z0-9_.-]+)\/?$/i
  );

  if (!match) {
    throw previewError(
      'Use a URL like https://github.com/owner/repository'
    );
  }

  const owner = match[1];
  const repository = match[2].replace(/\.git$/i, '');

  if (!repository || repository === '.' || repository === '..') {
    throw previewError('Invalid repository name.');
  }

  const repositoryPath =
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repository)}`;

  const { data: repo } = await github.get(repositoryPath);

  if (repo.private) {
    throw previewError('Only public repositories are supported.');
  }

  const commitReference = requestedCommitSha || repo.default_branch;

  const { data: commit } = await github.get(
    `${repositoryPath}/commits/${encodeURIComponent(commitReference)}`
  );

  const { data: tree } = await github.get(
    `${repositoryPath}/git/trees/${commit.commit.tree.sha}`,
    { params: { recursive: '1' } }
  );

  if (tree.truncated || tree.tree.length > 5000) {
    throw previewError(
      'This repository is too large for the initial import feature.',
      413
    );
  }

  const files = tree.tree
    .filter(isSupportedFile)
    .map(file => ({
      path: file.path,
      sizeBytes: file.size,
      blobSha: file.sha,
    }))
    .sort((a, b) => a.path.localeCompare(b.path));

  if (files.length > 200) {
    throw previewError(
      'This repository exceeds the preview limit of 200 supported files.',
      413
    );
  }

  return {
    owner: repo.owner.login,
    repositoryName: repo.name,
    repositoryUrl: repo.html_url,
    branch: repo.default_branch,
    commitSha: commit.sha,
    files,
  };
}

async function fetchRepositoryFiles({repositoryUrl,commitSha,selectedPaths}) {
  // Re-fetch the tree at the requested commit.
  // Never trust file metadata supplied by the browser.
  const repository = await previewRepository(repositoryUrl, commitSha);

  const availableFiles = new Map(
    repository.files.map(file => [file.path, file])
  );

  const selectedFiles = selectedPaths.map(filePath => {
    const file = availableFiles.get(filePath);

    if (!file) {
      throw previewError(
        `File is unavailable or unsupported: ${filePath}`
      );
    }

    if (file.path.length > 512) {
      throw previewError('A selected file path is too long.');
    }

    return file;
  });

  const totalSize = selectedFiles.reduce(
    (total, file) => total + file.sizeBytes,
    0
  );

  if (totalSize > 500 * 1024) {
    throw previewError(
      'Selected files exceed the total import limit of 500 KB.',
      413
    );
  }

  const repositoryPath =
    `/repos/${encodeURIComponent(repository.owner)}/` +
    `${encodeURIComponent(repository.repositoryName)}`;

  const files = [];
  let downloadedBytes = 0;

  for (const file of selectedFiles) {
    // This blob SHA comes from GitHub's tree, not from the client.
    const { data: blob } = await github.get(
      `${repositoryPath}/git/blobs/${file.blobSha}`
    );

    if (
      blob.encoding !== 'base64' ||
      typeof blob.content !== 'string'
    ) {
      throw previewError(
        `Unable to read file contents: ${file.path}`,
        502
      );
    }

    const buffer = Buffer.from(blob.content, 'base64');

    if (
      buffer.length !== file.sizeBytes ||
      buffer.length > 100 * 1024
    ) {
      throw previewError(
        `File size is invalid or exceeds 100 KB: ${file.path}`,
        413
      );
    }

    downloadedBytes += buffer.length;

    if (downloadedBytes > 500 * 1024) {
      throw previewError('Import exceeds 500 KB.', 413);
    }

    let content;

    try {
      content = new TextDecoder('utf-8', {
        fatal: true,
        ignoreBOM: true,
      }).decode(buffer);
    } catch {
      throw previewError(
        `Only UTF-8 text files are supported: ${file.path}`
      );
    }

    if (content.includes('\u0000')) {
      throw previewError(
        `Binary files are not supported: ${file.path}`
      );
    }

    files.push({
      path: file.path,
      blobSha: file.blobSha,
      sizeBytes: buffer.length,
      content,
    });
  }

  return { repository, files };
}

module.exports = { previewRepository, fetchRepositoryFiles };