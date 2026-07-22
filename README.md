# Auto Splitter — Image Matching (Python)

Screen-watching engine for the auto splitter. Watches a region of the
screen and detects when it matches a stored reference image, using SSIM
(structural similarity) rather than exact pixel matching so it tolerates
minor animation/compression noise.

## Setup

For **development**, install Python dependencies:

```
pip install -r requirements.txt
```

For **distribution**, build a Windows installer (includes Electron + bundled Python — users do not install Python or Node):

```
npm run dist:full
```

Requirements on your build machine: Node.js, npm, and Python 3.10+ (`py` or `python` on PATH).

Output: `release/Deathrow Auto Splitter-Setup-1.0.0.exe` — give users that single setup file.

Steps only (if Python bundle is already built):

```
npm run dist
```

User-created splitters and settings are stored under `%APPDATA%\\deathrowautosplitter` after install. Premade splitters ship inside the app.

## 1. Creating reference images (during splitter setup)

Run this once per split, at the exact moment in-game where the split
should trigger. It opens a screenshot and lets you drag a box around the
distinctive region (a logo, an item icon, a loading screen — whatever is
stable and unique to that moment).

```
python create_reference.py --splitter-dir "path/to/Autosplitters/UserCreatedAutosplitters/MySplitter" --split 1
```

This saves `reference.png` and `region.json` directly into that split's
`Split 1` folder — the same folder your Electron app already creates.

Controls in the selection window: drag to draw the box, ENTER/SPACE to
confirm, C to cancel.

Optional flags:
- `--threshold 0.85` — how strict the match needs to be (0–1, higher = stricter). Tune per split if some scenes are noisier than others.
- `--monitor 2` — for multi-monitor setups.

## 2. Running the watcher (during an actual speedrun)

```
python auto_splitter.py --splitter-dir "path/to/Autosplitters/UserCreatedAutosplitters/MySplitter"
```

It walks through the splits in order (1, 2, 3, ...), watching for each
one's reference region, and prints a JSON line to **stdout** every time
something happens:

```json
{"event": "ready", "total_splits": 6}
{"event": "split", "split_index": 1, "score": 0.912}
{"event": "split", "split_index": 2, "score": 0.887}
{"event": "complete"}
{"event": "error", "message": "..."}
```

All debug/progress logging goes to **stderr**, so stdout only ever
contains clean JSON lines — safe to parse line-by-line.

Splits with no `reference.png`/`region.json` yet are skipped automatically.

## 3. Wiring into Electron (main.js)

```js
const { spawn } = require("child_process");

function startWatching(splitterDir, onEvent) {
    const proc = spawn("python", ["auto_splitter.py", "--splitter-dir", splitterDir], {
        cwd: path.join(__dirname, "python") // wherever you place these files
    });

    proc.stdout.on("data", (chunk) => {
        chunk.toString().split("\n").filter(Boolean).forEach((line) => {
            try {
                onEvent(JSON.parse(line));
            } catch (e) {
                console.error("Bad event line:", line);
            }
        });
    });

    proc.stderr.on("data", (chunk) => console.log("[python]", chunk.toString()));
    proc.on("close", (code) => console.log("watcher exited with code", code));

    return proc; // hang onto this so you can proc.kill() to stop watching
}
```

Then forward `onEvent` calls to the renderer via `webContents.send(...)`
and an IPC listener, same pattern as your existing `save-splitter` flow.

## Files

| File | Purpose |
|---|---|
| `capture_utils.py` | Screen grabbing (`mss`) + interactive region selection |
| `matcher.py` | SSIM-based image comparison |
| `create_reference.py` | CLI: capture + save a reference for one split |
| `auto_splitter.py` | CLI: watch all splits in order, emit JSON events |

## Tuning notes

- SSIM threshold is scene-dependent. Flat, high-contrast scenes (loading
  screens, menus) can use a high threshold like 0.9+. Busy/textured
  in-game scenes may need 0.75–0.85 to avoid false negatives from minor
  animation.
- If a split moment isn't a single static frame (e.g. it's mid-fade),
  consider capturing the reference a fraction of a second into the
  transition rather than at the very start.
- `--cooldown` (default 3s) prevents the same split firing twice in a
  row while the matching screen is still on-screen.
