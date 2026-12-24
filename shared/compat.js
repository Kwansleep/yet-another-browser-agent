// The places where Firefox and Chromium (Chrome, Brave, Edge) differ. Everything else is shared.
'use strict';

if (!globalThis.browser?.runtime?.id) globalThis.browser = globalThis.chrome;

// The Chromium build uses the newer extension format, which has no tabs.executeScript.
const CHROMIUM = !browser.tabs?.executeScript && !!browser.scripting;

const platform = {
  async injectFile(tabId, file) {
    if (CHROMIUM) await browser.scripting.executeScript({ target: { tabId }, files: [file] });
    else await browser.tabs.executeScript(tabId, { file: `/${file}` });
  },

  // Calls a function that page.js left in the tab.
  async callPage(tabId, fn, args) {
    const plain = JSON.parse(JSON.stringify(args));
    if (CHROMIUM) {
      const [{ result }] = await browser.scripting.executeScript({
        target: { tabId },
        func: (name, values) => window.__localAgent[name](...values),
        args: [fn, plain],
      });
      return result;
    }
    const [result] = await browser.tabs.executeScript(tabId, { code: `window.__localAgent.${fn}(...${JSON.stringify(plain)})` });
    return result;
  },

  // Records console messages on every page loaded from now on. Returns a function that turns it off.
  // Firefox can wrap the page's console from an extension script. Chromium needs one script inside the
  // page to wrap it and a second one to pass the messages on.
  async addConsoleHook() {
    if (!CHROMIUM) {
      const registered = await browser.contentScripts.register({ matches: ['<all_urls>'], js: [{ file: '/console-hook.js' }], runAt: 'document_start' });
      return () => registered.unregister();
    }
    const common = { matches: ['<all_urls>'], runAt: 'document_start', persistAcrossSessions: false };
    const scripts = [
      { ...common, id: 'console-relay', js: ['console-relay.js'] },
      { ...common, id: 'console-main', js: ['console-main.js'], world: 'MAIN' },
    ];
    const ids = scripts.map((s) => s.id);
    await browser.scripting.unregisterContentScripts({ ids }).catch(() => {});
    await browser.scripting.registerContentScripts(scripts);
    return () => browser.scripting.unregisterContentScripts({ ids }).catch(() => {});
  },

  // The page that is already open.
  async hookOpenPage(tabId) {
    if (!CHROMIUM) return this.injectFile(tabId, 'console-hook.js');
    await this.injectFile(tabId, 'console-relay.js');
    await browser.scripting.executeScript({ target: { tabId }, files: ['console-main.js'], world: 'MAIN' });
    return undefined;
  },

  // Chromium only includes cookies in recorded headers when asked this way.
  headerOptions(name) {
    return browser.webRequest.OnSendHeadersOptions?.EXTRA_HEADERS ? [name, 'extraHeaders'] : [name];
  },
};
