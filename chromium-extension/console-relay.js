// Chromium: runs beside the page, and passes what console-main.js collects to the extension.
(() => {
  if (window.__localAgentRelay) return;
  window.__localAgentRelay = true;
  document.addEventListener('__local_agent_console', (event) => {
    try {
      const { level, text } = JSON.parse(event.detail);
      chrome.runtime.sendMessage({ capture: 'console', level, text }).catch(() => {});
    } catch {
      // the extension was reloaded, or the page sent something else under this name
    }
  });
})();
