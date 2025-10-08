# Privacy Policy for Scroll Marks

**Effective Date**: January 2025  
**Last Updated**: January 2025

## Overview

Scroll Marks is committed to protecting your privacy. This privacy policy explains how we handle data when you use our Chrome extension.

## Data We Collect

### No Personal Data Collection
Scroll Marks **does not collect, store, or transmit any personal data**. We do not:
- Track your browsing activity
- Collect your personal information
- Send data to external servers
- Use analytics or tracking tools

### Local Data Storage Only
The extension stores data locally on your device using Chrome's built-in storage APIs:

- **Scroll Marks**: Your custom scroll marks (position, title, creation date)
- **Settings**: Your preferences (scope settings, gutter visibility)
- **Page Information**: URLs and page titles for organizing marks

## How We Use Data

### Local Storage
All data is stored locally using:
- `chrome.storage.sync` - Syncs across your Chrome browsers when signed in
- `chrome.storage.local` - Stores data on the current device only

### Data Processing
- **Marks Creation**: Processed locally to create scroll position markers
- **Navigation**: Used locally to scroll to saved positions
- **Settings**: Applied locally to customize the extension behavior

## Data Sharing

**We do not share your data with anyone.** Your scroll marks and settings remain private and are only accessible to you through your Chrome browser.

## Data Security

- All data is stored locally on your device
- No network transmission of your data
- Uses Chrome's secure storage APIs
- No external dependencies or third-party services

## Your Rights

You have complete control over your data:

### Access Your Data
- View all marks through the extension interface
- Export your marks as JSON files
- Access settings through the options page

### Delete Your Data
- Delete individual marks through the extension
- Clear all marks for specific pages or sites
- Uninstall the extension to remove all data

### Export Your Data
- Export marks to JSON files for backup
- Import marks from JSON files
- Transfer data between browsers using Chrome sync

## Chrome Sync

If you're signed into Chrome with sync enabled:
- Your marks and settings sync across your devices
- Sync is controlled by your Chrome account settings
- You can disable sync for this extension in Chrome settings

## Permissions

The extension requests minimal permissions:

- **storage**: Save and restore your scroll marks
- **activeTab**: Access current page content to create marks
- **scripting**: Inject scroll mark functionality
- **contextMenus**: Add right-click menu options
- **commands**: Enable keyboard shortcuts

## Third-Party Services

Scroll Marks does not use any third-party services, analytics, or tracking tools.

## Updates to This Policy

We may update this privacy policy occasionally. Changes will be posted here with an updated effective date.

## Contact Us

If you have questions about this privacy policy, please contact us through:
- GitHub Issues: [https://github.com/scrollmarks/scrollmarks-extension/issues](https://github.com/scrollmarks/scrollmarks-extension/issues)
- GitHub Discussions: [https://github.com/scrollmarks/scrollmarks-extension/discussions](https://github.com/scrollmarks/scrollmarks-extension/discussions)

## Compliance

This privacy policy complies with:
- Chrome Web Store Developer Program Policies
- General Data Protection Regulation (GDPR)
- California Consumer Privacy Act (CCPA)
- Other applicable privacy laws

---

**Scroll Marks Team**  
January 2025
