"""
matcher.py

Compares a live-captured frame against a stored reference image to decide
whether the current screen matches a "split point".

Uses Structural Similarity (SSIM) rather than a pixel-exact diff, since
in-game footage always has small variance (compression, minor animation,
lighting flicker) even when the "meaningful" content is identical.
"""

import cv2
import numpy as np


def _ssim_score(gray_a: np.ndarray, gray_b: np.ndarray) -> float:
    """
    Structural similarity (SSIM) on grayscale images, 0–1.
    OpenCV/numpy implementation — avoids scikit-image/scipy for easier PyInstaller builds.
    """
    a = gray_a.astype(np.float64)
    b = gray_b.astype(np.float64)
    c1 = (0.01 * 255) ** 2
    c2 = (0.03 * 255) ** 2
    kernel = (11, 11)
    sigma = 1.5

    mu1 = cv2.GaussianBlur(a, kernel, sigma)
    mu2 = cv2.GaussianBlur(b, kernel, sigma)
    mu1_sq = mu1 * mu1
    mu2_sq = mu2 * mu2
    mu1_mu2 = mu1 * mu2

    sigma1_sq = cv2.GaussianBlur(a * a, kernel, sigma) - mu1_sq
    sigma2_sq = cv2.GaussianBlur(b * b, kernel, sigma) - mu2_sq
    sigma12 = cv2.GaussianBlur(a * b, kernel, sigma) - mu1_mu2

    ssim_map = ((2 * mu1_mu2 + c1) * (2 * sigma12 + c2)) / (
        (mu1_sq + mu2_sq + c1) * (sigma1_sq + sigma2_sq + c2)
    )
    return float(ssim_map.mean())


def compare_images(current_bgr: np.ndarray, reference_bgr: np.ndarray) -> float:
    """
    Returns an SSIM similarity score between 0.0 (completely different)
    and 1.0 (identical). Converts both images to grayscale and resizes
    the current frame to match the reference's dimensions if needed.
    """
    current_gray = cv2.cvtColor(current_bgr, cv2.COLOR_BGR2GRAY)
    reference_gray = cv2.cvtColor(reference_bgr, cv2.COLOR_BGR2GRAY)

    if current_gray.shape != reference_gray.shape:
        current_gray = cv2.resize(
            current_gray,
            (reference_gray.shape[1], reference_gray.shape[0]),
            interpolation=cv2.INTER_AREA,
        )

    score = _ssim_score(current_gray, reference_gray)
    return score


def is_match(current_bgr: np.ndarray, reference_bgr: np.ndarray, threshold: float = 0.85) -> tuple[bool, float]:
    """Convenience wrapper: returns (matched: bool, score: float)."""
    score = compare_images(current_bgr, reference_bgr)
    return score >= threshold, score
