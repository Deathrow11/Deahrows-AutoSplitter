"""
send_key.py

Sends a single system-wide key press using pynput. This generates a real
OS-level input event, so other programs' global hotkey listeners (e.g.
LiveSplit) pick it up even when they're not the focused window.

Usage:
    python send_key.py --key F1

Supported key names: A-Z, 0-9, F1-F12, SPACE, ENTER, TAB, ESCAPE,
NUMPAD0-NUMPAD9
"""

import argparse
import sys

from pynput.keyboard import Controller, Key, KeyCode

SPECIAL_KEYS = {
    "SPACE": Key.space,
    "ENTER": Key.enter,
    "TAB": Key.tab,
    "ESCAPE": Key.esc,
    "F1": Key.f1, "F2": Key.f2, "F3": Key.f3, "F4": Key.f4,
    "F5": Key.f5, "F6": Key.f6, "F7": Key.f7, "F8": Key.f8,
    "F9": Key.f9, "F10": Key.f10, "F11": Key.f11, "F12": Key.f12,
}

# Windows virtual-key codes for the numpad digits (VK_NUMPAD0-9 = 0x60-0x69)
NUMPAD_VK = {f"NUMPAD{i}": 0x60 + i for i in range(10)}


def resolve_key(name: str):
    normalized = name.strip().upper()

    if normalized in SPECIAL_KEYS:
        return SPECIAL_KEYS[normalized]

    if normalized in NUMPAD_VK:
        return KeyCode.from_vk(NUMPAD_VK[normalized])

    if len(normalized) == 1 and normalized.isalnum():
        return KeyCode.from_char(normalized.lower())

    raise ValueError(
        f"Unrecognized key: '{name}'. Use A-Z, 0-9, F1-F12, SPACE, ENTER, "
        "TAB, ESCAPE, or NUMPAD0-NUMPAD9."
    )


def main():
    parser = argparse.ArgumentParser(description="Send a single system-wide key press.")
    parser.add_argument("--key", required=True, help="Key name, e.g. F1, A, Numpad1, Space")
    args = parser.parse_args()

    try:
        key = resolve_key(args.key)
    except ValueError as e:
        print(str(e), file=sys.stderr)
        sys.exit(1)

    controller = Controller()
    controller.press(key)
    controller.release(key)
    print(f"Sent key: {args.key}")


if __name__ == "__main__":
    main()
