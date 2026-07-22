# PyInstaller spec: one shared onedir bundle with three CLI entry points.
# Output: dist/python-bin/auto_splitter.exe, create_reference.exe, send_key.exe (+ _internal)

block_cipher = None

_shared_hidden = [
    "cv2",
    "numpy",
    "mss",
]

a_watcher = Analysis(
    ["auto_splitter.py"],
    pathex=[],
    binaries=[],
    datas=[],
    hiddenimports=_shared_hidden,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
    optimize=0,
)

a_capture = Analysis(
    ["create_reference.py"],
    pathex=[],
    binaries=[],
    datas=[],
    hiddenimports=_shared_hidden,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
    optimize=0,
)

a_key = Analysis(
    ["send_key.py"],
    pathex=[],
    binaries=[],
    datas=[],
    hiddenimports=["pynput", "pynput.keyboard", "pynput.keyboard._win32"],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
    optimize=0,
)

MERGE(
    (a_watcher, "auto_splitter", "python-bin"),
    (a_capture, "create_reference", "python-bin"),
    (a_key, "send_key", "python-bin"),
)

pyz_watcher = PYZ(a_watcher.pure, cipher=block_cipher)
pyz_capture = PYZ(a_capture.pure, cipher=block_cipher)
pyz_key = PYZ(a_key.pure, cipher=block_cipher)

exe_watcher = EXE(
    pyz_watcher,
    a_watcher.scripts,
    [],
    exclude_binaries=True,
    name="auto_splitter",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    console=True,
)

exe_capture = EXE(
    pyz_capture,
    a_capture.scripts,
    [],
    exclude_binaries=True,
    name="create_reference",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    console=True,
)

exe_key = EXE(
    pyz_key,
    a_key.scripts,
    [],
    exclude_binaries=True,
    name="send_key",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    console=True,
)

coll = COLLECT(
    exe_watcher,
    exe_capture,
    exe_key,
    a_watcher.binaries,
    a_watcher.zipfiles,
    a_watcher.datas,
    a_capture.binaries,
    a_capture.zipfiles,
    a_capture.datas,
    a_key.binaries,
    a_key.zipfiles,
    a_key.datas,
    strip=False,
    upx=True,
    upx_exclude=[],
    name="python-bin",
)
