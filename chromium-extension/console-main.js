// Chromium: runs inside the page (MAIN world). Copies console messages and uncaught errors,
// and hands them to console-relay.js through a DOM event.
(() => {
  if (window.__localAgentConsole) return;
  window.__localAgentConsole = true;

  const send = (level, text) => {
    document.dispatchEvent(new CustomEvent('__local_agent_console', { detail: JSON.stringify({ level, text: String(text).slice(0, 2000) }) }));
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

  for (const level of ['log', 'info', 'warn', 'error', 'debug']) {
    const original = console[level];
    console[level] = (...args) => {
      send(level, args.map(show).join(' '));
      original.apply(console, args);
    };
  }

  window.addEventListener('error', (event) => {
    if (event.message) send('error', `Uncaught ${event.message.replace(/^Uncaught /, '')} (${event.filename}:${event.lineno})`);
    else if (event.target && event.target !== window) send('error', `Failed to load ${event.target.src || event.target.href}`);
  }, true);
  window.addEventListener('unhandledrejection', (event) => send('error', `Unhandled promise rejection: ${show(event.reason)}`));
})();
