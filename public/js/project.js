const projectId = window.location.pathname.split('/').pop();

async function loadProject() {
  const message = document.getElementById('project-message');

  try {
    const response = await axios.get(`/api/projects/${projectId}`);
    const project = response.data.project;

    document.getElementById('project-title').textContent = project.title;

    document.getElementById('project-description').textContent =
      project.description || 'No description.';
  } catch (error) {
    if (error.response?.status === 401) {
      window.location.href = '/api/auth';
      return;
    }

    document.getElementById('project-title').textContent = 'Project';

    message.textContent =
      error.response?.data?.message || 'Unable to load project.';
  }
}

loadProject();

const notesInput = document.getElementById('notes');
const readmeInput = document.getElementById('readme');
const notesFields = document.getElementById('notes-fields');
const readmeFields = document.getElementById('readme-fields');

async function loadSources() {
  const message = document.getElementById('sources-message');

  try {
    const response = await axios.get(`/api/projects/${projectId}/sources`);

    notesInput.value = response.data.notes?.content || '';
    readmeInput.value = response.data.readme?.content || '';

    // A new project starts with its first input ready to edit.
    if (!response.data.notes && !response.data.readme) {
      document.getElementById('notes-panel').open = true;
    }

    notesFields.disabled = false;
    readmeFields.disabled = false;
    message.textContent = '';
  } catch (error) {
    if (error.response?.status === 401) {
      window.location.href = '/api/auth';
      return;
    }

    message.textContent = 'Unable to load saved text. Refresh to retry.';
  }
}


document.getElementById('notes-form').addEventListener('submit', async (event) => {
  event.preventDefault();

  const message = document.getElementById('notes-message');
  notesFields.disabled = true;
  message.textContent = 'Saving...';

  try {
    await axios.post(`/api/projects/${projectId}/sources`, {
      sourceType: 'notes',
      content: notesInput.value,
    });

    message.textContent = 'Notes saved.';
    await loadSourceHistory();
  } catch (error) {
    message.textContent =
      error.response?.data?.message || 'Unable to save notes.';
  } finally {
    notesFields.disabled = false;
  }
});


document.getElementById('readme-form').addEventListener('submit', async (event) => {
  event.preventDefault();

  const message = document.getElementById('readme-message');
  readmeFields.disabled = true;
  message.textContent = 'Saving...';

  try {
    await axios.post(`/api/projects/${projectId}/sources`, {
      sourceType: 'readme',
      content: readmeInput.value,
    });

    message.textContent = 'README saved.';
    await loadSourceHistory();
  } catch (error) {
    message.textContent =
      error.response?.data?.message || 'Unable to save README.';
  } finally {
    readmeFields.disabled = false;
  }
});

loadSources();

async function loadSourceHistory() {
  const list = document.getElementById('history-list');
  const message = document.getElementById('history-message');

  message.textContent = 'Loading history...';

  try {
    const response = await axios.get(
      `/api/projects/${projectId}/sources/history`
    );

    list.replaceChildren();

    response.data.history.forEach((version) => {
      const item = document.createElement('li');
      const label = document.createElement('p');
      const button = document.createElement('button');

      const savedAt = new Date(version.createdAt).toLocaleString();

      label.textContent =
        `${version.sourceType} — Snapshot #${version.id} — ${savedAt}`;

      button.type = 'button';
      button.textContent = 'View';

      button.addEventListener('click', () => {
        document.getElementById('history-preview').hidden = false;

        document.getElementById('history-title').textContent =
          `${version.sourceType} — Snapshot #${version.id}`;

        document.getElementById('history-content').textContent =
          version.content;
      });

      item.append(label, button);
      list.appendChild(item);
    });

    message.textContent =
      response.data.history.length === 0 ? 'No saved history yet.' : '';
  } catch (error) {
    if (error.response?.status === 401) {
      window.location.href = '/api/auth';
      return;
    }

    message.textContent = 'Unable to load history. Refresh to retry.';
  }
}

loadSourceHistory();


const summaryInput = document.getElementById('summary-content');
const summaryMessage = document.getElementById('summary-message');
const summaryStatus = document.getElementById('summary-status');
const generateButton = document.getElementById('generate-summary');
const saveSummaryButton = document.getElementById('save-summary');
let currentSummaryId = null;
let savedSummaryContent = '';


async function loadSummary() {
  summaryMessage.textContent = 'Loading summary...';

  try {
    const response = await axios.get(`/api/projects/${projectId}/summary`);
    const summary = response.data.summary;

    if (!summary) {
      summaryMessage.textContent = 'No summary yet. Generate one to begin.';
      return;
    }

    summaryInput.value = summary.content;
    savedSummaryContent = summary.content;
    currentSummaryId = summary.id;
    summaryInput.readOnly = false;
    saveSummaryButton.disabled = false;
    summaryStatus.textContent = `Status: ${summary.status}`;
    summaryMessage.textContent = '';
  } catch (error) {
    if (error.response?.status === 401) {
      window.location.href = '/api/auth';
      return;
    }

    summaryMessage.textContent = 'Unable to load summary.';
  }
}

// Generate and save a new draft.
generateButton.addEventListener('click', async () => {
  generateButton.disabled = true;
  saveSummaryButton.disabled = true;
  summaryInput.readOnly = true;
  summaryMessage.textContent = 'Generating summary. This may take a moment...';

  try {
    const response = await axios.post(
      `/api/projects/${projectId}/summary`
    );

    const summary = response.data.summary;

    summaryInput.value = summary.content;
    savedSummaryContent = summary.content;
    currentSummaryId = summary.id;
    summaryInput.readOnly = false;
    saveSummaryButton.disabled = false;
    summaryStatus.textContent = `Status: ${summary.status}`;
    summaryMessage.textContent = 'New draft generated and saved.';
  } catch (error) {
    if (error.response?.status === 401) {
      window.location.href = '/api/auth';
      return;
    }

    summaryMessage.textContent =
      error.response?.data?.message || 'Unable to generate summary.';
  } finally {
    generateButton.disabled = false;
    saveSummaryButton.disabled = currentSummaryId === null;
    summaryInput.readOnly = currentSummaryId === null;
  }
});

loadSummary();


saveSummaryButton.addEventListener('click', async () => {
  if (currentSummaryId === null) return;

  saveSummaryButton.disabled = true;
  generateButton.disabled = true;
  summaryInput.readOnly = true;
  summaryMessage.textContent = 'Saving changes...';

  try {
    const response = await axios.patch(
      `/api/projects/${projectId}/summary/${currentSummaryId}`,
      {
        content: summaryInput.value,
      }
    );

    summaryStatus.textContent = `Status: ${response.data.summary.status}`;
    summaryMessage.textContent = 'Summary changes saved.';
    savedSummaryContent = response.data.summary.content;
  } catch (error) {
    if (error.response?.status === 401) {
      window.location.href = '/api/auth';
      return;
    }

    summaryMessage.textContent =
      error.response?.data?.message || 'Unable to save changes.';
  } finally {
    saveSummaryButton.disabled = false;
    generateButton.disabled = false;
    summaryInput.readOnly = false;
  }
});

const startInterviewButton = document.getElementById('start-interview');
const interviewsMessage = document.getElementById('interviews-message');
const interviewsList = document.getElementById('interviews-list');

// Only a newly created interview needs question generation before opening.
const openInterview = async (interview, prepareQuestions = false) => {
    if (prepareQuestions && interview.status === 'in_progress') {
        await axios.post(
            `/api/projects/${projectId}/interviews/${interview.id}/questions`,
            {},
            { timeout: 75000 }
        );
    }

    window.location.href =
        `/dashboard/projects/${projectId}/interviews/${interview.id}`;
};

const loadInterviews = async () => {
    interviewsMessage.textContent = 'Loading interviews...';

    try {
        const response = await axios.get(
            `/api/projects/${projectId}/interviews`
        );

        interviewsList.replaceChildren();

        response.data.interviews.forEach(interview => {
            const item = document.createElement('li');
            const label = document.createElement('p');
            const link = document.createElement('a');

            const date = new Date(interview.createdAt).toLocaleString();

            const sourceLabel = interview.repositorySnapshotId !== null
            ? `Code snapshot #${interview.repositorySnapshotId}`
            : `Summary #${interview.summaryVersionId}`;

            label.textContent =
              `Interview #${interview.id} | ${interview.status} | ` +
              `${sourceLabel} | ${date}`;

            link.href =
                `/dashboard/projects/${projectId}/interviews/${interview.id}`;
            link.textContent =
                interview.status === 'completed' ? 'Review interview' : 'Resume';

            item.append(label, link);
            interviewsList.appendChild(item);
        });

        interviewsMessage.textContent =
            response.data.interviews.length === 0 ? 'No interviews yet.' : '';
    } catch (error) {
        if (error.response?.status === 401) {
            window.location.href = '/api/auth';
            return;
        }

        interviewsMessage.textContent = 'Unable to load interviews.';
    }
};

startInterviewButton.addEventListener('click', async () => {
    if (interviewStarting || startInterviewButton.disabled) return;

    if (currentSummaryId === null) {
        interviewsMessage.textContent =
            'Generate and save a summary first.';
        return;
    }

    if (generateButton.disabled || saveSummaryButton.disabled) {
        interviewsMessage.textContent =
            'Wait for the summary operation to finish.';
        return;
    }

    if (summaryInput.value !== savedSummaryContent) {
        interviewsMessage.textContent =
            'Save your summary changes before starting.';
        return;
    }

    startInterviewButton.disabled = true;
    interviewStarting = true;
    updateCodeInterviewControls();
    generateButton.disabled = true;
    saveSummaryButton.disabled = true;
    summaryInput.readOnly = true;

    interviewsMessage.textContent =
        'Starting interview and generating questions...';

    let createdInterview = null;

    try {
        const response = await axios.post(
            `/api/projects/${projectId}/interviews`,
            {
                summaryVersionId: currentSummaryId
            }
        );

        createdInterview = response.data.interview;

        await openInterview(createdInterview, true);
    } catch (error) {
        if (error.response?.status === 401) {
            window.location.href = '/api/auth';
            return;
        }

        if (createdInterview) {
            await loadInterviews();

            interviewsMessage.textContent =
                `Interview #${createdInterview.id} was created, but questions ` +
                'could not be loaded. Use Resume below to retry.';
        } else {
            interviewsMessage.textContent =
                error.response?.data?.message ||
                'Unable to start interview.';
        }
    } finally {
        startInterviewButton.disabled = false;
        generateButton.disabled = false;
        saveSummaryButton.disabled = currentSummaryId === null;
        summaryInput.readOnly = currentSummaryId === null;
        interviewStarting = false;
        updateCodeInterviewControls();
    }
});

loadInterviews();

// Browser Back can restore an old page, including outdated interview statuses.
window.addEventListener('pageshow', (event) => {
    if (event.persisted) return loadInterviews();
});


const repositoryForm = document.getElementById('repository-form');
const repositoryFields = document.getElementById('repository-fields');
const repositoryUrlInput = document.getElementById('repository-url');
const repositoryMessage = document.getElementById('repository-message');
const repositoryPreview = document.getElementById('repository-preview');
const repositoryDetails = document.getElementById('repository-details');
const repositoryFileList = document.getElementById('repository-file-list');
const repositorySelectionCount = document.getElementById(
  'repository-selection-count'
);

const selectAllFilesButton = document.getElementById(
  'repository-select-all'
);

const clearFileSelectionButton = document.getElementById(
  'repository-clear-selection'
);

// The repository metadata returned by the preview API.
let previewedRepository = null;

// A Set stores each selected file path only once.
const selectedRepositoryPaths = new Set();

let repositoryPreviewBusy = false;
const importRepositoryButton = document.getElementById(
  'repository-import'
);

const repositoryImportMessage = document.getElementById(
  'repository-import-message'
);

let repositoryImportBusy = false;

function updateRepositoryControls() {
  const busy = repositoryPreviewBusy || repositoryImportBusy;

  repositoryFields.disabled = busy;

  selectAllFilesButton.disabled =
    busy || !previewedRepository;

  clearFileSelectionButton.disabled =
    busy || !previewedRepository;

  const selectedFiles = previewedRepository
    ? previewedRepository.files.filter(file =>
        selectedRepositoryPaths.has(file.path)
      )
    : [];

  const totalBytes = selectedFiles.reduce(
    (total, file) => total + file.sizeBytes,
    0
  );

  importRepositoryButton.disabled =
    busy ||
    !previewedRepository ||
    selectedFiles.length === 0 ||
    selectedFiles.length > 20 ||
    totalBytes > 500 * 1024;

  repositoryFileList
    .querySelectorAll('input[type="checkbox"]')
    .forEach(checkbox => {
      checkbox.disabled = busy;
    });

  importRepositoryButton.textContent = repositoryImportBusy
    ? 'Importing files...'
    : 'Import selected files';
}

function updateRepositorySelectionCount() {
  const selectedFiles = previewedRepository
    ? previewedRepository.files.filter(file =>
        selectedRepositoryPaths.has(file.path)
      )
    : [];

  const totalBytes = selectedFiles.reduce(
    (total, file) => total + file.sizeBytes,
    0
  );

  let message =
    `${selectedFiles.length} of ` +
    `${previewedRepository?.files.length || 0} files selected · ` +
    `${(totalBytes / 1024).toFixed(1)} KB`;

  if (selectedFiles.length > 20) {
    message += ' — Select no more than 20 files.';
  }

  if (totalBytes > 500 * 1024) {
    message += ' — Reduce the selection to 500 KB or less.';
  }

  repositorySelectionCount.textContent = message;

  updateRepositoryControls();
}

function clearRepositoryPreview() {
  previewedRepository = null;
  selectedRepositoryPaths.clear();

  repositoryFileList.replaceChildren();
  repositoryDetails.textContent = '';
  repositorySelectionCount.textContent = '';
  repositoryImportMessage.textContent = '';
  repositoryPreview.hidden = true;

  updateRepositoryControls();
}

function renderRepositoryFiles() {
  repositoryFileList.replaceChildren();

  for (const file of previewedRepository.files) {
    const item = document.createElement('li');
    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    const pathText = document.createElement('span');
    const sizeText = document.createElement('span');

    label.className = 'repository-file-label';

    checkbox.type = 'checkbox';
    checkbox.className = 'repository-file-checkbox';
    checkbox.value = file.path;
    checkbox.checked = selectedRepositoryPaths.has(file.path);

    pathText.className = 'repository-file-path';
    pathText.textContent = file.path;

    sizeText.className = 'repository-file-size';
    sizeText.textContent = `${(file.sizeBytes / 1024).toFixed(1)} KB`;

    checkbox.addEventListener('change', () => {
      if (checkbox.checked) {
        selectedRepositoryPaths.add(file.path);
      } else {
        selectedRepositoryPaths.delete(file.path);
      }

      updateRepositorySelectionCount();
    });

    label.append(checkbox, pathText, sizeText);
    item.appendChild(label);
    repositoryFileList.appendChild(item);
  }

  updateRepositorySelectionCount();
}

repositoryForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  if (repositoryPreviewBusy || repositoryImportBusy) return;

  const repositoryUrl = repositoryUrlInput.value.trim();

  if (!repositoryUrl) {
    repositoryMessage.textContent = 'Enter a GitHub repository URL.';
    return;
  }

  repositoryPreviewBusy = true;
  repositoryFields.disabled = true;
  clearRepositoryPreview();

  repositoryMessage.textContent = 'Loading repository files...';

  try {
    const response = await axios.post(
      `/api/projects/${projectId}/repository/preview`,
      { repositoryUrl },
      { timeout: 60000 }
    );

    previewedRepository = response.data.repository;

    repositoryDetails.textContent =
      `${previewedRepository.owner}/` +
      `${previewedRepository.repositoryName} · ` +
      `Branch: ${previewedRepository.branch} · ` +
      `Commit: ${previewedRepository.commitSha.slice(0, 7)}`;

    renderRepositoryFiles();
    repositoryPreview.hidden = false;

    repositoryMessage.textContent =
      previewedRepository.files.length > 0
        ? 'Preview loaded. Choose the files you want to import.'
        : 'No supported files were found in this repository.';
  } catch (error) {
    clearRepositoryPreview();

    if (error.response?.status === 401) {
      window.location.href = '/api/auth';
      return;
    }

    repositoryMessage.textContent =
      error.response?.data?.message ||
      'Unable to preview the repository. Please try again.';
  } finally {
    repositoryPreviewBusy = false;
    updateRepositoryControls();
  }
});

selectAllFilesButton.addEventListener('click', () => {
  if (!previewedRepository) return;

  for (const file of previewedRepository.files) {
    selectedRepositoryPaths.add(file.path);
  }

  renderRepositoryFiles();
});

clearFileSelectionButton.addEventListener('click', () => {
  selectedRepositoryPaths.clear();
  renderRepositoryFiles();
});

// Changing the URL invalidates the previous repository's file selection.
repositoryUrlInput.addEventListener('input', () => {
  clearRepositoryPreview();
  repositoryMessage.textContent = '';
});


importRepositoryButton.addEventListener('click', async () => {
  if (
    repositoryPreviewBusy ||
    repositoryImportBusy ||
    !previewedRepository ||
    importRepositoryButton.disabled
  ) {
    return;
  }

  // Capture this selection before starting the request.
  const payload = {
    repositoryUrl: previewedRepository.repositoryUrl,
    commitSha: previewedRepository.commitSha,
    selectedPaths: [...selectedRepositoryPaths],
  };

  repositoryImportBusy = true;
  repositoryImportMessage.textContent =
    'Downloading and saving selected files...';

  updateRepositoryControls();

  try {
    const response = await axios.post(
      `/api/projects/${projectId}/repository/import`,
      payload
    );

    const { snapshot, files } = response.data;

    // Clear the selection after success.
    selectedRepositoryPaths.clear();
    renderRepositoryFiles();

    repositoryImportMessage.textContent =
      `Imported ${files.length} files successfully. ` +
      `Saved as snapshot #${snapshot.id}.`;

    await loadRepositorySnapshots(snapshot.id);
  } catch (error) {
    if (error.response?.status === 401) {
      window.location.href = '/api/auth';
      return;
    }

    repositoryImportMessage.textContent = error.response
      ? (
          error.response.data?.message ||
          'Unable to import selected files.'
        )
      : (
          'Could not confirm the import result. ' +
          'Check saved snapshots before retrying.'
        );
  } finally {
    repositoryImportBusy = false;
    updateRepositoryControls();
  }
});

updateRepositoryControls();

const snapshotsList = document.getElementById(
  'repository-snapshots-list'
);

const snapshotsMessage = document.getElementById(
  'snapshots-message'
);

const selectedSnapshotMessage = document.getElementById(
  'selected-snapshot-message'
);

let selectedRepositorySnapshotId = null;
const startCodeInterviewButton = document.getElementById(
  'start-code-interview'
);

const codeInterviewMessage = document.getElementById(
  'code-interview-message'
);

// Shared by both interview start buttons.
let interviewStarting = false;

function updateSelectedSnapshotMessage() {
  selectedSnapshotMessage.textContent =
    selectedRepositorySnapshotId === null
      ? ''
      : `Selected snapshot #${selectedRepositorySnapshotId}.`;

  updateCodeInterviewControls();
}

function renderRepositorySnapshots(snapshots) {
  snapshotsList.replaceChildren();

  for (const snapshot of snapshots) {
    const item = document.createElement('li');
    const label = document.createElement('label');
    const radio = document.createElement('input');
    const title = document.createElement('span');
    const metadata = document.createElement('p');
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    const fileList = document.createElement('ul');

    item.className = 'repository-snapshot-item';
    label.className = 'repository-snapshot-choice';
    metadata.className = 'repository-snapshot-meta';
    fileList.className = 'repository-snapshot-files';

    radio.type = 'radio';
    radio.name = 'repository-snapshot';
    radio.value = String(snapshot.id);
    radio.checked = snapshot.id === selectedRepositorySnapshotId;

    radio.addEventListener('change', () => {
      selectedRepositorySnapshotId = snapshot.id;
      updateSelectedSnapshotMessage();
    });

    title.textContent =
      `Snapshot #${snapshot.id} — ` +
      `${snapshot.owner}/${snapshot.repositoryName}`;

    const files = snapshot.RepositoryFiles || [];

    const totalBytes = files.reduce(
      (total, file) => total + file.sizeBytes,
      0
    );

    metadata.textContent =
      `Commit: ${snapshot.commitSha.slice(0, 7)} · ` +
      `${files.length} files · ` +
      `${(totalBytes / 1024).toFixed(1)} KB · ` +
      new Date(snapshot.createdAt).toLocaleString();

    summary.textContent = 'View imported file paths';

    for (const file of files) {
      const fileItem = document.createElement('li');
      fileItem.textContent = file.path;
      fileList.appendChild(fileItem);
    }

    label.append(radio, title);
    details.append(summary, fileList);
    item.append(label, metadata, details);
    snapshotsList.appendChild(item);
  }

  updateSelectedSnapshotMessage();
}

async function loadRepositorySnapshots(preferredSnapshotId = null) {
  snapshotsMessage.textContent = 'Loading saved snapshots...';

  try {
    const response = await axios.get(
      `/api/projects/${projectId}/repository/snapshots`
    );

    const snapshots = response.data.snapshots;

    const desiredId =
      preferredSnapshotId ?? selectedRepositorySnapshotId;

    const desiredSnapshotExists = snapshots.some(
      snapshot => snapshot.id === desiredId
    );

    selectedRepositorySnapshotId = desiredSnapshotExists
      ? desiredId
      : (snapshots[0]?.id ?? null);

    renderRepositorySnapshots(snapshots);

    snapshotsMessage.textContent = snapshots.length === 0
      ? 'No repository files imported yet.'
      : '';
  } catch (error) {
    selectedRepositorySnapshotId = null;
    snapshotsList.replaceChildren();
    updateSelectedSnapshotMessage();

    if (error.response?.status === 401) {
      window.location.href = '/api/auth';
      return;
    }

    snapshotsMessage.textContent =
      'Unable to load saved snapshots. Refresh to retry.';
  }
}

loadRepositorySnapshots();

function updateCodeInterviewControls() {
  startCodeInterviewButton.disabled =
    interviewStarting ||
    selectedRepositorySnapshotId === null;

  snapshotsList
    .querySelectorAll('input[type="radio"]')
    .forEach(radio => {
      radio.disabled = interviewStarting;
    });
}

startCodeInterviewButton.addEventListener('click', async () => {
  if (
    interviewStarting ||
    startCodeInterviewButton.disabled ||
    selectedRepositorySnapshotId === null
  ) {
    return;
  }

  // Capture the selected source for this request.
  const snapshotId = selectedRepositorySnapshotId;

  interviewStarting = true;
  startInterviewButton.disabled = true;
  updateCodeInterviewControls();

  codeInterviewMessage.textContent =
    'Starting code interview and generating questions...';

  let createdInterview = null;

  try {
    const response = await axios.post(
      `/api/projects/${projectId}/interviews`,
      {
        repositorySnapshotId: snapshotId,
      }
    );

    createdInterview = response.data.interview;

    // Your existing helper generates questions, then opens the page.
    await openInterview(createdInterview, true);
  } catch (error) {
    if (error.response?.status === 401) {
      window.location.href = '/api/auth';
      return;
    }

    if (createdInterview) {
      await loadInterviews();

      const reason =
        error.response?.data?.message ||
        'Questions could not be loaded.';

      codeInterviewMessage.textContent =
        `Interview #${createdInterview.id} was created. ` +
        `${reason} Find it in Existing interviews below. ` +
        'Use Resume to open it and retry question generation.';
    } else {
      codeInterviewMessage.textContent =
        error.response?.data?.message ||
        'Unable to confirm interview creation. ' +
        'Refresh the interview list before trying again.';
    }
  } finally {
    interviewStarting = false;
    startInterviewButton.disabled = false;
    updateCodeInterviewControls();
  }
});

updateCodeInterviewControls();

