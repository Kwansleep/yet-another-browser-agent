// The toolbar button opens and closes the sidebar. The agent itself lives in the sidebar,
// so closing the sidebar always stops it.
browser.browserAction.onClicked.addListener(() => browser.sidebarAction.toggle());
