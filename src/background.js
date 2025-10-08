/**
 * Scroll Marks - Background Service Worker
 *
 * Installation: chrome://extensions → Developer Mode → Load unpacked → select project folder
 * Test context menu and shortcuts on any long page.
 */

let contextMenuCreated = false;

chrome.runtime.onInstalled.addListener(() => {
  createContextMenu();
});

chrome.runtime.onStartup.addListener(() => {
  createContextMenu();
});

function createContextMenu() {
  if (contextMenuCreated) return;

  try {
    chrome.contextMenus.create({
      id: "add_mark_here",
      title: "Add Scroll Mark (here)",
      contexts: ["page", "selection", "link", "image", "editable"]
    });
    contextMenuCreated = true;
  } catch (error) {
    console.error("Failed to create context menu:", error);
  }
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "add_mark_here" && tab?.id) {
    sendMessageToTab(tab.id, { type: "ADD_MARK_AT_CURRENT_SCROLL" });
  }
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (!tab?.id) return;

  try {
    switch (command) {
      case "add_mark_shortcut":
        sendMessageToTab(tab.id, { type: "ADD_MARK_AT_CURRENT_SCROLL" });
        break;
      case "toggle_panel":
        sendMessageToTab(tab.id, { type: "TOGGLE_HUD" });
        break;
    }
  } catch (error) {
    console.error("Command error:", error);
  }
});

async function sendMessageToTab(tabId, message) {
  try {
    await chrome.tabs.sendMessage(tabId, message);
  } catch (error) {
    // Tab might not have content script loaded yet
    console.log("Message send failed, tab may not be ready:", error.message);
  }
}

// Handle extension icon click to inject content script if needed
chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id) return;

  try {
    await chrome.tabs.sendMessage(tab.id, { type: "PING" });
  } catch (error) {
    // Content script not loaded, inject it
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["src/common.js", "src/storage.js", "src/content.js"]
      });

      await chrome.scripting.insertCSS({
        target: { tabId: tab.id },
        files: ["src/ui.css"]
      });
    } catch (injectError) {
      console.error("Failed to inject content script:", injectError);
    }
  }
});