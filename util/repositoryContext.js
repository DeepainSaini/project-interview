const {RepositorySnapshot,RepositoryFile} = require('../models');

async function buildRepositoryContext(interview) {
  const snapshot = await RepositorySnapshot.findOne({
    where: {
      id: interview.repositorySnapshotId,
      projectId: interview.projectId,
    },
    include: [
      {
        model: RepositoryFile,
        attributes: ['path', 'content'],
        separate: true,
        order: [['path', 'ASC']],
      },
    ],
  });

  if (!snapshot || snapshot.RepositoryFiles.length === 0) {
    const error = new Error('Repository snapshot has no saved files.');
    error.publicMessage = error.message;
    error.status = 400;
    throw error;
  }

  const files = snapshot.RepositoryFiles.map(file => {
    const lines = file.content.split(/\r\n|\n|\r/);

    return {
      path: file.path,
      lineCount: lines.length,
      content: lines
        .map((line, index) => `${index + 1}: ${line}`)
        .join('\n'),
    };
  });

  const context = {
    repository: `${snapshot.owner}/${snapshot.repositoryName}`,
    commitSha: snapshot.commitSha,
    files,
  };

  // Import storage limits and AI input limits are different.
  const contextBytes = Buffer.byteLength(
    JSON.stringify(context),
    'utf8'
  );

  if (contextBytes > 60 * 1024) {
    const error = new Error('Repository context exceeds the AI input limit.');
    error.publicMessage =
      'This snapshot contains too much code for one interview. ' +
      'Import a smaller selection of relevant files.';
    error.status = 413;
    throw error;
  }

  return context;
}

async function buildInterviewContext(interview) {
  if (interview.repositorySnapshotId != null) {
    const repositoryContext = await buildRepositoryContext(interview);

    return {
      sourceType: 'repository',
      ...repositoryContext,
    };
  }

  if (!interview.summaryContent?.trim()) {
    throw new Error('Interview has no saved summary context.');
  }

  return {
    sourceType: 'summary',
    projectSummary: interview.summaryContent,
  };
}

module.exports = { buildRepositoryContext,buildInterviewContext };