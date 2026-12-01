const {Project,RepositorySnapshot,RepositoryFile,sequelize,} = require('../models');
const {previewRepository,fetchRepositoryFiles} = require('../util/githubClient');

const previewRepositoryFiles = async (req, res) => {
  const projectId = Number(req.params.id);
  const { repositoryUrl } = req.body || {};

  if (!Number.isSafeInteger(projectId) || projectId < 1) {
    return res.status(400).json({
      message: 'Invalid project ID.',
    });
  }

  if (
    typeof repositoryUrl !== 'string' ||
    repositoryUrl.length > 500
  ) {
    return res.status(400).json({
      message: 'Provide a valid GitHub repository URL.',
    });
  }

  try {
    const project = await Project.findOne({
      where: {
        id: projectId,
        userId: req.session.userId,
      },
    });

    if (!project) {
      return res.status(404).json({
        message: 'Project not found.',
      });
    }

    const repository = await previewRepository(repositoryUrl);

    return res.json({ repository });
  } catch (error) {
    if (error.publicMessage) {
      return res.status(error.status).json({
        message: error.publicMessage,
      });
    }

    const githubStatus = error.response?.status;

    if (githubStatus === 404) {
      return res.status(404).json({
        message: 'Public repository or its default branch was not found.',
      });
    }

    if (githubStatus === 409) {
      return res.status(400).json({
        message: 'This repository may be empty and cannot be previewed.',
      });
    }

    if (githubStatus === 403 || githubStatus === 429) {
      return res.status(503).json({
        message: 'GitHub denied the request or its rate limit was reached. Try later.',
      });
    }

    console.error('Repository preview failed:', error.name);

    return res.status(502).json({
      message: 'Unable to load the repository from GitHub. Please retry.',
    });
  }
};

const importRepositoryFiles = async (req, res) => {
  const projectId = Number(req.params.id);

  const {
    repositoryUrl,
    commitSha,
    selectedPaths,
  } = req.body || {};

  if (!Number.isSafeInteger(projectId) || projectId < 1) {
    return res.status(400).json({
      message: 'Invalid project ID.',
    });
  }

  if (
    typeof repositoryUrl !== 'string' ||
    repositoryUrl.length > 500 ||
    typeof commitSha !== 'string' ||
    !/^[a-f0-9]{40}$/i.test(commitSha)
  ) {
    return res.status(400).json({
      message: 'Provide a repository URL and valid commit SHA.',
    });
  }

  if (
    !Array.isArray(selectedPaths) ||
    selectedPaths.length === 0
  ) {
    return res.status(400).json({
      message: 'Select at least one file.',
    });
  }

  if (selectedPaths.length > 20) {
    return res.status(413).json({
      message: 'You can import up to 20 files at a time.',
    });
  }

  if (
    selectedPaths.some(filePath =>
      typeof filePath !== 'string' ||
      filePath.length === 0 ||
      filePath.length > 512
    )
  ) {
    return res.status(400).json({
      message: 'Selected file paths are invalid.',
    });
  }

  if (new Set(selectedPaths).size !== selectedPaths.length) {
    return res.status(400).json({
      message: 'Selected file paths must not contain duplicates.',
    });
  }

  try {
    const project = await Project.findOne({
      where: {
        id: projectId,
        userId: req.session.userId,
      },
    });

    if (!project) {
      return res.status(404).json({
        message: 'Project not found.',
      });
    }

    // Finish network requests before opening the DB transaction.
    const { repository, files } = await fetchRepositoryFiles({
      repositoryUrl,
      commitSha,
      selectedPaths,
    });

    const snapshot = await sequelize.transaction(
      async transaction => {
        const createdSnapshot = await RepositorySnapshot.create({
          projectId,
          owner: repository.owner,
          repositoryName: repository.repositoryName,
          branch: repository.branch,
          commitSha: repository.commitSha,
        }, { transaction });

        await RepositoryFile.bulkCreate(
          files.map(file => ({
            snapshotId: createdSnapshot.id,
            path: file.path,
            blobSha: file.blobSha,
            sizeBytes: file.sizeBytes,
            content: file.content,
          })),
          {
            transaction,
            validate: true,
          }
        );

        return createdSnapshot;
      }
    );

    return res.status(201).json({
      message: 'Repository files imported successfully.',
      snapshot: {
        id: snapshot.id,
        projectId: snapshot.projectId,
        owner: snapshot.owner,
        repositoryName: snapshot.repositoryName,
        commitSha: snapshot.commitSha,
        createdAt: snapshot.createdAt,
      },
      files: files.map(file => ({
        path: file.path,
        sizeBytes: file.sizeBytes,
      })),
    });
  } catch (error) {
    if (error.publicMessage) {
      return res.status(error.status).json({
        message: error.publicMessage,
      });
    }

    const githubStatus = error.response?.status;

    if (githubStatus === 404) {
      return res.status(404).json({
        message: 'Repository, commit, or file was not found on GitHub.',
      });
    }

    if (githubStatus === 403 || githubStatus === 429) {
      return res.status(503).json({
        message:
          'GitHub denied the request or its rate limit was reached. Try later.',
      });
    }

    console.error('Repository import failed:', error.name);

    return res.status(error.isAxiosError ? 502 : 500).json({
      message: 'Unable to import repository files. Please retry.',
    });
  }
};

const getRepositorySnapshots = async (req, res) => {
  const projectId = Number(req.params.id);

  if (!Number.isSafeInteger(projectId) || projectId < 1) {
    return res.status(400).json({
      message: 'Invalid project ID.',
    });
  }

  try {
    const project = await Project.findOne({
      where: {
        id: projectId,
        userId: req.session.userId,
      },
    });

    if (!project) {
      return res.status(404).json({
        message: 'Project not found.',
      });
    }

    const snapshots = await RepositorySnapshot.findAll({
      where: { projectId },
      attributes: [
        'id',
        'owner',
        'repositoryName',
        'branch',
        'commitSha',
        'createdAt',
      ],
      order: [['id', 'DESC']],
      limit: 20,
      include: [
        {
          model: RepositoryFile,
          attributes: ['id', 'path', 'sizeBytes'],
          separate: true,
          order: [['path', 'ASC']],
        },
      ],
    });

    return res.json({ snapshots });
  } catch (error) {
    console.error('Loading repository snapshots failed:', error.name);

    return res.status(500).json({
      message: 'Unable to load saved repository snapshots.',
    });
  }
};

module.exports = { previewRepositoryFiles,importRepositoryFiles,getRepositorySnapshots };