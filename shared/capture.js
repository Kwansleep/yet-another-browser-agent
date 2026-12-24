// Background script. Records console messages and network requests, only for tabs the agent is working in.
// The sidebar reads them by sending messages (see the bottom of this file).
'use strict';

const MAX_CONSOLE = 200;
const MAX_REQUESTS = 300;

const watched = new Map(); // tabId -> { console: [], requests: [], open: Map(requestId -> request) }
let hook = null; // while any tab is watched: a promise of the function that removes the console hook

const headerObject = (headers = []) => Object.fromEntries(headers.map((h) => [h.name.toLowerCase(), String(h.value).slice(0, 2000)]));

async function watch(tabId) {
  if (!watched.has(tabId)) watched.set(tabId, { console: [], requests: [], open: new Map() });
  if (!hook) hook = platform.addConsoleHook();
  await hook;
  try {
    await platform.hookOpenPage(tabId);
  } catch {
    // the browser's own pages cannot be hooked; later pages in the tab still are
  }
}

browser.tabs.onRemoved.addListener(async (tabId) => {
  watched.delete(tabId);
  if (!watched.size && hook) {
    const remove = await hook;
    hook = null;
    remove();
  }
});

browser.runtime.onMessage.addListener((message, sender) => {
  if (message?.capture !== 'console' || !sender.tab) return;
  const tab = watched.get(sender.tab.id);
  if (!tab) return;
  tab.console.push({ level: message.level, text: message.text, page: sender.url });
  if (tab.console.length > MAX_CONSOLE) tab.console.shift();
});

function onRequest(event, handler, extra) {
  const listener = (details) => {
    const tab = watched.get(details.tabId);
    if (tab) handler(tab, details);
  };
  // Firefox rejects a third argument, even undefined, on events that take none.
  browser.webRequest[event].addListener(listener, { urls: ['<all_urls>'] }, ...(extra ? [extra] : []));
}

onRequest('onBeforeRequest', (tab, d) => {
  const request = { method: d.method, url: d.url, type: d.type, status: null, error: null, ms: null, started: d.timeStamp };
  tab.requests.push(request);
  if (tab.requests.length > MAX_REQUESTS) tab.requests.shift();
  tab.open.set(d.requestId, request);
});

onRequest('onSendHeaders', (tab, d) => {
  const request = tab.open.get(d.requestId);
  if (request) request.requestHeaders = headerObject(d.requestHeaders);
}, platform.headerOptions('requestHeaders'));

function finish(tab, d, fields) {
  const request = tab.open.get(d.requestId);
  if (!request) return;
  Object.assign(request, fields, { ms: Math.round(d.timeStamp - request.started) });
  tab.open.delete(d.requestId);
}

onRequest('onBeforeRedirect', (tab, d) => finish(tab, d, { status: d.statusCode, redirectedTo: d.redirectUrl }));
onRequest('onCompleted', (tab, d) => finish(tab, d, { status: d.statusCode, responseHeaders: headerObject(d.responseHeaders) }), platform.headerOptions('responseHeaders'));
onRequest('onErrorOccurred', (tab, d) => finish(tab, d, { error: d.error }));

function consoleMessages(tabId, { errorsOnly = false, limit = 100 } = {}) {
  const all = watched.get(tabId)?.console || [];
  return all.filter((m) => !errorsOnly || m.level === 'error' || m.level === 'warn').slice(-limit);
}

function networkRequests(tabId, { contains = '', failedOnly = false, limit = 100 } = {}) {
  const all = watched.get(tabId)?.requests || [];
  return all
    .filter((r) => !contains || r.url.toLowerCase().includes(String(contains).toLowerCase()))
    .filter((r) => !failedOnly || r.error || r.status >= 400)
    .slice(-limit)
    .map(({ started, ...request }) => request);
}

// The sidebar asks by message: in a private window it cannot reach this page's variables directly.
function clearAll() {
  for (const tab of watched.values()) {
    tab.console = [];
    tab.requests = [];
    tab.open.clear();
  }
  return true;
}

const requests = { watch: (tabId) => watch(tabId).then(() => true), consoleMessages, networkRequests, clearAll, ping: () => true };

// Answered with sendResponse and "return true", which both browsers understand.
browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!Object.hasOwn(requests, message?.ask || '')) return false;
  Promise.resolve(requests[message.ask](message.tabId, message.options)).then(sendResponse);
  return true;
});
