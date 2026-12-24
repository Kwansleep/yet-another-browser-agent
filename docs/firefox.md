# Firefox sidebar agent

A sidebar in Firefox that does browser tasks using your local model. Run `build.cmd` (Linux: `sh build.sh`) first; the extension is then in `build\firefox-extension\`.

## Install

1. In Firefox, open `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on…**
3. Pick `build\firefox-extension\manifest.json` from this project

Firefox removes temporary add-ons when it restarts, so repeat this after a restart.
To keep it installed, the extension has to be signed with a free Mozilla add-ons account (not done yet).

After editing any file in `shared\` or `firefox-extension\`, run the build script again and click **Reload** on the same page.

## Use

1. Start the model server (see the [README](../README.md))
2. Click the blue arrow button in the toolbar to open the sidebar (it may be inside the puzzle-piece menu)
3. Type a task and press Enter

It works in the tab you are looking at, or opens a new one.

To put the sidebar on the right, open `about:config` and set `sidebar.position_start` to `false`.
This is a Firefox setting that moves all sidebars; an extension can't set it.

## Safer mode

On by default whenever Read-only is off. Before the agent changes anything (click, type, open a page, go back,
reload, edit the page), a card at the top of the sidebar says what it is about to do and counts down 5 seconds:

- **Proceed**: do it now
- **Pause**: stop the countdown while you think (then Resume or Proceed)
- **Cancel**: don't do it; the agent is told you refused
- Do nothing: it goes ahead when the countdown ends

Risky actions (a button whose label has a word like delete, send, buy, confirm, sign in, or submitting a form
that has a password, file or card field) count down too, but the card is red and says "(risky)". Three settings:

- **Flag risky actions** (on): untick it to treat every action alike, with the plain countdown.
- **Flagged actions wait for my OK** (off): tick it and a flagged action shows **Needs your OK** and never goes
  ahead on its own.
- **Safer** off: flagged actions wait for your OK (unless Flag risky actions is off); everything else just goes ahead.

Safer and Read-only are **live**: they take effect immediately, even in the middle of a run.

- Untick Safer while a countdown is showing: that action goes ahead now. Tick it: later actions get the countdown.
- Tick Read-only while a card is showing (countdown or Needs your OK): the action is cancelled, and every later
  action in that run is refused. The model is told. Untick it and the model is told it may act.

## Safety stops

These are enforced by the extension's code, not left to the model:

| Situation | What happens |
|---|---|
| Click that looks consequential (delete, send, buy, sign in, ...) | Red countdown (or waits for your OK, if you ticked that) |
| Bot check or "access denied" page | Stops |
| Password field | Never filled in |
| Address on this PC or your local network | Blocked (can be allowed in Settings) |
| Same action 3 times with no change, or 3 errors in a row | Stops |
| 25 steps or 10 minutes | Stops (change in Settings) |

The "looks consequential" check goes by the button's label, so it can miss one with an unusual name.
Web pages can also try to trick the model. Watch it on anything that matters.

## Conversation

- Follow-up questions work: it remembers your earlier questions and its answers.
- **Settings → Remember earlier pages** decides what happens to the pages it has seen:

  | | Off (default) | On |
  |---|---|---|
  | The model sees | The current page, plus notes it wrote about earlier ones | Every page it has visited |
  | A follow-up about the same page | Reads the page again (a few seconds) | Starts almost at once |
  | Context | Stays small | Grows with each new page; old pages are dropped when it is 70% full |

  The difference is speed: the model server only re-reads what changed since the last request.
- **Clear** forgets the conversation and the recorded console and network data. Closing the sidebar forgets the conversation too.
- The bar at the bottom right shows how full the model's context was at its last reply. If it gets near full, press Clear.
- The model's thinking appears as it works. Afterwards it is folded with the steps under the answer; click "2 steps" to see them.
- Answers are shown with Markdown formatting.

## Pointing at an element

Like the selector in the developer tools:

1. Click the blue arrow icon at the top left of the sidebar
2. Move over the page; the element under the mouse is highlighted
3. Click it. The page doesn't react to that click. Press Esc, or the icon again, to cancel
4. Ask about it: "what is this?", "why is this so wide?", "blur this"

The element is attached to your next message (✕ removes it). It works in read-only mode too.
Elements inside embedded frames can't be picked individually.

## Changing how a page looks

With **Read-only** unticked, you can ask for changes such as "blur the comments section", "hide the ads",
"make that button red" or "add a data-testid to the comment box".

- Changes only affect the page as displayed. Reloading undoes them.
- It can change styles, text, and these attributes: `class`, `id`, `title`, `alt`, `placeholder`, `hidden`,
  `disabled`, `role`, `aria-*`, `data-*`. It can also remove elements.
- It cannot run JavaScript, change where links or forms go, or load outside files.

## Read-only mode: analyze your app

**Read-only is on every time the sidebar opens.** The agent studies the page on your screen without touching it:
good for testing an app on localhost, collecting errors, or checking load speed.

To let it click, type and open pages, untick **Read-only**. The Send button and the bottom area turn red
as a reminder, and the setting is not remembered: next time it is read-only again.

1. Open your app in a tab, with the sidebar open
2. Ask, for example:
   - "What errors does this page have, and which requests failed?"
   - "Why is this page slow? List the slowest requests"

The agent can only read: the page text, scrolling, console, network and timings.
It **cannot click, type, reload or open any other page**. To look at another page, open it yourself and ask again.

## Console, network and performance

Available in both modes. Ask in plain words. The agent can see:

- Console output and uncaught JavaScript errors
- Network requests, with status, timing and headers
- Load timings, sizes by type and the slowest requests

Notes:

- Recording starts when you view a tab with the sidebar open. To capture a page's load, reload it yourself after that.
- Nothing is hidden: the model sees cookies, authorization headers, tokens in URLs and anything your app logs.
- Request and response bodies are not recorded.
- Only the page's own console calls and errors are captured, not warnings Firefox itself prints.

## Limits

- It reads pages as text and does not send screenshots to the model.
- Clicks are simulated, and some sites ignore them.

## What has been tested

In headless Firefox 162 with a throwaway profile: a search-and-click task on a test page, a Wikipedia lookup,
the confirmation prompt, the bot-check stop, the local-address block, debugging a deliberately broken page,
and read-only mode.

Not tested: your normal Firefox profile and logged-in sites.
