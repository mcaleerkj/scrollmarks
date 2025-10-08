/**
 * Common utilities for Scroll Marks extension
 */

// Generate unique IDs for marks
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// Debounce function calls
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

// Throttle function calls
function throttle(func, limit) {
  let inThrottle;
  return function(...args) {
    if (!inThrottle) {
      func.apply(this, args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
}

// Smooth scroll to position
function smoothScroll(targetY) {
  const metrics = getDocMetrics();
  const maxScroll = metrics.scrollHeight - metrics.clientHeight;
  const clampedY = Math.max(0, Math.min(targetY, maxScroll));

  console.log('Smooth scroll:', {
    targetY,
    clampedY,
    maxScroll,
    containerType: metrics.containerType,
    container: metrics.container
  });

  if (metrics.containerType === 'element') {
    const element = metrics.container;

    // Try smooth scrolling on the element
    if (element.scrollTo) {
      element.scrollTo({
        top: clampedY,
        behavior: 'smooth'
      });
    } else {
      // Fallback: direct scroll
      element.scrollTop = clampedY;
    }
  } else {
    // Window scrolling
    if ('scrollBehavior' in document.documentElement.style) {
      window.scrollTo({
        top: clampedY,
        behavior: 'smooth'
      });
    } else {
      // Fallback for older browsers
      const startY = window.scrollY;
      const distance = clampedY - startY;
      const duration = 500;
      let start = null;

      function step(timestamp) {
        if (!start) start = timestamp;
        const progress = Math.min((timestamp - start) / duration, 1);
        const ease = 0.5 - Math.cos(progress * Math.PI) / 2; // easeInOutSine
        window.scrollTo(0, startY + distance * ease);

        if (progress < 1) {
          requestAnimationFrame(step);
        }
      }

      requestAnimationFrame(step);
    }
  }
}

// Format proportion as percentage
function percentFmt(proportion) {
  return Math.round(proportion * 100) + '%';
}

// Find the actual scrollable container
function findScrollContainer() {
  // Check if main window/document scrolls
  const docScrollHeight = Math.max(
    document.body.scrollHeight,
    document.body.offsetHeight,
    document.documentElement.clientHeight,
    document.documentElement.scrollHeight,
    document.documentElement.offsetHeight
  );
  const windowHeight = window.innerHeight || document.documentElement.clientHeight;

  if (docScrollHeight > windowHeight + 10) {
    return { element: window, type: 'window' };
  }

  // Look for scrollable containers (common patterns)
  const selectors = [
    '[data-testid="conversation"]', // ChatGPT specific
    'main[role="main"]',
    '.main-content',
    '[data-scroll="true"]',
    '.scroll-container',
    '.content',
    'main'
  ];

  for (const selector of selectors) {
    const element = document.querySelector(selector);
    if (element && element.scrollHeight > element.clientHeight + 10) {
      return { element, type: 'element' };
    }
  }

  // Fallback: find any scrollable element in viewport
  const allElements = document.querySelectorAll('*');
  for (const element of allElements) {
    if (element.scrollHeight > element.clientHeight + 10 &&
        element.scrollTop >= 0 &&
        element.clientHeight > 200) { // Reasonable size
      return { element, type: 'element' };
    }
  }

  return { element: window, type: 'window' };
}

// Get document metrics
function getDocMetrics() {
  const container = findScrollContainer();

  if (container.type === 'window') {
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const scrollHeight = Math.max(
      document.body.scrollHeight,
      document.body.offsetHeight,
      document.documentElement.clientHeight,
      document.documentElement.scrollHeight,
      document.documentElement.offsetHeight
    );
    const clientHeight = window.innerHeight || document.documentElement.clientHeight;

    return {
      scrollTop,
      scrollHeight,
      clientHeight,
      container: container.element,
      containerType: 'window'
    };
  } else {
    const element = container.element;
    return {
      scrollTop: element.scrollTop,
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight,
      container: element,
      containerType: 'element'
    };
  }
}

// Get maximum scroll position
function getMaxScrollY() {
  const metrics = getDocMetrics();
  return Math.max(0, metrics.scrollHeight - metrics.clientHeight);
}

// Calculate proportion from absolute position
function calculateProportion(absoluteY) {
  const maxScroll = getMaxScrollY();
  return maxScroll > 0 ? absoluteY / maxScroll : 0;
}

// Calculate absolute position from proportion
function calculateAbsoluteY(proportion) {
  return proportion * getMaxScrollY();
}

// Get page key for current location
function getPageKey() {
  const location = window.location;
  return `${location.origin}${location.pathname}${location.search}${location.hash}`;
}

// Get host key for current location
function getHostKey() {
  return window.location.host;
}

// Find nearest heading element
function nearestHeading() {
  const metrics = getDocMetrics();
  const viewportCenter = metrics.scrollTop + metrics.clientHeight / 2;

  const headings = document.querySelectorAll('h1, h2, h3, h4, h5, h6');
  let closestHeading = null;
  let closestDistance = Infinity;

  headings.forEach(heading => {
    const rect = heading.getBoundingClientRect();
    const headingY = rect.top + metrics.scrollTop;
    const distance = Math.abs(headingY - viewportCenter);

    if (distance < closestDistance) {
      closestDistance = distance;
      closestHeading = heading;
    }
  });

  if (closestHeading) {
    return closestHeading.textContent.trim().substring(0, 60);
  }

  return null;
}

// Get text snippet from visible content
function nearestTextSnippet() {
  const metrics = getDocMetrics();
  const viewportTop = metrics.scrollTop;
  const viewportBottom = viewportTop + metrics.clientHeight;

  // Look for paragraphs in viewport
  const paragraphs = document.querySelectorAll('p, div, span');

  for (const p of paragraphs) {
    const rect = p.getBoundingClientRect();
    const elementTop = rect.top + metrics.scrollTop;
    const elementBottom = elementTop + rect.height;

    // Check if element is in viewport
    if (elementTop < viewportBottom && elementBottom > viewportTop) {
      const text = p.textContent.trim();
      if (text.length > 20) {
        return text.substring(0, 100) + (text.length > 100 ? '...' : '');
      }
    }
  }

  return null;
}

// Generate smart title for mark
function generateSmartTitle(existingMarks = []) {
  // Try to get nearby heading
  const heading = nearestHeading();
  if (heading) {
    return heading;
  }

  // Fallback to numbered title
  const markCount = existingMarks.length;
  return `Mark ${markCount + 1}`;
}

// Escape HTML
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Show toast notification
function showToast(message, duration = 3000) {
  const toast = document.createElement('div');
  toast.className = 'scroll-marks-toast';
  toast.textContent = message;
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');

  document.body.appendChild(toast);

  // Trigger animation
  setTimeout(() => toast.classList.add('scroll-marks-toast-show'), 10);

  // Remove after duration
  setTimeout(() => {
    toast.classList.remove('scroll-marks-toast-show');
    setTimeout(() => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, 300);
  }, duration);
}

// Export utilities to global scope
window.ScrollMarksUtils = {
  uid,
  debounce,
  throttle,
  smoothScroll,
  percentFmt,
  findScrollContainer,
  getDocMetrics,
  getMaxScrollY,
  calculateProportion,
  calculateAbsoluteY,
  getPageKey,
  getHostKey,
  nearestHeading,
  nearestTextSnippet,
  generateSmartTitle,
  escapeHtml,
  showToast
};