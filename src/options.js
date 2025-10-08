/**
 * Options page functionality for Scroll Marks extension
 */

document.addEventListener('DOMContentLoaded', init);

let currentSettings = {};
let selectedFile = null;

async function init() {
  try {
    // Load current settings
    currentSettings = await window.ScrollMarksStorage.getSettings();

    // Populate form with current settings
    populateForm();

    // Update current scope display
    updateCurrentScopeDisplay();

    // Attach event listeners
    attachEventListeners();

    showStatus('Settings loaded successfully', 'success');
  } catch (error) {
    console.error('Failed to initialize options:', error);
    showStatus('Failed to load settings', 'error');
  }
}

function populateForm() {
  // Set scope selector
  const scopeSelect = document.getElementById('scope-select');
  scopeSelect.value = currentSettings.scope || 'page';

  // Set gutter checkbox
  const showGutterCheckbox = document.getElementById('show-gutter');
  showGutterCheckbox.checked = currentSettings.showGutter || false;
}

async function updateCurrentScopeDisplay() {
  try {
    const currentKey = await window.ScrollMarksStorage.getKey(currentSettings.scope);
    const scopeElement = document.getElementById('current-scope-value');

    if (currentSettings.scope === 'host') {
      scopeElement.textContent = `Host: ${currentKey}`;
    } else {
      scopeElement.textContent = `Page: ${currentKey}`;
    }
  } catch (error) {
    console.error('Failed to update scope display:', error);
    document.getElementById('current-scope-value').textContent = 'Unable to determine';
  }
}

function attachEventListeners() {
  // Settings changes
  document.getElementById('scope-select').addEventListener('change', handleScopeChange);
  document.getElementById('show-gutter').addEventListener('change', handleGutterChange);

  // Import/Export
  document.getElementById('export-button').addEventListener('click', handleExport);
  document.getElementById('import-file').addEventListener('change', handleFileSelect);
  document.getElementById('import-button').addEventListener('click', handleImport);

  // Clear data
  document.getElementById('clear-button').addEventListener('click', handleClear);
}

async function handleScopeChange(event) {
  try {
    const newScope = event.target.value;
    currentSettings.scope = newScope;

    const success = await window.ScrollMarksStorage.setSettings(currentSettings);

    if (success) {
      updateCurrentScopeDisplay();
      showStatus('Scope setting updated', 'success');
    } else {
      showStatus('Failed to update scope setting', 'error');
    }
  } catch (error) {
    console.error('Error updating scope:', error);
    showStatus('Error updating scope setting', 'error');
  }
}

async function handleGutterChange(event) {
  try {
    const showGutter = event.target.checked;
    currentSettings.showGutter = showGutter;

    const success = await window.ScrollMarksStorage.setSettings(currentSettings);

    if (success) {
      showStatus('Gutter setting updated', 'success');
    } else {
      showStatus('Failed to update gutter setting', 'error');
    }
  } catch (error) {
    console.error('Error updating gutter setting:', error);
    showStatus('Error updating gutter setting', 'error');
  }
}

async function handleExport() {
  try {
    const exportData = await window.ScrollMarksStorage.exportMarks();

    if (!exportData) {
      showStatus('No marks to export', 'error');
      return;
    }

    const dataStr = JSON.stringify(exportData, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    // Create download link
    const link = document.createElement('a');
    link.href = url;

    // Generate filename
    const scope = currentSettings.scope === 'host' ? 'host' : 'page';
    const timestamp = new Date().toISOString().split('T')[0];
    link.download = `scroll-marks-${scope}-${timestamp}.json`;

    // Trigger download
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Clean up
    URL.revokeObjectURL(url);

    showStatus(`Exported ${exportData.marks.length} marks`, 'success');
  } catch (error) {
    console.error('Export error:', error);
    showStatus('Failed to export marks', 'error');
  }
}

function handleFileSelect(event) {
  const file = event.target.files[0];
  selectedFile = file;

  const importButton = document.getElementById('import-button');
  const importModeContainer = document.getElementById('import-mode');

  if (file) {
    importButton.disabled = false;
    importModeContainer.style.display = 'flex';

    // Show file info
    showFileInfo(file);
  } else {
    importButton.disabled = true;
    importModeContainer.style.display = 'none';
    clearFileInfo();
  }
}

function showFileInfo(file) {
  // Remove existing file info
  clearFileInfo();

  const fileInfo = document.createElement('div');
  fileInfo.className = 'file-info';
  fileInfo.id = 'file-info';
  fileInfo.innerHTML = `
    <strong>Selected file:</strong> ${file.name}<br>
    <strong>Size:</strong> ${(file.size / 1024).toFixed(1)} KB<br>
    <strong>Modified:</strong> ${new Date(file.lastModified).toLocaleDateString()}
  `;

  const importContainer = document.getElementById('import-file').parentNode;
  importContainer.appendChild(fileInfo);
}

function clearFileInfo() {
  const existingInfo = document.getElementById('file-info');
  if (existingInfo) {
    existingInfo.remove();
  }
}

async function handleImport() {
  if (!selectedFile) {
    showStatus('Please select a file to import', 'error');
    return;
  }

  try {
    const text = await readFileAsText(selectedFile);
    const data = JSON.parse(text);

    // Validate data structure
    if (!data.marks || !Array.isArray(data.marks)) {
      throw new Error('Invalid file format: missing marks array');
    }

    // Get import mode
    const importMode = document.querySelector('input[name="import-mode"]:checked').value;

    // Perform import
    const success = await window.ScrollMarksStorage.importMarks(data, importMode);

    if (success) {
      const modeText = importMode === 'merge' ? 'merged' : 'replaced';
      showStatus(`Successfully ${modeText} ${data.marks.length} marks`, 'success');

      // Clear file selection
      document.getElementById('import-file').value = '';
      selectedFile = null;
      document.getElementById('import-button').disabled = true;
      document.getElementById('import-mode').style.display = 'none';
      clearFileInfo();
    } else {
      showStatus('Failed to import marks', 'error');
    }
  } catch (error) {
    console.error('Import error:', error);

    if (error instanceof SyntaxError) {
      showStatus('Invalid JSON file format', 'error');
    } else {
      showStatus(error.message || 'Failed to import marks', 'error');
    }
  }
}

function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => resolve(event.target.result);
    reader.onerror = (error) => reject(error);
    reader.readAsText(file);
  });
}

async function handleClear() {
  const confirmed = confirm(
    'Are you sure you want to delete all marks for the current scope?\n\n' +
    'This action cannot be undone.'
  );

  if (!confirmed) return;

  try {
    const success = await window.ScrollMarksStorage.clearMarks();

    if (success) {
      showStatus('All marks cleared successfully', 'success');
    } else {
      showStatus('Failed to clear marks', 'error');
    }
  } catch (error) {
    console.error('Clear error:', error);
    showStatus('Error clearing marks', 'error');
  }
}

function showStatus(message, type = 'success') {
  const statusElement = document.getElementById('status-message');
  statusElement.textContent = message;
  statusElement.className = `status-message status-${type}`;
  statusElement.style.display = 'block';

  // Auto-hide after 5 seconds
  setTimeout(() => {
    statusElement.style.display = 'none';
  }, 5000);
}

// Handle storage changes from other tabs/windows
chrome.storage.onChanged.addListener(async (changes) => {
  if (changes.settings) {
    currentSettings = await window.ScrollMarksStorage.getSettings();
    populateForm();
    updateCurrentScopeDisplay();
  }
});