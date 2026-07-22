const { app, BrowserWindow, ipcMain, Menu, shell } = require("electron");
const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");

Menu.setApplicationMenu(null);

function isPackagedApp() {
    return app.isPackaged;
}

function getUserSplittersDir() {
    if (isPackagedApp()) {
        return path.join(app.getPath("userData"), "Autosplitters", "UserCreatedAutosplitters");
    }
    return path.join(__dirname, "Autosplitters", "UserCreatedAutosplitters");
}

function getPremadeSplittersDir() {
    return path.join(__dirname, "Autosplitters", "PremadeAutosplitters");
}

function getSettingsPath() {
    if (isPackagedApp()) {
        return path.join(app.getPath("userData"), "settings.json");
    }
    return path.join(__dirname, "settings.json");
}

function getAutosplittersBrowseDir() {
    if (isPackagedApp()) {
        return path.join(app.getPath("userData"), "Autosplitters");
    }
    return path.join(__dirname, "Autosplitters");
}

function getPythonBinDirs() {
    const dirs = [];
    if (isPackagedApp()) {
        dirs.push(path.join(process.resourcesPath, "python-bin"));
    }
    dirs.push(path.join(__dirname, "python-bin"));
    dirs.push(path.join(__dirname, "dist", "python-bin"));
    return dirs;
}

const DEFAULT_SETTINGS = {
    activeSplitter: null,   // { name, path }
    keybind: "F1",
    pythonPath: "python",
    pollInterval: 0.25   // seconds between screen checks — lower = checks more often per second
};

// When present (PyInstaller build), these replace system Python + .py scripts.
function getBundledPythonExe(toolBaseName) {
    const exeName = process.platform === "win32" ? `${toolBaseName}.exe` : toolBaseName;
    for (const dir of getPythonBinDirs()) {
        const flat = path.join(dir, exeName);
        if (fs.existsSync(flat)) {
            return flat;
        }
        const nested = path.join(dir, toolBaseName, exeName);
        if (fs.existsSync(nested)) {
            return nested;
        }
    }
    return null;
}

function spawnPythonTool(toolBaseName, args) {
    const bundled = getBundledPythonExe(toolBaseName);
    if (bundled) {
        return spawn(bundled, args, { cwd: path.dirname(bundled) });
    }

    const settings = loadSettings();
    const scriptPath = path.join(__dirname, `${toolBaseName}.py`);
    return spawn(settings.pythonPath, [scriptPath, ...args]);
}

let mainWindow = null;
let watcherProcess = null;
let captureProcess = null;

function ensureSplittersDir() {
    const dir = getUserSplittersDir();
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    if (isPackagedApp()) {
        const root = getAutosplittersBrowseDir();
        if (!fs.existsSync(root)) {
            fs.mkdirSync(root, { recursive: true });
        }
    }
}

function sanitizeFileName(name) {
    return name
        .trim()
        .replace(/[<>:"/\\|?*\x00-\x1F]/g, "") // strip characters illegal in filenames
        .replace(/\s+/g, "_")
        .slice(0, 100) || "unnamed_splitter";
}

function loadSettings() {
    const settingsPath = getSettingsPath();
    try {
        if (fs.existsSync(settingsPath)) {
            const raw = fs.readFileSync(settingsPath, "utf-8");
            return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
        }
    } catch (err) {
        console.error("Failed to read settings.json, using defaults:", err.message);
    }
    return { ...DEFAULT_SETTINGS };
}

function saveSettings(partial) {
    const settingsPath = getSettingsPath();
    const settingsDir = path.dirname(settingsPath);
    if (!fs.existsSync(settingsDir)) {
        fs.mkdirSync(settingsDir, { recursive: true });
    }
    const merged = { ...loadSettings(), ...partial };
    fs.writeFileSync(settingsPath, JSON.stringify(merged, null, 4), "utf-8");
    return merged;
}

// Scans both Premade and UserCreated folders for splitters, reading each
// splitter's own JSON config for its display name and split count.
function listAllSplitters() {
    const results = [];

    const scanDir = (rootDir, source) => {
        if (!fs.existsSync(rootDir)) return;

        for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
            if (!entry.isDirectory()) continue;

            const splitterFolder = path.join(rootDir, entry.name);
            const jsonFiles = fs.readdirSync(splitterFolder).filter(f => f.endsWith(".json"));
            if (jsonFiles.length === 0) continue;

            try {
                const config = JSON.parse(fs.readFileSync(path.join(splitterFolder, jsonFiles[0]), "utf-8"));
                results.push({
                    name: config.speedrun_title || entry.name,
                    path: splitterFolder,
                    amountOfSplits: config.amount_of_splits ?? null,
                    source
                });
            } catch (err) {
                console.error(`Skipping unreadable splitter config in ${splitterFolder}:`, err.message);
            }
        }
    };

    scanDir(getUserSplittersDir(), "user");
    scanDir(getPremadeSplittersDir(), "premade");

    return results;
}

function sendWatcherEvent(event) {
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("watcher-event", event);
    }
}

// Fires the configured keybind system-wide via send_key.py (pynput), so
// external programs (e.g. LiveSplit) listening for a global hotkey pick it up.
function sendSplitKeypress() {
    const settings = loadSettings();
    const proc = spawnPythonTool("send_key", ["--key", settings.keybind]);

    proc.stderr.on("data", (data) => {
        console.error("send_key.py error:", data.toString());
    });

    proc.on("error", (err) => {
        console.error("Failed to launch send_key.py:", err.message);
    });
}

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        icon: path.join(__dirname, "icon.ico"),
        webPreferences: {
            preload: path.join(__dirname, "preload.js"),
            contextIsolation: true,
            nodeIntegration: false
        }
    });

    mainWindow.loadFile("index.html");
}

app.whenReady().then(() => {
    ensureSplittersDir();
    createWindow();
});

app.on("window-all-closed", () => {
    if (watcherProcess) {
        watcherProcess.kill();
    }
    if (captureProcess) {
        captureProcess.kill();
    }
    if (process.platform !== "darwin") {
        app.quit();
    }
});

ipcMain.handle("save-splitter", async (event, data) => {
    try {
        ensureSplittersDir();

        const folderName = sanitizeFileName(data.speedrun_title);
        const splitterFolder = path.join(getUserSplittersDir(), folderName);

        if (!fs.existsSync(splitterFolder)) {
            fs.mkdirSync(splitterFolder, { recursive: true });
        }

        const filePath = path.join(splitterFolder, folderName + ".json");
        fs.writeFileSync(filePath, JSON.stringify(data, null, 4), "utf-8");

        for (let i = 1; i <= data.amount_of_splits; i++) {
            const splitFolder = path.join(splitterFolder, `Split ${i}`);
            if (!fs.existsSync(splitFolder)) {
                fs.mkdirSync(splitFolder, { recursive: true });
            }
        }

        return { success: true, filePath, folderPath: splitterFolder };
    } catch (err) {
        return { success: false, error: err.message };
    }
});

ipcMain.handle("open-folder", async (event, folderPath) => {
    const result = await shell.openPath(folderPath);
    return { success: result === "", error: result || null };
});

ipcMain.handle("open-splitters-folder", async () => {
    const autosplittersDir = getAutosplittersBrowseDir();

    if (!fs.existsSync(autosplittersDir)) {
        fs.mkdirSync(autosplittersDir, { recursive: true });
    }

    const result = await shell.openPath(autosplittersDir);
    return { success: result === "", error: result || null };
});

ipcMain.handle("list-splitters", async () => {
    try {
        return { success: true, splitters: listAllSplitters() };
    } catch (err) {
        return { success: false, error: err.message, splitters: [] };
    }
});

ipcMain.handle("get-settings", async () => {
    const settings = loadSettings();
    return {
        ...settings,
        bundledPython: Boolean(getBundledPythonExe("auto_splitter"))
    };
});

ipcMain.handle("save-settings", async (event, partial) => {
    return saveSettings(partial);
});

// Spawns auto_splitter.py against the given splitter folder, streams its
// JSON events back to the renderer, and fires a system-wide keypress
// every time a "split" event comes through.
ipcMain.handle("start-watching", async (event, splitterPath) => {
    if (watcherProcess) {
        return { success: false, error: "A watcher is already running. Stop it first." };
    }

    const settings = loadSettings();

    watcherProcess = spawnPythonTool("auto_splitter", [
        "--splitter-dir", splitterPath,
        "--poll-interval", String(settings.pollInterval)
    ]);

    let stdoutBuffer = "";

    watcherProcess.stdout.on("data", (chunk) => {
        stdoutBuffer += chunk.toString();
        const lines = stdoutBuffer.split("\n");
        stdoutBuffer = lines.pop(); // keep any incomplete trailing line for next time

        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;

            try {
                const parsedEvent = JSON.parse(trimmed);
                sendWatcherEvent(parsedEvent);

                if (parsedEvent.event === "split") {
                    sendSplitKeypress();
                }
            } catch (err) {
                console.error("Could not parse watcher output line:", trimmed);
            }
        }
    });

    watcherProcess.stderr.on("data", (data) => {
        const text = data.toString().trim();
        console.error("[python]", text);
        if (text) {
            sendWatcherEvent({ event: "log", message: text });
        }
    });

    watcherProcess.on("close", (code) => {
        sendWatcherEvent({ event: "stopped", code });
        watcherProcess = null;
    });

    watcherProcess.on("error", (err) => {
        sendWatcherEvent({ event: "error", message: `Failed to start Python: ${err.message}` });
        watcherProcess = null;
    });

    return { success: true };
});

ipcMain.handle("stop-watching", async () => {
    if (!watcherProcess) {
        return { success: false, error: "No watcher is currently running." };
    }
    watcherProcess.kill();
    watcherProcess = null;
    return { success: true };
});

// Spawns create_reference.py for one split. This opens its own screenshot
// selection window (separate from the Electron window) — the user drags a
// box around the trigger region, and the script saves reference.png +
// region.json into that split's folder. Runs fire-and-forget since the
// ROI selection is interactive and can take an arbitrary amount of time.
ipcMain.handle("capture-reference", async (event, { splitterPath, splitNumber }) => {
    if (captureProcess) {
        return { success: false, error: "A capture is already in progress." };
    }

    captureProcess = spawnPythonTool("create_reference", [
        "--splitter-dir", splitterPath,
        "--split", String(splitNumber)
    ]);

    let stdoutBuffer = "";

    const forwardLine = (line) => {
        const trimmed = line.trim();
        if (trimmed) sendWatcherEvent({ event: "capture-log", message: trimmed });
    };

    captureProcess.stdout.on("data", (chunk) => {
        stdoutBuffer += chunk.toString();
        const lines = stdoutBuffer.split("\n");
        stdoutBuffer = lines.pop();
        lines.forEach(forwardLine);
    });

    captureProcess.stderr.on("data", (chunk) => {
        chunk.toString().split("\n").forEach(forwardLine);
    });

    captureProcess.on("close", (code) => {
        sendWatcherEvent({
            event: "capture-complete",
            split_index: splitNumber,
            success: code === 0,
            code
        });
        captureProcess = null;
    });

    captureProcess.on("error", (err) => {
        sendWatcherEvent({
            event: "capture-complete",
            split_index: splitNumber,
            success: false,
            error: `Failed to start Python: ${err.message}`
        });
        captureProcess = null;
    });

    sendWatcherEvent({ event: "capture-started", split_index: splitNumber });
    return { success: true };
});