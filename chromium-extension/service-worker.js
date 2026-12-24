// Background script for Chromium browsers.
'use strict';

importScripts('compat.js', 'capture.js');

// The toolbar button opens the side panel.
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
