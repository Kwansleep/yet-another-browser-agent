# browser-agent

A browser sidebar that carries out tasks and answers questions about the page you're on, using a model that runs
on your own PC. Works in Firefox, and in Brave, Chrome and Edge. No cloud account or API key.

## Setup

**1. Have a model server running.** Any server with an OpenAI-compatible API and tool-call support should work.
It has been tested with llama.cpp running Qwen4-35B-A3B. The sidebar expects `http://127.0.0.1:8090/v1` and the
model name `qwen4-35b`; if yours differ, change them in the sidebar's Settings.

**2. Build the extensions.** This creates the `firefox-extension` and `chromium-extension` folders:

On Windows:

```powershell
.\build.cmd
```

On Linux:

```bash
sh build.sh
```

**3. Add the extension:**

- **Firefox:** open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…** and pick
  `firefox-extension\manifest.json`. Repeat after restarting Firefox.
- **Brave, Chrome, Edge:** open `brave://extensions` (or `chrome://`, `edge://`), turn on **Developer mode**,
  click **Load unpacked** and pick the `chromium-extension` folder.

On Linux, write those paths with `/`.

**4. Use it:** click the blue arrow button in the toolbar, type a task and press Enter.

It starts in **Read-only** mode: it can read the page, console and network, but not click or type.
Untick Read-only to let it act.

## Folders

| Folder | What's in it |
|---|---|
| `src\shared\` | Almost all the code: the agent, the sidebar and the page tools |
| `src\firefox\` | What only Firefox needs |
| `src\chromium\` | What only Brave, Chrome and Edge need |
| `firefox-extension\`, `chromium-extension\` | Made by the build script; load these, don't edit them |

## More

- [What the sidebar can do](docs/firefox.md): safety stops, Safer mode, pointing at elements, analyzing your app
- [Brave, Chrome and Edge](docs/chromium.md): what differs
- [Settings and troubleshooting](docs/troubleshooting.md): limits, speed, known problems

## Warning

A web page can try to trick the model. With Read-only off, watch what it does, especially on sites where you're
signed in. The model sees cookies and tokens in the page's network traffic; they stay on your PC as long as the
server address in Settings is your own.
