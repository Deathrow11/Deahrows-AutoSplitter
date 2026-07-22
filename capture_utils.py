"""
capture_utils.py

Screen-grabbing and region-of-interest (ROI) selection helpers.

A "region" is always a dict of the form:
    {"top": int, "left": int, "width": int, "height": int}
This matches the format `mss` expects directly, so it can be stored in
JSON and passed straight through without translation.
"""

import mss
import numpy as np
import cv2


def grab_region(region: dict) -> np.ndarray:
    """
    Capture the given screen region and return it as a BGR numpy array
    (OpenCV's native format). `region` must have top/left/width/height keys.
    """
    with mss.mss() as sct:
        raw = np.array(sct.grab(region))  # BGRA
    return cv2.cvtColor(raw, cv2.COLOR_BGRA2BGR)


def grab_full_screen(monitor_index: int = 1) -> np.ndarray:
    """
    Capture the full screen (or a specific monitor if you have multiple).
    monitor_index=1 is the primary monitor when using mss (0 = "all monitors combined").
    """
    with mss.mss() as sct:
        raw = np.array(sct.grab(sct.monitors[monitor_index]))
    return cv2.cvtColor(raw, cv2.COLOR_BGRA2BGR)


def select_roi_interactively(monitor_index: int = 1) -> tuple[dict, np.ndarray]:
    """
    Takes a full-screen screenshot, opens an OpenCV window, and lets the user
    drag a box around the region they want to use as a split trigger.

    Controls (standard cv2.selectROI behavior):
        - Drag to draw the box
        - Press ENTER or SPACE to confirm
        - Press 'c' to cancel and get an empty selection

    Returns:
        (region_dict, cropped_image)
    """
    full_frame = grab_full_screen(monitor_index)

    window_name = "Select split region - ENTER to confirm, C to cancel"
    x, y, w, h = cv2.selectROI(window_name, full_frame, showCrosshair=True, fromCenter=False)
    cv2.destroyWindow(window_name)

    if w == 0 or h == 0:
        raise ValueError("No region selected.")

    region = {"top": int(y), "left": int(x), "width": int(w), "height": int(h)}
    cropped = full_frame[y:y + h, x:x + w]
    return region, cropped
