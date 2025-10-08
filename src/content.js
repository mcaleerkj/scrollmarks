/**
 * Content script for Scroll Marks extension
 * Handles HUD, mark management, and user interactions
 */

// Prevent double initialization
if (window.scrollMarksInitialized) {
  // Already initialized, just respond to messages
} else {
  window.scrollMarksInitialized = true;

  // State management
  let marks = [];
  let hudOpen = false;
  let settings = {};
  let currentKey = '';
  let lastDetectedKey = '';

  // DOM elements
  let hudButton = null;
  let hudPanel = null;
  let gutter = null;

  // Fix marks with incorrect proportions
  async function fixExistingMarks() {
    let needsUpdate = false;
    const allScrollable = findAllScrollableElements();
    const activeScrollElement = allScrollable.reduce((max, current) => {
      return current.scrollHeight > max.scrollHeight ? current : max;
    }, { scrollTop: 0, scrollHeight: 0, clientHeight: 0 });

    const currentMaxScroll = activeScrollElement.scrollHeight - activeScrollElement.clientHeight;

    for (const mark of marks) {
      // Fix marks with proportion > 1 (clearly wrong)
      if (mark.proportion > 1 && currentMaxScroll > 0) {
        const newProportion = mark.absoluteY / currentMaxScroll;
        console.log(`Fixing mark "${mark.title}": ${mark.proportion} → ${newProportion}`);
        mark.proportion = newProportion;
        needsUpdate = true;
      }
    }

    if (needsUpdate) {
      await window.ScrollMarksStorage.saveMarks(currentKey, marks);
      console.log('Fixed existing marks with incorrect proportions');
    }
  }

  // Initialize the extension
  async function init() {
    try {
      // Check if required dependencies are available
      if (!window.ScrollMarksStorage) {
        console.error('ScrollMarksStorage not available');
        return;
      }

      settings = await window.ScrollMarksStorage.getSettings();
      currentKey = await window.ScrollMarksStorage.getKey();
      lastDetectedKey = currentKey;
      
      if (!currentKey) {
        console.error('Failed to generate storage key');
        return;
      }

      marks = await window.ScrollMarksStorage.loadMarks(currentKey);

      createHUD();
      attachEventListeners();

      // Fix any existing marks with wrong proportions
      await fixExistingMarks();

      renderMarks();

      if (settings.showGutter) {
        createGutter();
      }

      console.log('Scroll Marks initialized with key:', currentKey);
      
      // Update conversation info display
      updateConversationInfo();
    } catch (error) {
      console.error('Failed to initialize Scroll Marks:', error);
      
      // Show user-friendly error message
      try {
        window.ScrollMarksUtils?.showToast('Scroll Marks failed to initialize. Please refresh the page.', 5000);
      } catch (toastError) {
        console.error('Failed to show error toast:', toastError);
      }
    }
  }

  // Update conversation info display
  function updateConversationInfo() {
    const conversationNameElement = document.getElementById('scroll-marks-conversation-name');
    if (!conversationNameElement) return;

    // Try to get the conversation title from ChatGPT
    let conversationTitle = 'Unknown Chat';
    
    if (window.location.hostname.includes('chatgpt.com') || window.location.hostname.includes('chat.openai.com')) {
      // Try to get the conversation title from the page
      const titleElement = document.querySelector('title');
      if (titleElement && titleElement.textContent) {
        conversationTitle = titleElement.textContent;
        // Clean up the title (remove "ChatGPT" suffix if present)
        conversationTitle = conversationTitle.replace(/\s*-\s*ChatGPT$/, '').trim();
      }
      
      // If no title, try to get from the sidebar
      if (conversationTitle === 'Unknown Chat' || conversationTitle === 'ChatGPT') {
        const sidebarItems = document.querySelectorAll('[role="listitem"]');
        for (const item of sidebarItems) {
          if (item.classList.contains('active') || item.querySelector('[aria-current="page"]')) {
            const titleSpan = item.querySelector('span');
            if (titleSpan) {
              conversationTitle = titleSpan.textContent.trim();
              break;
            }
          }
        }
      }
      
      // If still no title, show a shortened version of the key
      if (conversationTitle === 'Unknown Chat' || conversationTitle === 'ChatGPT') {
        if (currentKey.includes('chatgpt-conversation-')) {
          const conversationId = currentKey.replace('chatgpt-conversation-', '');
          conversationTitle = `Chat ${conversationId.slice(0, 8)}...`;
        } else {
          conversationTitle = 'New Chat';
        }
      }
    } else {
      // For non-ChatGPT sites, use the page title
      const titleElement = document.querySelector('title');
      if (titleElement && titleElement.textContent) {
        conversationTitle = titleElement.textContent;
      }
    }
    
    conversationNameElement.textContent = conversationTitle;
  }

  // Check if conversation has changed and reload marks if needed
  async function checkConversationChange() {
    try {
      const newKey = await window.ScrollMarksStorage.getKey();
      
      if (newKey !== lastDetectedKey) {
        console.log('Conversation changed:', {
          from: lastDetectedKey,
          to: newKey
        });
        
        // Save current marks before switching
        if (marks.length > 0) {
          await window.ScrollMarksStorage.saveMarks(currentKey, marks);
        }
        
        // Load marks for new conversation
        currentKey = newKey;
        lastDetectedKey = newKey;
        marks = await window.ScrollMarksStorage.loadMarks(currentKey);
        
        // Update conversation info display
        updateConversationInfo();
        
        // Re-render marks for new conversation
        renderMarks();
        
        if (settings.showGutter) {
          updateGutter();
        }
        
        console.log(`Loaded ${marks.length} marks for new conversation:`, currentKey);
      }
    } catch (error) {
      console.error('Error checking conversation change:', error);
    }
  }

  // Create floating HUD button and panel
  function createHUD() {
    // Create button
    hudButton = document.createElement('div');
    hudButton.id = 'scroll-marks-button';
    hudButton.className = 'scroll-marks-button';
    hudButton.innerHTML = '📍';
    hudButton.title = 'Scroll Marks';
    hudButton.setAttribute('role', 'button');
    hudButton.setAttribute('tabindex', '0');

    // Create panel
    hudPanel = document.createElement('div');
    hudPanel.id = 'scroll-marks-panel';
    hudPanel.className = 'scroll-marks-panel';
    hudPanel.style.display = 'none';

    hudPanel.innerHTML = `
      <div class="scroll-marks-header">
        <h3>Scroll Marks</h3>
        <div class="scroll-marks-controls">
          <button id="scroll-marks-pin" class="scroll-marks-pin-button" title="Pin panel">📌</button>
          <button id="scroll-marks-close" class="scroll-marks-close-button" title="Close">✕</button>
        </div>
      </div>
      <div class="scroll-marks-conversation-info" id="scroll-marks-conversation-info">
        <span class="scroll-marks-conversation-label">Chat:</span>
        <span class="scroll-marks-conversation-name" id="scroll-marks-conversation-name">Loading...</span>
      </div>
      <div class="scroll-marks-search">
        <input type="text" id="scroll-marks-search-input" placeholder="Search marks..." />
      </div>
      <div class="scroll-marks-list" id="scroll-marks-list">
        <div class="scroll-marks-empty">No marks yet. Right-click and select "Add Scroll Mark" or press Alt+M.</div>
      </div>
      <div class="scroll-marks-footer">
        <button id="scroll-marks-add" class="scroll-marks-add-button">Add Mark Here</button>
      </div>
    `;

    document.body.appendChild(hudButton);
    document.body.appendChild(hudPanel);

    // Wire up button click
    hudButton.addEventListener('click', toggleHUD);
    hudButton.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleHUD();
      }
    });

    // Wire up panel controls
    document.getElementById('scroll-marks-close').addEventListener('click', closeHUD);
    document.getElementById('scroll-marks-add').addEventListener('click', () => addMarkAtCurrentPosition());
    document.getElementById('scroll-marks-search-input').addEventListener('input', filterMarks);

    // Pin functionality
    const pinButton = document.getElementById('scroll-marks-pin');
    pinButton.addEventListener('click', togglePin);
  }

  // Create optional gutter overlay
  function createGutter() {
    if (gutter) return;

    gutter = document.createElement('div');
    gutter.className = 'scroll-marks-gutter';
    document.body.appendChild(gutter);

    updateGutter();
  }

  // Remove gutter
  function removeGutter() {
    if (gutter) {
      gutter.remove();
      gutter = null;
    }
  }

  // Update gutter with current marks
  function updateGutter() {
    if (!gutter || !settings.showGutter) return;

    gutter.innerHTML = '';
    const maxScroll = window.ScrollMarksUtils.getMaxScrollY();

    if (maxScroll <= 0) return;

    marks.forEach(mark => {
      const tick = document.createElement('div');
      tick.className = 'scroll-marks-gutter-tick';

      const currentY = window.ScrollMarksUtils.calculateAbsoluteY(mark.proportion);
      const topPercent = (currentY / maxScroll) * 100;

      tick.style.top = `${topPercent}%`;
      tick.title = `${mark.title} (${window.ScrollMarksUtils.percentFmt(mark.proportion)})`;
      tick.addEventListener('click', () => jumpToMark(mark).catch(error => {
        console.error('Error jumping to mark from gutter:', error);
        window.ScrollMarksUtils.showToast('Error jumping to mark', 2000);
      }));

      gutter.appendChild(tick);
    });
  }

  // Attach event listeners
  function attachEventListeners() {
    // Resize handler to update proportions
    const resizeHandler = window.ScrollMarksUtils.debounce(() => {
      renderMarks();
      updateGutter();
    }, 250);

    window.addEventListener('resize', resizeHandler);

    // Scroll handler for gutter updates
    const scrollHandler = window.ScrollMarksUtils.throttle(() => {
      if (settings.showGutter && gutter) {
        updateGutter();
      }
    }, 100);

    window.addEventListener('scroll', scrollHandler);

    // Mutation observer for content changes with performance optimizations
    let lastSignificantChange = 0;
    const observer = new MutationObserver(window.ScrollMarksUtils.debounce((mutations) => {
      // Only re-render if it's not our own HUD changes
      const isOurChange = mutations.some(mutation => {
        return mutation.target.closest('#scroll-marks-panel') ||
               mutation.target.closest('#scroll-marks-button') ||
               mutation.target.id === 'scroll-marks-panel' ||
               mutation.target.id === 'scroll-marks-button';
      });

      if (!isOurChange) {
        // Check if conversation has changed (for ChatGPT)
        checkConversationChange();
        
        // Throttle gutter updates to reduce reflows
        const now = Date.now();
        if (now - lastSignificantChange > 1000) { // Only update gutter every 1 second max
          updateGutter();
          lastSignificantChange = now;
        }
        
        // Only re-render marks if the document structure actually changed significantly
        const hasSignificantChange = mutations.some(mutation => {
          const target = mutation.target;
          return target.tagName === 'MAIN' ||
                 target.tagName === 'ARTICLE' ||
                 target.dataset?.testid?.includes('conversation') ||
                 (target.classList && target.classList.contains('group')); // ChatGPT message groups
        });

        if (hasSignificantChange) {
          // Use requestAnimationFrame to defer heavy rendering
          requestAnimationFrame(() => {
            renderMarks();
          });
        }
      }
    }, 750)); // Increased debounce time to reduce frequency

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: false
    });

    // Click outside to close panel
    document.addEventListener('click', (e) => {
      if (!hudPanel.contains(e.target) && !hudButton.contains(e.target) && hudOpen && !isPinned()) {
        closeHUD();
      }
    });

    // Listen for URL changes (important for ChatGPT conversation switching)
    let lastUrl = window.location.href;
    const urlChangeHandler = window.ScrollMarksUtils.debounce(() => {
      if (window.location.href !== lastUrl) {
        console.log('URL changed, checking for conversation change...');
        lastUrl = window.location.href;
        checkConversationChange();
      }
    }, 500);

    window.addEventListener('popstate', urlChangeHandler);
    
    // Also check periodically for URL changes (ChatGPT sometimes changes URL without triggering popstate)
    setInterval(() => {
      if (window.location.href !== lastUrl) {
        console.log('URL changed (detected via interval), checking for conversation change...');
        lastUrl = window.location.href;
        checkConversationChange();
      }
    }, 2000);
  }

  // Toggle HUD panel
  function toggleHUD() {
    hudOpen ? closeHUD() : openHUD();
  }

  function openHUD() {
    hudPanel.style.display = 'block';
    hudButton.classList.add('active');
    hudOpen = true;
    
    // Update conversation info when opening HUD
    updateConversationInfo();
    renderMarks();

    // Focus search input
    setTimeout(() => {
      document.getElementById('scroll-marks-search-input').focus();
    }, 100);
  }

  function closeHUD() {
    if (isPinned()) return;

    hudPanel.style.display = 'none';
    hudButton.classList.remove('active');
    hudOpen = false;
  }

  function togglePin() {
    const pinButton = document.getElementById('scroll-marks-pin');
    pinButton.classList.toggle('pinned');

    if (isPinned()) {
      pinButton.title = 'Unpin panel';
      pinButton.textContent = '📌';
    } else {
      pinButton.title = 'Pin panel';
      pinButton.textContent = '📍';
    }
  }

  function isPinned() {
    return document.getElementById('scroll-marks-pin').classList.contains('pinned');
  }

  // Add mark at current scroll position
  async function addMarkAtCurrentPosition() {
    try {
      const allScrollable = findAllScrollableElements();
      const currentScrollY = getCurrentScrollPosition();

      // Find the element that's actually scrolled (highest scroll position)
      const activeScrollElement = allScrollable.reduce((max, current) => {
        return current.scrollTop > max.scrollTop ? current : max;
      }, { scrollTop: 0, scrollHeight: 0, clientHeight: 0 });

      console.log('Adding mark at scroll position:', currentScrollY);
      console.log('Active scroll element:', activeScrollElement);

      // Calculate proportion based on the ACTUAL scrollable element
      const actualMaxScroll = activeScrollElement.scrollHeight - activeScrollElement.clientHeight;
      const proportion = actualMaxScroll > 0 ? currentScrollY / actualMaxScroll : 0;

      console.log('Proportion calculation:', {
        currentScrollY,
        scrollHeight: activeScrollElement.scrollHeight,
        clientHeight: activeScrollElement.clientHeight,
        actualMaxScroll,
        proportion: proportion * 100 + '%'
      });

      const absoluteY = currentScrollY;

      // Generate smart title
      const defaultTitle = window.ScrollMarksUtils.generateSmartTitle(marks);
      const title = prompt('Enter mark title:', defaultTitle);

      if (!title) return; // User cancelled

      const mark = {
        id: window.ScrollMarksUtils.uid(),
        title: title.trim(),
        createdAt: Date.now(),
        absoluteY,
        proportion,
        snippet: window.ScrollMarksUtils.nearestTextSnippet()
      };

      const success = await window.ScrollMarksStorage.addMark(mark);

      if (success) {
        marks.push(mark);
        renderMarks();
        updateGutter();
        window.ScrollMarksUtils.showToast(`Saved mark "${mark.title}"`);
      } else {
        window.ScrollMarksUtils.showToast('Failed to save mark', 2000);
      }
    } catch (error) {
      console.error('Error adding mark:', error);
      window.ScrollMarksUtils.showToast('Error adding mark', 2000);
    }
  }

  // Find ALL scrollable elements and their current positions (optimized)
  function findAllScrollableElements() {
    const results = [];

    // Check window/document
    const windowScroll = window.pageYOffset || window.scrollY || document.documentElement.scrollTop || 0;
    const docScrollHeight = Math.max(
      document.body.scrollHeight,
      document.body.offsetHeight,
      document.documentElement.clientHeight,
      document.documentElement.scrollHeight,
      document.documentElement.offsetHeight
    );
    const windowHeight = window.innerHeight || document.documentElement.clientHeight;

    if (windowScroll > 0 || docScrollHeight > windowHeight + 10) {
      results.push({
        element: window,
        type: 'window',
        scrollTop: windowScroll,
        scrollHeight: docScrollHeight,
        clientHeight: windowHeight,
        hasScroll: docScrollHeight > windowHeight,
        isScrolled: windowScroll > 0
      });
    }

    // Check common scrollable containers first (more efficient than querying all elements)
    const commonSelectors = [
      '[data-testid="conversation"]', // ChatGPT specific
      'main',
      '[role="main"]',
      '.main-content',
      '.content',
      '.scroll-container',
      '[data-scroll="true"]'
    ];

    for (const selector of commonSelectors) {
      const elements = document.querySelectorAll(selector);
      for (const element of elements) {
        if (element.scrollHeight > element.clientHeight + 10) {
          const scrollTop = element.scrollTop || 0;
          results.push({
            element,
            type: 'element',
            selector: selector,
            scrollTop,
            scrollHeight: element.scrollHeight,
            clientHeight: element.clientHeight,
            hasScroll: true,
            isScrolled: scrollTop > 0
          });
        }
      }
    }

    // Only check all elements if we haven't found any scrollable elements yet
    if (results.length <= 1) { // Only window element
      const allElements = document.querySelectorAll('*');
      for (const element of allElements) {
        // Skip elements we already checked
        if (commonSelectors.some(sel => element.matches && element.matches(sel))) {
          continue;
        }
        
        if (element.scrollHeight > element.clientHeight + 10) {
          const scrollTop = element.scrollTop || 0;
          results.push({
            element,
            type: 'element',
            selector: element.tagName + (element.className ? '.' + element.className.split(' ').join('.') : '') + (element.id ? '#' + element.id : ''),
            scrollTop,
            scrollHeight: element.scrollHeight,
            clientHeight: element.clientHeight,
            hasScroll: true,
            isScrolled: scrollTop > 0
          });
        }
      }
    }

    return results.sort((a, b) => b.scrollTop - a.scrollTop); // Sort by scroll position descending
  }

  // Find the actual scrollable element on the page
  function getScrollableElement() {
    const allScrollable = findAllScrollableElements();

    console.log('All scrollable elements found:', allScrollable);

    // Prefer elements that are actually scrolled
    const scrolledElements = allScrollable.filter(item => item.isScrolled);
    if (scrolledElements.length > 0) {
      console.log('Using scrolled element:', scrolledElements[0]);
      return scrolledElements[0].element;
    }

    // Prefer ChatGPT specific elements
    const chatGptElement = allScrollable.find(item =>
      item.selector && (
        item.selector.includes('conversation') ||
        item.selector.includes('main') ||
        item.element.dataset?.testid?.includes('conversation')
      )
    );

    if (chatGptElement) {
      console.log('Using ChatGPT element:', chatGptElement);
      return chatGptElement.element;
    }

    // Use the element with the most scroll potential
    if (allScrollable.length > 0) {
      const bestElement = allScrollable[0];
      console.log('Using best scrollable element:', bestElement);
      return bestElement.element;
    }

    console.log('No scrollable element found, using window');
    return window;
  }

  // Get current scroll position from the correct element
  function getCurrentScrollPosition() {
    const allScrollable = findAllScrollableElements();

    // Find the element with the highest scroll position (most scrolled)
    const mostScrolled = allScrollable.reduce((max, current) => {
      return current.scrollTop > max.scrollTop ? current : max;
    }, { scrollTop: 0 });

    console.log('Current scroll analysis:', {
      totalScrollable: allScrollable.length,
      mostScrolledValue: mostScrolled.scrollTop,
      selectedType: mostScrolled.type || 'unknown',
      selectedElement: mostScrolled.selector || 'window'
    });

    return mostScrolled.scrollTop || 0;
  }

  // Set scroll position on the correct element
  function setScrollPosition(targetY) {
    const allScrollable = findAllScrollableElements();
    const clampedY = Math.max(0, targetY);

    console.log('Setting scroll position to:', clampedY);

    // Try to scroll ALL scrollable elements that could contain the target position
    let scrollAttempts = 0;
    let successfulScrolls = 0;

    for (const scrollInfo of allScrollable) {
      const element = scrollInfo.element;
      const maxScroll = scrollInfo.scrollHeight - scrollInfo.clientHeight;

      // Only try to scroll if the target is within this element's scroll range
      if (clampedY <= maxScroll) {
        scrollAttempts++;
        console.log(`Attempting scroll on ${scrollInfo.type}:`, {
          element: scrollInfo.selector || 'window',
          maxScroll,
          targetY: clampedY
        });

        if (element === window) {
          // Window scrolling methods
          try {
            window.scrollTo({ top: clampedY, behavior: 'smooth' });
            successfulScrolls++;
          } catch (e) {
            window.scrollTo(0, clampedY);
            successfulScrolls++;
          }

          // Force with requestAnimationFrame
          requestAnimationFrame(() => {
            window.scrollTo(0, clampedY);
          });
        } else {
          // Element scrolling methods
          const oldScrollTop = element.scrollTop;

          // Direct assignment
          element.scrollTop = clampedY;

          // ScrollTo method if available
          if (element.scrollTo) {
            try {
              element.scrollTo({ top: clampedY, behavior: 'smooth' });
            } catch (e) {
              element.scrollTo(0, clampedY);
            }
          }

          // Force with requestAnimationFrame
          requestAnimationFrame(() => {
            element.scrollTop = clampedY;
          });

          // Check if scroll actually changed
          setTimeout(() => {
            if (Math.abs(element.scrollTop - oldScrollTop) > 1) {
              successfulScrolls++;
              console.log('Successful element scroll:', {
                element: scrollInfo.selector,
                from: oldScrollTop,
                to: element.scrollTop
              });
            }
          }, 50);
        }
      }
    }

    // Verify scroll worked
    setTimeout(() => {
      const newPosition = getCurrentScrollPosition();
      console.log('Scroll verification:', {
        intended: clampedY,
        actual: newPosition,
        attempts: scrollAttempts,
        successful: successfulScrolls,
        success: Math.abs(newPosition - clampedY) < 50
      });

      // If scrolling failed, try one more aggressive approach
      if (Math.abs(newPosition - clampedY) > 50) {
        console.log('Scroll failed, trying aggressive approach...');

        // Find the main conversation container more aggressively
        const conversationElement = document.querySelector('[data-testid="conversation"]') ||
                                   document.querySelector('main') ||
                                   document.querySelector('[role="main"]');

        if (conversationElement) {
          console.log('Found conversation element, forcing scroll:', conversationElement);
          conversationElement.scrollTop = clampedY;

          // Also try scrollIntoView on a target element
          const children = conversationElement.children;
          const targetChild = Array.from(children).find(child => {
            const rect = child.getBoundingClientRect();
            const childTop = rect.top + conversationElement.scrollTop;
            return Math.abs(childTop - clampedY) < 100;
          });

          if (targetChild) {
            targetChild.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }
      }
    }, 300);
  }

  // Simple, reliable scroll function
  function simpleScrollTo(targetY) {
    console.log('Simple scroll to:', targetY);

    // Try ChatGPT conversation container first
    const conversationContainer = document.querySelector('[data-testid="conversation"]');
    if (conversationContainer) {
      console.log('Scrolling conversation container');
      conversationContainer.scrollTop = targetY;
      return true;
    }

    // Try main element
    const mainElement = document.querySelector('main');
    if (mainElement && mainElement.scrollHeight > mainElement.clientHeight) {
      console.log('Scrolling main element');
      mainElement.scrollTop = targetY;
      return true;
    }

    // Fallback to window
    console.log('Scrolling window');
    window.scrollTo(0, targetY);
    return true;
  }

  // Enhanced scroll function with verification
  async function attemptScrollTo(targetY) {
    console.log('Attempting scroll to:', targetY);
    
    const allScrollable = findAllScrollableElements();
    console.log('Available scrollable elements:', allScrollable.map(s => ({
      type: s.type,
      selector: s.selector || 'window',
      scrollHeight: s.scrollHeight,
      clientHeight: s.clientHeight,
      maxScroll: s.scrollHeight - s.clientHeight,
      currentScroll: s.scrollTop
    })));

    // Find the element with the largest scroll range that can contain our target
    const suitableElement = allScrollable.find(s => {
      const maxScroll = s.scrollHeight - s.clientHeight;
      return targetY <= maxScroll && maxScroll > 0;
    });

    if (!suitableElement) {
      console.error('No suitable scrollable element found for target:', targetY);
      return false;
    }

    console.log('Using scrollable element:', {
      type: suitableElement.type,
      selector: suitableElement.selector || 'window',
      targetY,
      maxScroll: suitableElement.scrollHeight - suitableElement.clientHeight
    });

    // Record initial scroll position
    const initialPosition = getCurrentScrollPosition();
    console.log('Initial scroll position:', initialPosition);

    // Attempt to scroll
    if (suitableElement.element === window) {
      // Window scrolling
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    } else {
      // Element scrolling
      const element = suitableElement.element;
      if (element.scrollTo) {
        element.scrollTo({ top: targetY, behavior: 'smooth' });
      } else {
        element.scrollTop = targetY;
      }
    }

    // Wait for scroll to complete and verify
    return new Promise((resolve) => {
      let attempts = 0;
      const maxAttempts = 10;
      
      const checkScroll = () => {
        attempts++;
        const currentPosition = getCurrentScrollPosition();
        const difference = Math.abs(currentPosition - targetY);
        
        console.log(`Scroll check ${attempts}/${maxAttempts}:`, {
          target: targetY,
          current: currentPosition,
          difference,
          success: difference < 50
        });

        if (difference < 50) {
          console.log('Scroll successful!');
          resolve(true);
          return;
        }

        if (attempts >= maxAttempts) {
          console.error('Scroll failed after maximum attempts');
          resolve(false);
          return;
        }

        // Check again in 100ms
        setTimeout(checkScroll, 100);
      };

      // Start checking after a short delay
      setTimeout(checkScroll, 100);
    });
  }

  // Jump to a specific mark
  async function jumpToMark(mark) {
    try {
      console.log(`Jumping to mark: ${mark.title} (${Math.round(mark.proportion * 100)}%)`);

      // Simple approach: use absoluteY if available, otherwise calculate from proportion
      let targetY = mark.absoluteY;

      if (!targetY || targetY === 0) {
        // Find the largest scrollable element for proportion calculation
        const allScrollable = findAllScrollableElements();
        const largestElement = allScrollable.reduce((max, current) => {
          return current.scrollHeight > max.scrollHeight ? current : max;
        }, { scrollHeight: 0, clientHeight: 0 });

        const maxScroll = largestElement.scrollHeight - largestElement.clientHeight;
        targetY = mark.proportion * maxScroll;
      }

      console.log('Jump target:', targetY);

      // Ensure valid target
      if (isNaN(targetY) || targetY < 0) {
        console.error('Invalid target Y:', targetY);
        window.ScrollMarksUtils.showToast('Unable to jump to mark', 2000);
        return;
      }

      // Attempt to scroll and verify success
      const scrollSuccess = await attemptScrollTo(targetY);
      
      if (scrollSuccess) {
        window.ScrollMarksUtils.showToast(`Jumped to "${mark.title}"`);
        
        if (!isPinned()) {
          closeHUD();
        }
      } else {
        window.ScrollMarksUtils.showToast('Failed to jump to mark', 2000);
      }
    } catch (error) {
      console.error('Error jumping to mark:', error);
      window.ScrollMarksUtils.showToast('Error jumping to mark', 2000);
    }
  }

  // Rename a mark
  async function renameMark(markId) {
    const mark = marks.find(m => m.id === markId);
    if (!mark) return;

    const newTitle = prompt('Enter new title:', mark.title);
    if (!newTitle || newTitle.trim() === mark.title) return;

    const success = await window.ScrollMarksStorage.updateMark(markId, {
      title: newTitle.trim()
    });

    if (success) {
      mark.title = newTitle.trim();
      renderMarks();
      window.ScrollMarksUtils.showToast('Mark renamed');
    } else {
      window.ScrollMarksUtils.showToast('Failed to rename mark', 2000);
    }
  }

  // Delete a mark
  async function deleteMark(markId) {
    if (!confirm('Delete this mark?')) return;

    const success = await window.ScrollMarksStorage.deleteMark(markId);

    if (success) {
      marks = marks.filter(m => m.id !== markId);
      renderMarks();
      updateGutter();
      window.ScrollMarksUtils.showToast('Mark deleted');
    } else {
      window.ScrollMarksUtils.showToast('Failed to delete mark', 2000);
    }
  }

  // Render marks list with performance optimizations
  function renderMarks() {
    const listContainer = document.getElementById('scroll-marks-list');
    if (!listContainer) return;

    if (marks.length === 0) {
      listContainer.innerHTML = '<div class="scroll-marks-empty">No marks yet. Right-click and select "Add Scroll Mark" or press Alt+M.</div>';
      return;
    }

    // Use requestAnimationFrame to avoid blocking the main thread
    requestAnimationFrame(() => {
      // Sort marks by creation time
      const sortedMarks = [...marks].sort((a, b) => a.createdAt - b.createdAt);

      // Cache scroll context calculation to avoid repeated DOM queries
      let scrollContextCache = null;
      const getScrollContext = () => {
        if (!scrollContextCache) {
          const allScrollable = findAllScrollableElements();
          const activeScrollElement = allScrollable.reduce((max, current) => {
            return current.scrollHeight > max.scrollHeight ? current : max;
          }, { scrollTop: 0, scrollHeight: 0, clientHeight: 0 });
          scrollContextCache = activeScrollElement.scrollHeight - activeScrollElement.clientHeight;
        }
        return scrollContextCache;
      };

      const currentMaxScroll = getScrollContext();

      // Build HTML string efficiently
      let html = '';
      for (let i = 0; i < sortedMarks.length; i++) {
        const mark = sortedMarks[i];
        
        // Recalculate percentage based on current scroll context
        let displayProportion = mark.proportion;

        // If the stored proportion seems wrong (> 1), try to fix it
        if (mark.proportion > 1) {
          displayProportion = currentMaxScroll > 0 ? mark.absoluteY / currentMaxScroll : 0;
        }

        const percent = window.ScrollMarksUtils.percentFmt(Math.min(displayProportion, 1));
        const escapedTitle = window.ScrollMarksUtils.escapeHtml(mark.title);
        const escapedSnippet = mark.snippet ? window.ScrollMarksUtils.escapeHtml(mark.snippet) : '';

      // Only log the first mark to avoid spam (development only)
      if (i === 0 && window.location.hostname === 'localhost') {
        console.log('Rendering marks - sample:', {
          title: mark.title,
          originalProportion: mark.proportion,
          displayProportion,
          percent,
          absoluteY: mark.absoluteY,
          currentMaxScroll,
          totalMarks: sortedMarks.length
        });
      }

        html += `
          <div class="scroll-marks-item" data-mark-id="${mark.id}">
            <div class="scroll-marks-item-main">
              <div class="scroll-marks-item-title">${escapedTitle}</div>
              <div class="scroll-marks-item-info">${percent}</div>
            </div>
            ${escapedSnippet ? `<div class="scroll-marks-item-snippet">${escapedSnippet}</div>` : ''}
            <div class="scroll-marks-item-actions">
              <button class="scroll-marks-action-button scroll-marks-jump-button" data-action="jump" data-mark-id="${mark.id}">Jump</button>
              <button class="scroll-marks-action-button scroll-marks-rename-button" data-action="rename" data-mark-id="${mark.id}">Rename</button>
              <button class="scroll-marks-action-button scroll-marks-delete-button" data-action="delete" data-mark-id="${mark.id}">Delete</button>
            </div>
          </div>
        `;
      }

      // Set innerHTML once to minimize reflows
      listContainer.innerHTML = html;

      // Remove any existing listeners to prevent duplicates
      const existingHandler = listContainer._scrollMarksClickHandler;
      if (existingHandler) {
        listContainer.removeEventListener('click', existingHandler);
      }

      // Add event listeners to action buttons
      const clickHandler = (e) => {
        console.log('List click detected:', e.target);

        const button = e.target.closest('.scroll-marks-action-button');
        if (!button) {
          console.log('Not an action button');
          return;
        }

        console.log('Action button clicked:', button);

        const markId = button.dataset.markId;
        const action = button.dataset.action;
        const mark = marks.find(m => m.id === markId);

        console.log('Action details:', { markId, action, mark });

        if (!mark) {
          console.error('Mark not found:', markId);
          return;
        }

        switch (action) {
          case 'jump':
            console.log('Jumping to mark...');
            jumpToMark(mark).catch(error => {
              console.error('Error in jumpToMark:', error);
              window.ScrollMarksUtils.showToast('Error jumping to mark', 2000);
            });
            break;
          case 'rename':
            renameMark(markId);
            break;
          case 'delete':
            deleteMark(markId);
            break;
          default:
            console.error('Unknown action:', action);
        }
      };

      listContainer.addEventListener('click', clickHandler);
      listContainer._scrollMarksClickHandler = clickHandler;

      // Clear cache after rendering
      scrollContextCache = null;
    });
  }

  // Filter marks based on search input
  function filterMarks() {
    const searchInput = document.getElementById('scroll-marks-search-input');
    const query = searchInput.value.toLowerCase();
    const items = document.querySelectorAll('.scroll-marks-item');

    items.forEach(item => {
      const title = item.querySelector('.scroll-marks-item-title').textContent.toLowerCase();
      const snippet = item.querySelector('.scroll-marks-item-snippet')?.textContent.toLowerCase() || '';

      const matches = title.includes(query) || snippet.includes(query);
      item.style.display = matches ? 'block' : 'none';
    });
  }

  // Handle messages from background script
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    switch (message.type) {
      case 'ADD_MARK_AT_CURRENT_SCROLL':
        addMarkAtCurrentPosition();
        sendResponse({ success: true });
        break;

      case 'TOGGLE_HUD':
        toggleHUD();
        sendResponse({ success: true });
        break;

      case 'PING':
        sendResponse({ success: true });
        break;

      default:
        sendResponse({ success: false, error: 'Unknown message type' });
    }
  });

  // Handle settings changes from options page
  chrome.storage.onChanged.addListener(async (changes) => {
    if (changes.settings) {
      settings = await window.ScrollMarksStorage.getSettings();

      if (settings.showGutter && !gutter) {
        createGutter();
      } else if (!settings.showGutter && gutter) {
        removeGutter();
      }
    }

    if (changes.marks) {
      // Reload marks if they changed
      marks = await window.ScrollMarksStorage.loadMarks(currentKey);
      renderMarks();
      updateGutter();
    }
  });

  // Initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
}

// Handle messages even if already initialized
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (window.scrollMarksInitialized) {
    // Content script is already handling messages
    return;
  }

  // Fallback response
  sendResponse({ success: false, error: 'Content script not ready' });
});