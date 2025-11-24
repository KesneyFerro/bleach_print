/**
 * Utility functions for pixel-to-mm conversions and other unit transformations
 */

/**
 * Computes pixels per millimeter based on target physical size and desired internal resolution
 * @param targetMM - Target size in millimeters
 * @param desiredPixels - Desired number of pixels
 * @returns Pixels per millimeter ratio
 */
export function computePixelsPerMM(targetMM: number, desiredPixels: number): number {
  return desiredPixels / targetMM;
}

/**
 * Converts pixels to millimeters
 * @param pixels - Value in pixels
 * @param pixelsPerMM - Pixels per millimeter ratio
 * @returns Value in millimeters
 */
export function pxToMM(pixels: number, pixelsPerMM: number): number {
  return pixels / pixelsPerMM;
}

/**
 * Converts millimeters to pixels
 * @param mm - Value in millimeters
 * @param pixelsPerMM - Pixels per millimeter ratio
 * @returns Value in pixels
 */
export function mmToPx(mm: number, pixelsPerMM: number): number {
  return mm * pixelsPerMM;
}

/**
 * Calculates internal working resolution based on target physical dimensions
 * @param targetWidthMM - Target width in millimeters
 * @param targetHeightMM - Target height in millimeters
 * @param pixelsPerMM - Desired pixels per millimeter (default: 5-10)
 * @returns Object with width and height in pixels
 */
export function calculateWorkingResolution(
  targetWidthMM: number,
  targetHeightMM: number,
  pixelsPerMM: number = 8
): { widthPx: number; heightPx: number; pixelsPerMM: number } {
  return {
    widthPx: Math.round(targetWidthMM * pixelsPerMM),
    heightPx: Math.round(targetHeightMM * pixelsPerMM),
    pixelsPerMM
  };
}

/**
 * Calculates cell size in millimeters based on grid resolution
 * @param targetWidthMM - Target width in millimeters
 * @param gridResolution - Number of cells across the width
 * @returns Cell size in millimeters
 */
export function calculateCellSizeMM(targetWidthMM: number, gridResolution: number): number {
  return targetWidthMM / gridResolution;
}

/**
 * Calculates maximum hole size that respects material thickness constraints
 * @param cellSizeMM - Cell size in millimeters
 * @param minMaterialThicknessMM - Minimum material thickness in millimeters
 * @returns Maximum hole size in millimeters
 */
export function calculateMaxHoleSizeMM(
  cellSizeMM: number,
  minMaterialThicknessMM: number
): number {
  return Math.max(0, cellSizeMM - 2 * minMaterialThicknessMM);
}

/**
 * Clamps a value between min and max
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
