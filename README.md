# Deathrow Auto Splitter

A desktop app for creating auto splitters for speedrun games that don't support RAM reading. It watches a region of your screen during a run and automatically sends a split keypress (e.g. to LiveSplit) when it detects a match against reference images you capture ahead of time.

## Features

- **Create custom auto splitters** for any game — no RAM reading or memory addresses required
- **Capture reference screenshots** for each split at the exact in-game moment you want it to trigger
- **Automatic screen watching** during a run, using image matching (SSIM) tolerant of minor animation/compression noise
- **System-wide split keybind** sent on match, picked up by LiveSplit or any other program listening for that hotkey
- Light/dark mode, adjustable screen check rate, and per-split match thresholds

## Download

Grab the latest installer from the [Releases](../../releases) page — `Deathrow Auto Splitter-Setup-x.x.x.exe`. No Python or Node.js installation required; everything needed is bundled.

## Usage

1. Open **Auto Splitter Creator** and create a new splitter with the number of splits your run needs.
2. Go to **Active Splitter**, select it, and set it active.
3. In **Capture Reference Screenshots** mode, play through the game and capture a reference for each split at the moment it should trigger.
4. Switch to **Run Auto Splitter (Watch)** mode and hit **Start Watching** during your run — it'll fire your configured keybind each time a split is detected.
5. Configure your split keybind and screen check rate under **Settings**.

## Building from source

Requirements: Node.js, npm, and Python 3.10+ (`py` or `python` on PATH).

```
npm install
npm run dist:full
```

This builds the bundled Python executables (via PyInstaller) and packages the Electron app into a Windows installer under `release/`. See [python/README.md](README.md) for details on the underlying image-matching engine, or run `npm run dist` alone if you've already built the Python bundle.

## Credits

- **Programmer:** Deathrow
- **YouTube:** [@BD_Deathrow](https://www.youtube.com/@BD_Deathrow)
- **Discord:** dea1hrow

## License

ISC
