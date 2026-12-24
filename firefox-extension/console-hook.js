// Runs in pages the agent is watching. Copies console messages and uncaught errors to the extension.
(() => {
  if (window.__localAgentConsole) return;
  window.__localAgentConsole = true;

  const send = (level, text) => {
    browser.runtime.sendMessage({ capture: 'console', level, text: String(text).slice(0, 2000) }).catch(() => {});
  };

  const show = (value) => {
    try {
      if (value && typeof value === 'object') {
        if (typeof value.stack === 'string') return `${value.name}: ${value.message}`;
        return JSON.stringify(value);
      }
      return String(value);
    } catch {
      return '(unprintable)';
    }
  };

  // wrappedJSObject is the page's own window; exportFunction lets the page call our replacement.
  const page = window.wrappedJSObject;
  for (const level of ['log', 'info', 'warn', 'error', 'debug']) {
    const original = page.console[level];
    exportFunction((...args) => {
      send(level, args.map(show).join(' '));
      original.call(page.console, ...args);
    }, page.console, { defineAs: level });
  }

  window.addEventListener('error', (event) => {
    if (event.message) send('error', `Uncaught ${event.message} (${event.filename}:${event.lineno})`);
    else if (event.target && event.target !== window) send('error', `Failed to load ${event.target.src || event.target.href}`);
  }, true);
  window.addEventListener('unhandledrejection', (event) => send('error', `Unhandled promise rejection: ${show(event.reason)}`));
})();
