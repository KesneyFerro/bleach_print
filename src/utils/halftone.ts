/**
 * Luminosity-based grid halftone pattern generation
 * Creates a grid of circles where size is determined by local luminosity
 */

import { HalftoneSettings, PhysicalSettings } from '../types';
import { calculateCellSizeMM, mmToPx } from './conversions';
import { drawCircle, createBinaryMask } from './imageProcessing';

interface GridCell {
  x: number;          // Cell column index
  y: number;          // Cell row index
  centerX: number;    // Center X in pixels
  centerY: number;    // Center Y in pixels
  luminosity: number; // Average luminosity (0-1, 0=black, 1=white)
  visited: boolean;   // For grouping algorithm
}

interface CellGroup {
  cells: GridCell[];
  avgLuminosity: number;
  centerX: number;
  centerY: number;
  radius: number;
}

/**
 * Main halftone generation function
 */
export function generateHalftone(
  brightness: Float32Array,
  width: number,
  height: number,
  halftoneSettings: HalftoneSettings,
  physicalSettings: PhysicalSettings,
  pixelsPerMM: number
): Uint8ClampedArray {
  const { mode, gridResolution, invert, enableGrouping, groupingThreshold, cellGapPercent } = halftoneSettings;
  const { targetWidthMM, minMaterialThicknessMM, minHoleSizeMM } = physicalSettings;

  // Calculate cell size based on grid resolution
  const cellSizeMM = targetWidthMM / gridResolution;
  const cellSizePx = mmToPx(cellSizeMM, pixelsPerMM);
  const minHoleSizePx = mmToPx(minHoleSizeMM, pixelsPerMM);

  // Calculate gap and effective circle diameter
  const gapFraction = cellGapPercent / 100;
  const maxCircleDiameter = cellSizePx * (1 - gapFraction);
  const maxCircleRadius = maxCircleDiameter / 2;

  // Create binary mask
  const mask = createBinaryMask(width, height);

  if (mode === 'gridCircles') {
    // Legacy mode - simple grid
    return generateLegacyGrid(
      brightness,
      width,
      height,
      cellSizePx,
      maxCircleRadius,
      minHoleSizePx,
      invert,
      mask,
      physicalSettings,
      pixelsPerMM
    );
  }

  // New luminosity-based grid mode
  const grid = createLuminosityGrid(brightness, width, height, cellSizePx, invert);

  if (!enableGrouping) {
    // Simple mode: one circle per cell
    renderSimpleGrid(mask, width, grid, maxCircleRadius, minHoleSizePx);
  } else {
    // Grouping mode: merge similar luminosity cells
    renderGroupedGrid(mask, width, grid, maxCircleRadius, minHoleSizePx, groupingThreshold, cellSizePx);
  }

  // Enforce border margin
  const borderMarginPx = mmToPx(minMaterialThicknessMM, pixelsPerMM);
  clearBorder(mask, width, height, borderMarginPx);

  return mask;
}

/**
 * Creates a grid of cells with luminosity values
 */
function createLuminosityGrid(
  brightness: Float32Array,
  width: number,
  height: number,
  cellSize: number,
  invert: boolean
): GridCell[][] {
  const cellsX = Math.ceil(width / cellSize);
  const cellsY = Math.ceil(height / cellSize);
  const grid: GridCell[][] = [];

  for (let cellY = 0; cellY < cellsY; cellY++) {
    const row: GridCell[] = [];

    for (let cellX = 0; cellX < cellsX; cellX++) {
      const centerX = (cellX + 0.5) * cellSize;
      const centerY = (cellY + 0.5) * cellSize;

      // Sample luminosity in this cell (average over the cell area)
      let luminositySum = 0;
      let sampleCount = 0;

      const startX = Math.floor(cellX * cellSize);
      const endX = Math.floor((cellX + 1) * cellSize);
      const startY = Math.floor(cellY * cellSize);
      const endY = Math.floor((cellY + 1) * cellSize);

      for (let py = startY; py < endY && py < height; py++) {
        for (let px = startX; px < endX && px < width; px++) {
          const idx = py * width + px;
          if (idx >= 0 && idx < brightness.length) {
            luminositySum += brightness[idx];
            sampleCount++;
          }
        }
      }

      const avgLuminosity = sampleCount > 0 ? luminositySum / sampleCount : 0;
      const luminosity = invert ? (1 - avgLuminosity) : avgLuminosity;

      row.push({
        x: cellX,
        y: cellY,
        centerX,
        centerY,
        luminosity,
        visited: false
      });
    }

    grid.push(row);
  }

  return grid;
}

/**
 * Renders simple grid without grouping
 * Each cell gets a circle sized by its luminosity
 */
function renderSimpleGrid(
  mask: Uint8ClampedArray,
  width: number,
  grid: GridCell[][],
  maxRadius: number,
  minRadius: number
): void {
  for (const row of grid) {
    for (const cell of row) {
      // Darker areas (lower luminosity) get larger circles
      // Lighter areas (higher luminosity) get smaller circles or none
      const darkness = 1 - cell.luminosity;
      const radius = darkness * maxRadius;

      // Only draw if radius is above minimum
      if (radius >= minRadius) {
        drawCircle(mask, width, cell.centerX, cell.centerY, radius, 255);
      }
    }
  }
}

/**
 * Renders grid with grouping enabled
 * Merges adjacent cells with similar luminosity into larger circles
 */
function renderGroupedGrid(
  mask: Uint8ClampedArray,
  width: number,
  grid: GridCell[][],
  maxRadius: number,
  minRadius: number,
  threshold: number,
  cellSize: number
): void {
  const rows = grid.length;
  if (rows === 0) return;
  const cols = grid[0].length;

  // Reset visited flags
  for (const row of grid) {
    for (const cell of row) {
      cell.visited = false;
    }
  }

  // Find groups of similar luminosity cells (positive space - dark areas)
  const positiveGroups: CellGroup[] = [];

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const cell = grid[y][x];

      // Only process dark cells (low luminosity = high darkness)
      const darkness = 1 - cell.luminosity;
      if (!cell.visited && darkness > 0.3) { // Threshold for considering as "dark"
        const group = floodFillGroup(grid, x, y, threshold);
        if (group.cells.length > 0) {
          positiveGroups.push(group);
        }
      }
    }
  }

  // Reset visited flags for negative space search
  for (const row of grid) {
    for (const cell of row) {
      cell.visited = false;
    }
  }

  // Find groups of light areas (negative space)
  const negativeGroups: CellGroup[] = [];

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const cell = grid[y][x];

      // Only process light cells (high luminosity = low darkness)
      const darkness = 1 - cell.luminosity;
      if (!cell.visited && darkness <= 0.3) {
        const group = floodFillGroup(grid, x, y, threshold);
        if (group.cells.length > 0) {
          negativeGroups.push(group);
        }
      }
    }
  }

  // Draw positive groups (dark areas)
  for (const group of positiveGroups) {
    const darkness = 1 - group.avgLuminosity;
    const baseRadius = darkness * maxRadius;

    // Scale radius by number of cells in group (but not linearly)
    // Use square root to avoid huge circles
    const scaleFactor = Math.sqrt(group.cells.length);
    const radius = Math.min(baseRadius * scaleFactor, maxRadius * 3);

    if (radius >= minRadius) {
      drawCircle(mask, width, group.centerX, group.centerY, radius, 255);
    }
  }

  // Handle negative space groups - these create "anti-circles" (light areas)
  // For simplicity in this first version, we'll draw smaller circles in light areas
  for (const group of negativeGroups) {
    // Very light areas might get small marks
    if (group.cells.length >= 4) { // Only group larger light areas
      const lightness = group.avgLuminosity;
      const radius = Math.min(lightness * maxRadius * 0.5, maxRadius);

      if (radius >= minRadius) {
        // Draw a smaller circle for light areas
        drawCircle(mask, width, group.centerX, group.centerY, radius * 0.3, 255);
      }
    }
  }

  // Cutout effect: Where positive and negative groups overlap, we could create special effects
  // For now, the overlapping drawing naturally creates the intersection effect
}

/**
 * Flood fill algorithm to group adjacent cells with similar luminosity
 */
function floodFillGroup(
  grid: GridCell[][],
  startX: number,
  startY: number,
  threshold: number
): CellGroup {
  const rows = grid.length;
  const cols = grid[0].length;
  const cells: GridCell[] = [];
  const queue: [number, number][] = [[startX, startY]];

  const startCell = grid[startY][startX];
  if (startCell.visited) {
    return { cells: [], avgLuminosity: 0, centerX: 0, centerY: 0, radius: 0 };
  }

  const targetLuminosity = startCell.luminosity;
  startCell.visited = true;

  while (queue.length > 0) {
    const [x, y] = queue.shift()!;
    const cell = grid[y][x];
    cells.push(cell);

    // Check 4-connected neighbors (up, down, left, right)
    const neighbors = [
      [x - 1, y], [x + 1, y],
      [x, y - 1], [x, y + 1]
    ];

    for (const [nx, ny] of neighbors) {
      if (nx >= 0 && nx < cols && ny >= 0 && ny < rows) {
        const neighbor = grid[ny][nx];

        if (!neighbor.visited &&
            Math.abs(neighbor.luminosity - targetLuminosity) <= threshold) {
          neighbor.visited = true;
          queue.push([nx, ny]);
        }
      }
    }
  }

  // Only consider as a group if we have at least 2 adjacent cells
  if (cells.length < 2) {
    return { cells: [], avgLuminosity: 0, centerX: 0, centerY: 0, radius: 0 };
  }

  // Calculate group center and average luminosity
  let sumX = 0, sumY = 0, sumLuminosity = 0;

  for (const cell of cells) {
    sumX += cell.centerX;
    sumY += cell.centerY;
    sumLuminosity += cell.luminosity;
  }

  const count = cells.length;
  const centerX = sumX / count;
  const centerY = sumY / count;
  const avgLuminosity = sumLuminosity / count;

  return {
    cells,
    avgLuminosity,
    centerX,
    centerY,
    radius: 0 // Will be calculated when rendering
  };
}

/**
 * Legacy grid mode for backwards compatibility
 */
function generateLegacyGrid(
  brightness: Float32Array,
  width: number,
  height: number,
  cellSize: number,
  maxRadius: number,
  minRadius: number,
  invert: boolean,
  mask: Uint8ClampedArray,
  physicalSettings: PhysicalSettings,
  pixelsPerMM: number
): Uint8ClampedArray {
  const cellsX = Math.ceil(width / cellSize);
  const cellsY = Math.ceil(height / cellSize);

  for (let cellY = 0; cellY < cellsY; cellY++) {
    for (let cellX = 0; cellX < cellsX; cellX++) {
      const centerX = (cellX + 0.5) * cellSize;
      const centerY = (cellY + 0.5) * cellSize;

      const sampleX = Math.floor(centerX);
      const sampleY = Math.floor(centerY);
      const idx = sampleY * width + sampleX;

      if (idx < 0 || idx >= brightness.length) continue;

      let cellBrightness = brightness[idx];
      if (invert) cellBrightness = 1 - cellBrightness;

      const holeFraction = 1 - cellBrightness;
      const radius = holeFraction * maxRadius;

      if (radius >= minRadius) {
        drawCircle(mask, width, centerX, centerY, radius, 255);
      }
    }
  }

  const borderMarginPx = mmToPx(physicalSettings.minMaterialThicknessMM, pixelsPerMM);
  clearBorder(mask, width, height, borderMarginPx);

  return mask;
}

/**
 * Clears holes near the border to maintain minimum material thickness
 */
function clearBorder(
  mask: Uint8ClampedArray,
  width: number,
  height: number,
  marginPx: number
): void {
  const margin = Math.ceil(marginPx);

  for (let y = 0; y < margin; y++) {
    for (let x = 0; x < width; x++) {
      mask[y * width + x] = 0;
      mask[(height - 1 - y) * width + x] = 0;
    }
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < margin; x++) {
      mask[y * width + x] = 0;
      mask[y * width + (width - 1 - x)] = 0;
    }
  }
}
