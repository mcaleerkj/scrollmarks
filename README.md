# Scroll Marks - Chrome Extension

A production-quality Manifest V3 Chrome extension that lets users drop named tick marks tied to the current scroll position of any webpage and jump back to them later.

## Features

### Core Functionality
- **Add Marks**: Right-click anywhere on a page and select "Add Scroll Mark (here)" to create a mark at the current scroll position
- **Keyboard Shortcuts**:
  - `Alt+M` to add a mark at current position
  - `Alt+Shift+M` to toggle the HUD panel
- **Smart Titles**: Auto-suggests nearby heading text or defaults to "Mark N"
- **Floating HUD**: Minimal floating button with expandable panel to manage marks
- **Smooth Scrolling**: Click any mark to smoothly scroll back to that position
- **ChatGPT Integration**: Automatic conversation detection with separate mark sets for each chat
- **Conversation Display**: Shows which ChatGPT conversation you're viewing marks for

### Mark Management
- **Search & Filter**: Search marks by title using the built-in search box
- **Rename & Delete**: Easy inline controls for each mark
- **Pin Panel**: Keep the HUD open while browsing
- **Persistence**: Marks are saved per page or per host (configurable)

### Storage Options
- **Page Scope** (default): Separate marks for each unique URL
- **Host Scope**: Group marks across all pages from the same domain
- **Cloud Sync**: Uses `chrome.storage.sync` for cross-device synchronization

### Import/Export
- Export marks to JSON for backup
- Import marks from JSON files
- Merge or replace options during import

### Optional Features
- **Overlay Gutter**: Thin right-edge visual rail showing mark positions (disabled by default)
- **Responsive Design**: Works on mobile and desktop
- **Dark Theme Support**: Respects system preferences
- **Accessibility**: ARIA labels and keyboard navigation

## Installation

1. Open Chrome and navigate to `chrome://extensions`
2. Enable "Developer mode" in the top right
3. Click "Load unpacked"
4. Select the `ScrollMarks` project folder
5. The extension icon should appear in your toolbar

## Usage

### Adding Marks
1. **Right-click method**: Right-click anywhere on a webpage → select "Add Scroll Mark (here)"
2. **Keyboard shortcut**: Press `Alt+M`
3. Enter a title for your mark (or accept the suggested title)
4. Your mark is saved and synced

### Managing Marks
1. Click the floating 📍 button (bottom-right) to open the HUD
2. Or press `Alt+Shift+M` to toggle the panel
3. **Jump**: Click "Jump" next to any mark
4. **Rename**: Click "Rename" to change the title
5. **Delete**: Click "Delete" to remove a mark
6. **Search**: Use the search box to filter marks by title

### Configuration
1. Right-click the extension icon → "Options"
2. **Scope**: Choose between Page or Host grouping
3. **Gutter**: Enable/disable the overlay gutter
4. **Import/Export**: Backup and restore your marks

## File Structure

```
ScrollMarks/
├── manifest.json           # Extension configuration
├── src/
│   ├── background.js       # Service worker (context menus, commands)
│   ├── content.js          # Main HUD and mark management
│   ├── storage.js          # Chrome storage helpers
│   ├── common.js           # Utility functions
│   ├── ui.css             # Styles for HUD and components
│   ├── options.html       # Options page
│   └── options.js         # Options page functionality
├── assets/
│   ├── icon16.png         # 16x16 icon
│   ├── icon48.png         # 48x48 icon
│   └── icon128.png        # 128x128 icon
└── README.md              # This file
```

## Development

### Architecture
- **MV3 Service Worker**: Handles context menus and keyboard shortcuts
- **Content Script**: Injected into all pages, manages HUD and user interactions
- **Storage Layer**: Abstracted chrome.storage.sync operations
- **Modular Design**: Clean separation of concerns, utility functions

### Key Components

#### Background Script (`background.js`)
- Creates context menu items
- Handles keyboard command registration
- Routes messages to content scripts
- Defensive error handling for tab messaging

#### Content Script (`content.js`)
- Floating HUD button and collapsible panel
- Mark creation, editing, and deletion
- Smooth scrolling and position calculations
- DOM observers for content changes
- Optional gutter overlay

#### Storage (`storage.js`)
- Settings management (scope, gutter visibility)
- Mark CRUD operations
- Import/export functionality
- Cross-device sync via chrome.storage.sync

#### Utilities (`common.js`)
- Debounce/throttle for performance
- Smooth scrolling with fallbacks
- Smart title generation from nearby headings
- Document metrics and scroll calculations

### Performance Considerations
- **Throttled Observers**: Scroll and resize handlers are throttled
- **Debounced Updates**: DOM mutations are debounced
- **Minimal DOM**: Clean, lightweight HTML structure
- **CSS Transitions**: Hardware-accelerated animations
- **Memory Management**: Event listeners cleaned up properly

### Browser Support
- Chrome 88+ (Manifest V3 requirement)
- All modern Chromium-based browsers
- Graceful fallbacks for older browser features

## Testing

### Manual Testing Checklist
1. **Installation**: Load unpacked extension without errors
2. **Context Menu**: Right-click → "Add Scroll Mark" appears and works
3. **Keyboard Shortcuts**:
   - `Alt+M` adds marks
   - `Alt+Shift+M` toggles HUD
4. **Mark Operations**:
   - Create marks with custom titles
   - Jump to marks (smooth scroll)
   - Rename marks
   - Delete marks
   - Search/filter marks
5. **Settings**:
   - Switch between page/host scope
   - Toggle gutter overlay
   - Import/export functionality
6. **Persistence**: Marks survive page refresh and browser restart
7. **Cross-tab**: Changes sync between tabs immediately

### Test Pages
- Long articles (news sites, documentation)
- Single-page applications (Gmail, GitHub)
- Dynamic content (social media feeds)
- Mobile responsive pages

## Security & Privacy

- **No Network Requests**: All data stored locally
- **No External Dependencies**: Pure vanilla JavaScript
- **Minimal Permissions**: Only required Chrome APIs
- **Sandboxed**: Content scripts run in isolated context
- **User Control**: All data export/import controlled by user

## Known Limitations

- **Native Scrollbar**: Cannot intercept OS scrollbar context menu (Chrome limitation)
- **SPA Detection**: Basic MutationObserver for single-page apps
- **Storage Limits**: chrome.storage.sync has quota limits (100KB per key)
- **Iframe Content**: Marks work on main frame only

## Future Enhancements

- **Smart Titles**: Better heading detection algorithms
- **Mark Categories**: Group marks by topics/projects
- **Collaborative Marks**: Share marks between team members
- **Advanced Search**: Full-text search within mark content
- **Mark Analytics**: Usage patterns and insights

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly on multiple sites
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For issues, questions, or feature requests, please open an issue on the GitHub repository.

---

**Version**: 1.0.0
**Author**: Staff Chrome Extension Engineer
**Last Updated**: 2025-09-27