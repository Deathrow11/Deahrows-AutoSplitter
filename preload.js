const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
    saveSplitter: (data) => ipcRenderer.invoke("save-splitter", data),
    openFolder: (folderPath) => ipcRenderer.invoke("open-folder", folderPath),
    openSplittersFolder: () => ipcRenderer.invoke("open-splitters-folder"),

    listSplitters: () => ipcRenderer.invoke("list-splitters"),
    getSettings: () => ipcRenderer.invoke("get-settings"),
    saveSettings: (partial) => ipcRenderer.invoke("save-settings", partial),

    startWatching: (splitterPath) => ipcRenderer.invoke("start-watching", splitterPath),
    stopWatching: () => ipcRenderer.invoke("stop-watching"),
    captureReference: (splitterPath, splitNumber) =>
        ipcRenderer.invoke("capture-reference", { splitterPath, splitNumber }),

    // Subscribes to watcher events (ready/split/complete/stopped/error).
    // Returns an unsubscribe function.
    onWatcherEvent: (callback) => {
        const listener = (event, data) => callback(data);
        ipcRenderer.on("watcher-event", listener);
        return () => ipcRenderer.removeListener("watcher-event", listener);
    }
});