"""
auto_splitter.py

Runs during an actual speedrun attempt. Loads a splitter's config, then
walks through its splits IN ORDER, watching the screen for each split's
reference region/image. When a match is found it emits a single-line
JSON event on stdout and moves on to the next split.

Designed to be spawned as a child process from Electron's main.js:
    const { spawn } = require("child_process");
    const proc = spawn("python", ["auto_splitter.py", "--splitter-dir", dir]);
    proc.stdout.on("data", (chunk) => {
        chunk.toString().split("\n").filter(Boolean).forEach(line => {
            const event = JSON.parse(line);
            // event.event is one of: "ready" | "split" | "complete" | "error"
        });
    });

stdout is used purely for JSON event lines so Electron can parse it
line-by-line. Everything else (progress/debug info) goes to stderr.

Usage:
    python auto_splitter.py --splitter-dir "path/to/SplitterFolder" [--poll-interval 0.25] [--cooldown 3.0]
"""

import argparse
import glob
import json
import os
import sys
import time

import cv2

from capture_utils import grab_region
from matcher import is_match


def log(msg: str):
    """Debug/progress output — goes to stderr so it never pollutes the JSON event stream on stdout."""
    print(msg, file=sys.stderr, flush=True)


def emit(event: dict):
    """Emit a single JSON event line on stdout for the Electron parent process to consume."""
    print(json.dumps(event), flush=True)


def load_splitter_config(splitter_dir: str) -> dict:
    json_files = glob.glob(os.path.join(splitter_dir, "*.json"))
    if not json_files:
        raise FileNotFoundError(f"No splitter .json file found in {splitter_dir}")
    with open(json_files[0], "r", encoding="utf-8") as f:
        return json.load(f)


def load_split_reference(splitter_dir: str, split_number: int):
    split_folder = os.path.join(splitter_dir, f"Split {split_number}")
    reference_path = os.path.join(split_folder, "reference.png")
    region_path = os.path.join(split_folder, "region.json")

    if not os.path.exists(reference_path) or not os.path.exists(region_path):
        return None  # split has no reference configured yet — skip it

    reference_img = cv2.imread(reference_path)
    with open(region_path, "r", encoding="utf-8") as f:
        region_config = json.load(f)

    region = {
        "top": region_config["top"],
        "left": region_config["left"],
        "width": region_config["width"],
        "height": region_config["height"],
    }
    threshold = region_config.get("threshold", 0.85)
    return reference_img, region, threshold


def run(splitter_dir: str, poll_interval: float, cooldown: float):
    config = load_splitter_config(splitter_dir)
    total_splits = config.get("amount_of_splits")
    if not total_splits:
        raise ValueError("Splitter config missing 'amount_of_splits'.")

    emit({"event": "ready", "total_splits": total_splits})

    for split_number in range(1, total_splits + 1):
        loaded = load_split_reference(splitter_dir, split_number)
        if loaded is None:
            log(f"Split {split_number}: no reference configured, skipping.")
            emit({"event": "skip", "split_index": split_number, "reason": "no reference configured"})
            continue

        reference_img, region, threshold = loaded
        log(f"Watching for split {split_number} (threshold={threshold})...")

        matched = False
        while not matched:
            frame = grab_region(region)
            matched, score = is_match(frame, reference_img, threshold)

            if matched:
                log(f"Split {split_number} matched (score={score:.3f})")
                emit({"event": "split", "split_index": split_number, "score": round(score, 4)})
                time.sleep(cooldown)  # avoid immediately re-triggering on the same screen
            else:
                time.sleep(poll_interval)

    emit({"event": "complete"})


def main():
    parser = argparse.ArgumentParser(description="Watch the screen and auto-trigger splits.")
    parser.add_argument("--splitter-dir", required=True, help="Path to the splitter's folder.")
    parser.add_argument("--poll-interval", type=float, default=0.25, help="Seconds between screen checks.")
    parser.add_argument("--cooldown", type=float, default=3.0, help="Seconds to wait after a split fires.")
    args = parser.parse_args()

    try:
        run(args.splitter_dir, args.poll_interval, args.cooldown)
    except Exception as e:
        emit({"event": "error", "message": str(e)})
        sys.exit(1)


if __name__ == "__main__":
    main()