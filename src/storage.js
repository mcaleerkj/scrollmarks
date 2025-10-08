/**
 * Storage helpers for chrome.storage.sync operations
 */

const STORAGE_KEYS = {
  MARKS: 'marks',
  SETTINGS: 'settings'
};

const DEFAULT_SETTINGS = {
  scope: 'page',
  showGutter: false
};

// Settings management
async function getSettings() {
  try {
    const result = await chrome.storage.sync.get(STORAGE_KEYS.SETTINGS);
    return { ...DEFAULT_SETTINGS, ...result[STORAGE_KEYS.SETTINGS] };
  } catch (error) {
    console.error('Error getting settings:', error);
    return DEFAULT_SETTINGS;
  }
}

async function setSettings(settings) {
  try {
    await chrome.storage.sync.set({
      [STORAGE_KEYS.SETTINGS]: { ...DEFAULT_SETTINGS, ...settings }
    });
    return true;
  } catch (error) {
    console.error('Error saving settings:', error);
    return false;
  }
}

// Key generation based on scope
function getPageKey() {
  const location = window.location;
  return `${location.origin}${location.pathname}${location.search}${location.hash}`;
}

function getHostKey() {
  return window.location.host;
}

// Get ChatGPT conversation key
function getChatGptConversationKey() {
  // Try to extract conversation ID from URL
  const url = window.location.href;
  
  // ChatGPT URLs typically look like: https://chatgpt.com/c/[conversation-id]
  const conversationMatch = url.match(/\/c\/([a-f0-9-]+)/);
  if (conversationMatch) {
    return `chatgpt-conversation-${conversationMatch[1]}`;
  }
  
  // If no conversation ID, try to use the current URL hash or generate one
  // This handles cases where ChatGPT might not have a conversation ID in the URL
  if (url.includes('chatgpt.com')) {
    // Try to find a conversation identifier in the DOM
    const conversationElement = document.querySelector('[data-testid="conversation"]');
    if (conversationElement) {
      // Use the conversation element's content or attributes to create a unique key
      const conversationTitle = document.querySelector('title')?.textContent || '';
      const urlHash = window.location.hash || '';
      return `chatgpt-${btoa(conversationTitle + urlHash).slice(0, 16)}`;
    }
  }
  
  // Fallback to page key
  return getPageKey();
}

async function getKey(scope = null) {
  if (!scope) {
    const settings = await getSettings();
    scope = settings.scope;
  }
  
  // Special handling for ChatGPT conversations
  if (window.location.hostname.includes('chatgpt.com') || window.location.hostname.includes('chat.openai.com')) {
    return getChatGptConversationKey();
  }
  
  return scope === 'host' ? getHostKey() : getPageKey();
}

// Marks management
async function loadMarks(key = null) {
  try {
    if (!key) {
      key = await getKey();
    }

    if (!key) {
      console.error('No storage key available');
      return [];
    }

    const result = await chrome.storage.sync.get(STORAGE_KEYS.MARKS);
    const allMarks = result[STORAGE_KEYS.MARKS] || {};
    const marks = allMarks[key] || [];
    
    // Validate marks structure
    if (Array.isArray(marks)) {
      return marks.filter(mark => 
        mark && 
        typeof mark === 'object' && 
        mark.id && 
        mark.title && 
        typeof mark.proportion === 'number'
      );
    }
    
    console.warn('Invalid marks structure for key:', key);
    return [];
  } catch (error) {
    console.error('Error loading marks:', error);
    // If sync storage fails, try local storage as fallback
    try {
      const result = await chrome.storage.local.get(STORAGE_KEYS.MARKS);
      const allMarks = result[STORAGE_KEYS.MARKS] || {};
      return allMarks[key] || [];
    } catch (fallbackError) {
      console.error('Fallback storage also failed:', fallbackError);
      return [];
    }
  }
}

async function saveMarks(key, marks) {
  try {
    if (!key) {
      key = await getKey();
    }

    const result = await chrome.storage.sync.get(STORAGE_KEYS.MARKS);
    const allMarks = result[STORAGE_KEYS.MARKS] || {};
    allMarks[key] = marks;

    await chrome.storage.sync.set({
      [STORAGE_KEYS.MARKS]: allMarks
    });
    return true;
  } catch (error) {
    console.error('Error saving marks:', error);
    return false;
  }
}

async function addMark(mark) {
  try {
    const key = await getKey();
    const marks = await loadMarks(key);
    marks.push(mark);
    return await saveMarks(key, marks);
  } catch (error) {
    console.error('Error adding mark:', error);
    return false;
  }
}

async function updateMark(markId, updates) {
  try {
    const key = await getKey();
    const marks = await loadMarks(key);
    const index = marks.findIndex(mark => mark.id === markId);

    if (index === -1) return false;

    marks[index] = { ...marks[index], ...updates };
    return await saveMarks(key, marks);
  } catch (error) {
    console.error('Error updating mark:', error);
    return false;
  }
}

async function deleteMark(markId) {
  try {
    const key = await getKey();
    const marks = await loadMarks(key);
    const filteredMarks = marks.filter(mark => mark.id !== markId);
    return await saveMarks(key, filteredMarks);
  } catch (error) {
    console.error('Error deleting mark:', error);
    return false;
  }
}

async function getAllKeys() {
  try {
    const result = await chrome.storage.sync.get(STORAGE_KEYS.MARKS);
    const allMarks = result[STORAGE_KEYS.MARKS] || {};
    return Object.keys(allMarks);
  } catch (error) {
    console.error('Error getting all keys:', error);
    return [];
  }
}

async function exportMarks(key = null) {
  try {
    if (!key) {
      key = await getKey();
    }
    const marks = await loadMarks(key);
    return {
      key,
      marks,
      exportedAt: new Date().toISOString(),
      version: '1.0.0'
    };
  } catch (error) {
    console.error('Error exporting marks:', error);
    return null;
  }
}

async function importMarks(data, mode = 'merge') {
  try {
    if (!data.marks || !Array.isArray(data.marks)) {
      throw new Error('Invalid import data format');
    }

    const key = data.key || await getKey();
    let existingMarks = [];

    if (mode === 'merge') {
      existingMarks = await loadMarks(key);
    }

    // Filter out duplicates by ID when merging
    const newMarks = data.marks.filter(newMark =>
      !existingMarks.some(existing => existing.id === newMark.id)
    );

    const finalMarks = mode === 'replace' ? data.marks : [...existingMarks, ...newMarks];
    return await saveMarks(key, finalMarks);
  } catch (error) {
    console.error('Error importing marks:', error);
    return false;
  }
}

async function clearMarks(key = null) {
  try {
    if (!key) {
      key = await getKey();
    }
    return await saveMarks(key, []);
  } catch (error) {
    console.error('Error clearing marks:', error);
    return false;
  }
}

// Export functions for use in other scripts
window.ScrollMarksStorage = {
  getSettings,
  setSettings,
  getKey,
  getPageKey,
  getHostKey,
  getChatGptConversationKey,
  loadMarks,
  saveMarks,
  addMark,
  updateMark,
  deleteMark,
  getAllKeys,
  exportMarks,
  importMarks,
  clearMarks
};