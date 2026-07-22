// renderer.js — handles sidebar clicks, section toggling, and color settings
window.addEventListener('DOMContentLoaded', () => {
    const sidebarItems = document.querySelectorAll('.sidebar .item, .sidebar .item-main');
    const sections = document.querySelectorAll('.section');

    // Section toggle
    function setActive(targetId) {
        sections.forEach(s => s.classList.toggle('active', s.id === targetId));
        sidebarItems.forEach(it => it.classList.toggle('active', it.getAttribute('data-target') === targetId));
    }

    sidebarItems.forEach(item => {
        const target = item.getAttribute('data-target');
        if (!target) return;
        item.addEventListener('click', () => setActive(target));
    });
    // Ensure there's an initial active section
    if (!document.querySelector('.section.active') && sections.length) {
        setActive(sections[0].id);
    }

    // --- Auto splitter creation modal ---
    const createSplitterBtn = document.getElementById('create-splitter-btn');
    const submitSplitterBtn = document.getElementById('submit-splitter-btn');
    const closeModalBtn = document.getElementById('close-splitter-modal');
    const modalOverlay = document.getElementById('splitter-modal-overlay');
    const nameInput = document.getElementById('input_splitter_name');
    const splitsInput = document.getElementById('input_number_splits');
    const feedbackEl = document.getElementById('splitter-feedback');

    function openModal() {
        modalOverlay.classList.add('active');
        feedbackEl.textContent = '';
        feedbackEl.className = 'splitter-feedback';
        nameInput.focus();
    }

    function closeModal() {
        modalOverlay.classList.remove('active');
        nameInput.value = '';
        splitsInput.value = '';
        feedbackEl.textContent = '';
        feedbackEl.className = 'splitter-feedback';
    }

    if (createSplitterBtn && modalOverlay) {
        createSplitterBtn.addEventListener('click', openModal);
    }

    if (closeModalBtn) {
        closeModalBtn.addEventListener('click', closeModal);
    }

    // Click outside the modal card closes it
    if (modalOverlay) {
        modalOverlay.addEventListener('click', (e) => {
            if (e.target === modalOverlay) closeModal();
        });
    }

    // Escape key closes it
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modalOverlay.classList.contains('active')) {
            closeModal();
        }
    });

    // --- Theme toggle (dark/light) ---
    const darkModeBtn = document.querySelector('.color-settings button:nth-child(1)');
    const lightModeBtn = document.querySelector('.color-settings button:nth-child(2)');

    function applyTheme(theme) {
        document.documentElement.classList.toggle('light-mode', theme === 'light');
        localStorage.setItem('theme', theme);
    }

    // Restore saved theme on load (defaults to dark, which is the app's normal look)
    applyTheme(localStorage.getItem('theme') || 'dark');

    if (darkModeBtn) {
        darkModeBtn.addEventListener('click', () => applyTheme('dark'));
    }
    if (lightModeBtn) {
        lightModeBtn.addEventListener('click', () => applyTheme('light'));
    }

    if (submitSplitterBtn) {
        submitSplitterBtn.addEventListener('click', () => createNewAutoSplitter());
    }

    // --- Active Splitter section ---
    const splitterSelect = document.getElementById('splitter-select');
    const setActiveBtn = document.getElementById('set-active-btn');
    const refreshSplittersBtn = document.getElementById('refresh-splitters-btn');
    const activeSplitterNameEl = document.getElementById('active-splitter-name');
    const startWatchBtn = document.getElementById('start-watch-btn');
    const stopWatchBtn = document.getElementById('stop-watch-btn');
    const watchStatusEl = document.getElementById('watch-status');
    const eventLogEl = document.getElementById('event-log');
    const sidebarActiveLabel = document.getElementById('sidebar-active-label');

    // --- Mode toggle (capture vs watch) ---
    const modeCaptureRadio = document.getElementById('mode-capture');
    const modeWatchRadio = document.getElementById('mode-watch');
    const capturePanel = document.getElementById('capture-mode-panel');
    const watchPanel = document.getElementById('watch-mode-panel');
    const captureSplitSelect = document.getElementById('capture-split-select');
    const captureReferenceBtn = document.getElementById('capture-reference-btn');
    const captureStatusEl = document.getElementById('capture-status');

    // --- Settings: keybind ---
    const keybindInput = document.getElementById('input_split_keybind');
    const saveKeybindBtn = document.getElementById('save-keybind-btn');
    const keybindFeedbackEl = document.getElementById('keybind-feedback');

    // --- Settings: python path ---
    const pythonPathInput = document.getElementById('input_python_path');
    const savePythonPathBtn = document.getElementById('save-python-path-btn');
    const pythonPathHelpEl = document.getElementById('python-path-help');
    const pythonPathFeedbackEl = document.getElementById('python-path-feedback');

    // --- Settings: poll interval ---
    const pollIntervalInput = document.getElementById('input_poll_interval');
    const savePollIntervalBtn = document.getElementById('save-poll-interval-btn');
    const pollIntervalFeedbackEl = document.getElementById('poll-interval-feedback');

    let currentSettings = null;

    function logEvent(text, cls = '') {
        if (!eventLogEl) return;
        const line = document.createElement('div');
        line.className = 'event-log-line' + (cls ? ' ' + cls : '');
        line.textContent = `[${new Date().toLocaleTimeString()}] ${text}`;
        eventLogEl.appendChild(line);
        eventLogEl.scrollTop = eventLogEl.scrollHeight;
    }

    function setMode(mode) {
        capturePanel.style.display = mode === 'capture' ? 'block' : 'none';
        watchPanel.style.display = mode === 'watch' ? 'block' : 'none';
    }

    if (modeCaptureRadio) modeCaptureRadio.addEventListener('change', () => { if (modeCaptureRadio.checked) setMode('capture'); });
    if (modeWatchRadio) modeWatchRadio.addEventListener('change', () => { if (modeWatchRadio.checked) setMode('watch'); });

    function populateCaptureSplitSelect() {
        if (!captureSplitSelect) return;
        captureSplitSelect.innerHTML = '';

        const amount = currentSettings && currentSettings.activeSplitter
            ? currentSettings.activeSplitter.amountOfSplits
            : null;

        if (!amount) {
            const opt = document.createElement('option');
            opt.textContent = 'Set an active splitter first';
            opt.disabled = true;
            captureSplitSelect.appendChild(opt);
            return;
        }

        for (let i = 1; i <= amount; i++) {
            const opt = document.createElement('option');
            opt.value = String(i);
            opt.textContent = `Split ${i}`;
            captureSplitSelect.appendChild(opt);
        }
    }

    function updateActiveSplitterDisplay() {
        if (currentSettings && currentSettings.activeSplitter) {
            activeSplitterNameEl.textContent = `Active: ${currentSettings.activeSplitter.name}`;
            if (sidebarActiveLabel) sidebarActiveLabel.textContent = currentSettings.activeSplitter.name;
        } else {
            activeSplitterNameEl.textContent = 'No splitter selected';
            if (sidebarActiveLabel) sidebarActiveLabel.textContent = 'Active Splitter';
        }
        populateCaptureSplitSelect();
    }

    async function loadSettingsIntoUI() {
        if (!window.electronAPI) return;
        try {
            currentSettings = await window.electronAPI.getSettings();
            if (keybindInput) keybindInput.value = currentSettings.keybind || '';
            if (pythonPathInput) pythonPathInput.value = currentSettings.pythonPath || '';
            if (currentSettings.bundledPython && pythonPathHelpEl) {
                pythonPathHelpEl.textContent =
                    'Bundled Python tools are in use (python-bin). The field below is only needed if you run from source without a build.';
            }
            if (pollIntervalInput) pollIntervalInput.value = currentSettings.pollInterval ?? 0.25;
            updateActiveSplitterDisplay();
        } catch (err) {
            console.error('Failed to load settings:', err);
            watchStatusEl.textContent = `Failed to load settings: ${err.message}`;
            watchStatusEl.className = 'splitter-feedback error';
        }
    }

    async function populateSplitterDropdown() {
        if (!window.electronAPI || !splitterSelect) return;

        let result;
        try {
            result = await window.electronAPI.listSplitters();
        } catch (err) {
            watchStatusEl.textContent = `Failed to list splitters: ${err.message}`;
            watchStatusEl.className = 'splitter-feedback error';
            return;
        }

        splitterSelect.innerHTML = '';

        if (!result.success || result.splitters.length === 0) {
            const opt = document.createElement('option');
            opt.textContent = 'No auto splitters found';
            opt.disabled = true;
            splitterSelect.appendChild(opt);
            return;
        }

        result.splitters.forEach(splitter => {
            const opt = document.createElement('option');
            opt.value = splitter.path;
            opt.dataset.name = splitter.name;
            opt.dataset.amount = splitter.amountOfSplits ?? '';
            const sourceLabel = splitter.source === 'premade' ? 'Premade' : 'Yours';
            opt.textContent = `${splitter.name} (${splitter.amountOfSplits ?? '?'} splits — ${sourceLabel})`;
            splitterSelect.appendChild(opt);
        });

        // Reflect whatever is actually saved as active, so re-opening this tab
        // doesn't look like the selection was lost.
        if (currentSettings && currentSettings.activeSplitter) {
            splitterSelect.value = currentSettings.activeSplitter.path;
        }
        updateActiveSplitterDisplay();
    }

    if (setActiveBtn) {
        setActiveBtn.addEventListener('click', async () => {
            const selectedOption = splitterSelect.selectedOptions[0];
            if (!selectedOption || !selectedOption.value) return;

            try {
                currentSettings = await window.electronAPI.saveSettings({
                    activeSplitter: {
                        name: selectedOption.dataset.name,
                        path: selectedOption.value,
                        amountOfSplits: selectedOption.dataset.amount ? Number(selectedOption.dataset.amount) : null
                    }
                });
                updateActiveSplitterDisplay();
                logEvent(`Active splitter set to: ${selectedOption.dataset.name}`);
            } catch (err) {
                watchStatusEl.textContent = `Failed to save active splitter: ${err.message}`;
                watchStatusEl.className = 'splitter-feedback error';
            }
        });
    }

    if (refreshSplittersBtn) {
        refreshSplittersBtn.addEventListener('click', populateSplitterDropdown);
    }

    if (startWatchBtn) {
        startWatchBtn.addEventListener('click', async () => {
            if (!currentSettings || !currentSettings.activeSplitter) {
                watchStatusEl.textContent = 'Select and set an active splitter first.';
                watchStatusEl.className = 'splitter-feedback error';
                return;
            }

            // Disable immediately so rapid clicks can't queue up multiple start calls
            // while we're waiting on the IPC round-trip.
            startWatchBtn.disabled = true;
            watchStatusEl.textContent = 'Starting...';
            watchStatusEl.className = 'splitter-feedback';

            try {
                const result = await window.electronAPI.startWatching(currentSettings.activeSplitter.path);
                if (result.success) {
                    watchStatusEl.textContent = 'Watching for splits...';
                    watchStatusEl.className = 'splitter-feedback success';
                    stopWatchBtn.disabled = false;
                    logEvent('Started watching.');
                } else {
                    watchStatusEl.textContent = `Error: ${result.error}`;
                    watchStatusEl.className = 'splitter-feedback error';
                    startWatchBtn.disabled = false;
                }
            } catch (err) {
                watchStatusEl.textContent = `Error: ${err.message}`;
                watchStatusEl.className = 'splitter-feedback error';
                startWatchBtn.disabled = false;
            }
        });
    }

    if (stopWatchBtn) {
        stopWatchBtn.addEventListener('click', async () => {
            stopWatchBtn.disabled = true;
            watchStatusEl.textContent = 'Stopping...';

            try {
                const result = await window.electronAPI.stopWatching();
                if (result.success) {
                    watchStatusEl.textContent = 'Stopped.';
                    watchStatusEl.className = 'splitter-feedback';
                    logEvent('Stopped watching.');
                } else {
                    // Watcher had already exited on its own — reconcile the UI to match.
                    watchStatusEl.textContent = result.error || 'Watcher was not running.';
                    watchStatusEl.className = 'splitter-feedback';
                    logEvent(result.error || 'Watcher was not running.');
                }
            } finally {
                startWatchBtn.disabled = false;
                stopWatchBtn.disabled = true;
            }
        });
    }

    if (captureReferenceBtn) {
        captureReferenceBtn.addEventListener('click', async () => {
            if (!currentSettings || !currentSettings.activeSplitter) {
                captureStatusEl.textContent = 'Select and set an active splitter first.';
                captureStatusEl.className = 'splitter-feedback error';
                return;
            }

            const splitNumber = captureSplitSelect.value;
            if (!splitNumber) {
                captureStatusEl.textContent = 'Choose a split number first.';
                captureStatusEl.className = 'splitter-feedback error';
                return;
            }

            captureReferenceBtn.disabled = true;
            captureStatusEl.textContent = 'Opening capture window — switch to your game now...';
            captureStatusEl.className = 'splitter-feedback';

            try {
                const result = await window.electronAPI.captureReference(
                    currentSettings.activeSplitter.path,
                    Number(splitNumber)
                );
                if (!result.success) {
                    captureStatusEl.textContent = `Error: ${result.error}`;
                    captureStatusEl.className = 'splitter-feedback error';
                    captureReferenceBtn.disabled = false;
                }
                // On success, wait for the capture-complete event to re-enable the button.
            } catch (err) {
                captureStatusEl.textContent = `Error: ${err.message}`;
                captureStatusEl.className = 'splitter-feedback error';
                captureReferenceBtn.disabled = false;
            }
        });
    }

    if (window.electronAPI && window.electronAPI.onWatcherEvent) {
        window.electronAPI.onWatcherEvent((data) => {
            switch (data.event) {
                case 'ready':
                    logEvent(`Ready — watching ${data.total_splits} split(s).`);
                    break;
                case 'skip':
                    logEvent(`Split ${data.split_index} skipped — ${data.reason}.`, 'error');
                    break;
                case 'split':
                    logEvent(`Split ${data.split_index} triggered (score ${data.score}).`, 'success');
                    break;
                case 'complete':
                    logEvent('All splits complete.', 'success');
                    watchStatusEl.textContent = 'Finished — all splits complete.';
                    watchStatusEl.className = 'splitter-feedback success';
                    startWatchBtn.disabled = false;
                    stopWatchBtn.disabled = true;
                    break;
                case 'stopped':
                    logEvent(`Watcher process ended (exit code ${data.code}).`);
                    watchStatusEl.textContent = 'Stopped.';
                    watchStatusEl.className = 'splitter-feedback';
                    startWatchBtn.disabled = false;
                    stopWatchBtn.disabled = true;
                    break;
                case 'log':
                    // Raw diagnostic output from the Python watcher (stderr) — surfaced here
                    // so you can see exactly what it's doing without opening a terminal.
                    logEvent(data.message);
                    break;
                case 'capture-started':
                    logEvent(`Capture started for split ${data.split_index}.`);
                    break;
                case 'capture-log':
                    logEvent(data.message);
                    break;
                case 'capture-complete':
                    if (data.success) {
                        logEvent(`Reference saved for split ${data.split_index}.`, 'success');
                        captureStatusEl.textContent = `Saved reference for split ${data.split_index}.`;
                        captureStatusEl.className = 'splitter-feedback success';
                    } else {
                        const reason = data.error || `capture window closed without a selection (exit code ${data.code})`;
                        logEvent(`Capture for split ${data.split_index} failed: ${reason}`, 'error');
                        captureStatusEl.textContent = `Failed: ${reason}`;
                        captureStatusEl.className = 'splitter-feedback error';
                    }
                    captureReferenceBtn.disabled = false;
                    break;
                case 'error':
                    logEvent(`Error: ${data.message}`, 'error');
                    watchStatusEl.textContent = `Error: ${data.message}`;
                    watchStatusEl.className = 'splitter-feedback error';
                    startWatchBtn.disabled = false;
                    stopWatchBtn.disabled = true;
                    break;
                default:
                    logEvent(JSON.stringify(data));
            }
        });
    }

    if (saveKeybindBtn) {
        saveKeybindBtn.addEventListener('click', async () => {
            const value = keybindInput.value.trim();
            if (!value) {
                keybindFeedbackEl.textContent = 'Enter a key name first.';
                keybindFeedbackEl.className = 'splitter-feedback error';
                return;
            }
            currentSettings = await window.electronAPI.saveSettings({ keybind: value });
            keybindFeedbackEl.textContent = `Saved: ${value}`;
            keybindFeedbackEl.className = 'splitter-feedback success';
        });
    }

    if (savePythonPathBtn) {
        savePythonPathBtn.addEventListener('click', async () => {
            const value = pythonPathInput.value.trim();
            if (!value) {
                pythonPathFeedbackEl.textContent = 'Enter a command first (e.g. python, py, python3).';
                pythonPathFeedbackEl.className = 'splitter-feedback error';
                return;
            }
            currentSettings = await window.electronAPI.saveSettings({ pythonPath: value });
            pythonPathFeedbackEl.textContent = `Saved: ${value}`;
            pythonPathFeedbackEl.className = 'splitter-feedback success';
        });
    }

    if (savePollIntervalBtn) {
        savePollIntervalBtn.addEventListener('click', async () => {
            const value = parseFloat(pollIntervalInput.value);
            if (!value || value <= 0) {
                pollIntervalFeedbackEl.textContent = 'Enter a positive number of seconds (e.g. 0.1).';
                pollIntervalFeedbackEl.className = 'splitter-feedback error';
                return;
            }
            currentSettings = await window.electronAPI.saveSettings({ pollInterval: value });
            pollIntervalFeedbackEl.textContent = `Saved: checking every ${value}s (~${(1 / value).toFixed(1)}x/sec).`;
            pollIntervalFeedbackEl.className = 'splitter-feedback success';
        });
    }

    // Refresh the splitter list whenever the Active Splitter tab is opened
    const activeSplitterTab = document.querySelector('.sidebar .item[data-target="active-splitter"]');
    if (activeSplitterTab) {
        activeSplitterTab.addEventListener('click', populateSplitterDropdown);
    }

    loadSettingsIntoUI();
    populateSplitterDropdown();

    async function createNewAutoSplitter() {
        const speedrunTitle = nameInput.value.trim();
        const amountOfSplits = parseInt(splitsInput.value, 10);

        if (!speedrunTitle) {
            feedbackEl.textContent = 'Please enter a splitter name.';
            feedbackEl.className = 'splitter-feedback error';
            nameInput.focus();
            return;
        }

        if (!Number.isInteger(amountOfSplits) || amountOfSplits < 1) {
            feedbackEl.textContent = 'Please enter a valid number of splits.';
            feedbackEl.className = 'splitter-feedback error';
            splitsInput.focus();
            return;
        }

        const data = {
            speedrun_title: speedrunTitle,
            amount_of_splits: amountOfSplits,
        };

        if (!window.electronAPI) {
            feedbackEl.textContent = 'Save unavailable: electronAPI bridge not found.';
            feedbackEl.className = 'splitter-feedback error';
            return;
        }

        const result = await window.electronAPI.saveSplitter(data);

        if (result.success) {
            feedbackEl.textContent = `Saved to ${result.folderPath}`;
            feedbackEl.className = 'splitter-feedback success';
            setTimeout(closeModal, 1200);
        } else {
            feedbackEl.textContent = `Error saving file: ${result.error}`;
            feedbackEl.className = 'splitter-feedback error';
        }
    }
});

async function openFolder(folderPath) {
    if (!window.electronAPI) return;
    const result = await window.electronAPI.openFolder(folderPath);
    if (!result.success) {
        console.error("Failed to open folder:", result.error);
    }
}

const importSplitterBtn = document.getElementById("import-splitter-btn");
if (importSplitterBtn) {
    importSplitterBtn.addEventListener("click", async () => {
        if (!window.electronAPI) return;
        const result = await window.electronAPI.openSplittersFolder();
        if (!result.success) {
            console.error("Failed to open folder:", result.error);
        }
    });
}