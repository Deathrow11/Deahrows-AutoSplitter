"""
create_reference.py

Interactive tool for capturing the reference screenshot + region for one
split of an autosplitter. Saves directly into the matching "Split N"
folder that the Electron app already creates, so the folder structure
stays a single source of truth:

    <SplitterFolder>/
        <SplitterName>.json
        Split 1/
            reference.png
            region.json
        Split 2/
            reference.png
            region.json
        ...

Usage:
    python create_reference.py --splitter-dir "path/to/SplitterFolder" --split 1 [--threshold 0.85]

Run this once per split, at the moment in-game where you'd normally
manually trigger the split.
"""

import argparse
import json
import os

import cv2

from capture_utils import select_roi_interactively


def main():
    parser = argparse.ArgumentParser(description="Capture a reference region for one split.")
    parser.add_argument("--splitter-dir", required=True, help="Path to the splitter's folder.")
    parser.add_argument("--split", required=True, type=int, help="Split number (1-based).")
    parser.add_argument("--threshold", type=float, default=0.85, help="SSIM match threshold (0-1). Default 0.85.")
    parser.add_argument("--monitor", type=int, default=1, help="Monitor index for multi-monitor setups.")
    args = parser.parse_args()

    split_folder = os.path.join(args.splitter_dir, f"Split {args.split}")
    if not os.path.isdir(split_folder):
        raise SystemExit(
            f"Split folder not found: {split_folder}\n"
            "Make sure --splitter-dir points at the splitter's root folder "
            "(the one containing 'Split 1', 'Split 2', etc.)."
        )

    print("Switch to your game now. A screenshot will be taken in 3 seconds...")
    cv2.waitKey(3000)

    region, cropped = select_roi_interactively(monitor_index=args.monitor)

    reference_path = os.path.join(split_folder, "reference.png")
    region_path = os.path.join(split_folder, "region.json")

    cv2.imwrite(reference_path, cropped)
    with open(region_path, "w", encoding="utf-8") as f:
        json.dump({**region, "threshold": args.threshold}, f, indent=4)

    print(f"Saved reference image to: {reference_path}")
    print(f"Saved region config to:   {region_path}")


if __name__ == "__main__":
    main()
