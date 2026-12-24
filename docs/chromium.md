# Brave, Chrome and Edge

The same sidebar agent as in Firefox, opened in the browser's side panel. See [firefox.md](firefox.md) for what it
can do: read-only mode, Safer mode, the safety stops and so on all work the same.

## Install

1. Run `build.cmd` (Linux: `sh build.sh`), then open `brave://extensions` (or `chrome://extensions`, `edge://extensions`)
2. Turn on **Developer mode**
3. Click **Load unpacked** and pick the `chromium-extension` folder
4. Start the model server, then click the blue arrow button in the toolbar
   (pin it from the puzzle-piece menu if it's hidden)

Unlike in Firefox, it stays installed after the browser restarts.

To use it in private windows, turn on **Allow in Private** (or Incognito) on the extension's details page.

## After changing the code

Both browsers share the code in `src\shared\`. Files only Chromium needs are in `src\chromium\`. Don't edit
`chromium-extension\`; change the source, rebuild, then press the reload arrow on the extension's card:

```powershell
.\build.cmd
```

On Linux, run `sh build.sh`.

## What has been tested

In Brave 159 with a throwaway profile: loading the extension, opening the side panel, console and network analysis,
a search-and-click task, the Safer countdown, a refused delete, and records surviving the browser idling.

Not tested: Chrome and Edge, and clicking the toolbar button by hand.
