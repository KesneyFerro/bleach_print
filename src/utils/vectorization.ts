/**
 * Vectorization using marching squares algorithm
 * Converts binary raster mask to vector polygons
 */

import { Point, Polygon, VectorStencil, Hole } from '../types';
import { pxToMM } from './conversions';

/**
 * Traces contours from binary mask using marching squares
 * @param mask - Binary mask (0 = material, 255 = hole)
 * @param width - Mask width
 * @param height - Mask height
 * @param pixelsPerMM - Pixels per millimeter ratio
 * @param simplifyTolerance - Tolerance for polygon simplification
 * @returns Vector stencil with holes and outer frame
 */
export function vectorize(
  mask: Uint8ClampedArray,
  width: number,
  height: number,
  pixelsPerMM: number,
  simplifyTolerance: number = 0.5
): VectorStencil {
  // Find all hole contours
  const holeContours = findHoleContours(mask, width, height);

  // Convert to physical coordinates and simplify
  const holes: Hole[] = holeContours.map(contour => {
    const physicalPoints = contour.map(p => ({
      x: pxToMM(p.x, pixelsPerMM),
      y: pxToMM(p.y, pixelsPerMM)
    }));

    const simplified = simplifyPolygon(physicalPoints, simplifyTolerance);

    return { points: simplified };
  });

  // Create outer frame
  const outerFrame: Polygon = {
    points: [
      { x: 0, y: 0 },
      { x: pxToMM(width, pixelsPerMM), y: 0 },
      { x: pxToMM(width, pixelsPerMM), y: pxToMM(height, pixelsPerMM) },
      { x: 0, y: pxToMM(height, pixelsPerMM) },
      { x: 0, y: 0 }
    ]
  };

  return {
    holes,
    outerFrame,
    bridges: [] // Bridges are already incorporated into the mask
  };
}

/**
 * Finds all hole contours in the binary mask
 * @param mask - Binary mask
 * @param width - Mask width
 * @param height - Mask height
 * @returns Array of contours (each contour is an array of points)
 */
function findHoleContours(
  mask: Uint8ClampedArray,
  width: number,
  height: number
): Point[][] {
  const visited = new Uint8Array(mask.length);
  const contours: Point[][] = [];

  // Scan for hole pixels and trace their contours
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      const idx = y * width + x;

      // Look for transition from material to hole
      if (mask[idx] === 255 && !visited[idx]) {
        const contour = traceContour(mask, width, height, x, y, visited);
        if (contour.length >= 3) {
          contours.push(contour);
        }
      }
    }
  }

  return contours;
}

/**
 * Traces a single contour starting from a hole pixel
 * Uses a simple boundary following algorithm
 * @param mask - Binary mask
 * @param width - Mask width
 * @param height - Mask height
 * @param startX - Start X coordinate
 * @param startY - Start Y coordinate
 * @param visited - Visited array
 * @returns Contour points
 */
function traceContour(
  mask: Uint8ClampedArray,
  width: number,
  height: number,
  startX: number,
  startY: number,
  visited: Uint8Array
): Point[] {
  const contour: Point[] = [];
  const directions = [
    { dx: 1, dy: 0 },   // right
    { dx: 1, dy: 1 },   // down-right
    { dx: 0, dy: 1 },   // down
    { dx: -1, dy: 1 },  // down-left
    { dx: -1, dy: 0 },  // left
    { dx: -1, dy: -1 }, // up-left
    { dx: 0, dy: -1 },  // up
    { dx: 1, dy: -1 }   // up-right
  ];

  let x = startX;
  let y = startY;
  let dir = 0; // Start direction

  const maxSteps = width * height; // Prevent infinite loops
  let steps = 0;

  do {
    contour.push({ x: x + 0.5, y: y + 0.5 }); // Use cell center
    visited[y * width + x] = 1;

    // Look for next boundary pixel
    let found = false;
    for (let i = 0; i < 8; i++) {
      const checkDir = (dir + i) % 8;
      const nx = x + directions[checkDir].dx;
      const ny = y + directions[checkDir].dy;

      if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
        const idx = ny * width + nx;
        if (mask[idx] === 255) {
          x = nx;
          y = ny;
          dir = checkDir;
          found = true;
          break;
        }
      }
    }

    if (!found) break;
    steps++;

  } while ((x !== startX || y !== startY) && steps < maxSteps);

  return contour;
}

/**
 * Simplifies a polygon using Ramer-Douglas-Peucker algorithm
 * @param points - Polygon points
 * @param tolerance - Simplification tolerance
 * @returns Simplified polygon points
 */
function simplifyPolygon(points: Point[], tolerance: number): Point[] {
  if (points.length < 3) return points;

  return ramerDouglasPeucker(points, tolerance);
}

/**
 * Ramer-Douglas-Peucker algorithm implementation
 * @param points - Points to simplify
 * @param epsilon - Tolerance
 * @returns Simplified points
 */
function ramerDouglasPeucker(points: Point[], epsilon: number): Point[] {
  if (points.length < 3) return points;

  // Find the point with maximum distance from line segment
  let maxDist = 0;
  let maxIndex = 0;

  const start = points[0];
  const end = points[points.length - 1];

  for (let i = 1; i < points.length - 1; i++) {
    const dist = perpendicularDistance(points[i], start, end);
    if (dist > maxDist) {
      maxDist = dist;
      maxIndex = i;
    }
  }

  // If max distance is greater than epsilon, recursively simplify
  if (maxDist > epsilon) {
    const left = ramerDouglasPeucker(points.slice(0, maxIndex + 1), epsilon);
    const right = ramerDouglasPeucker(points.slice(maxIndex), epsilon);

    // Concatenate, removing duplicate middle point
    return [...left.slice(0, -1), ...right];
  } else {
    // All points between start and end can be removed
    return [start, end];
  }
}

/**
 * Calculates perpendicular distance from point to line segment
 * @param point - Point to measure
 * @param lineStart - Line start point
 * @param lineEnd - Line end point
 * @returns Perpendicular distance
 */
function perpendicularDistance(point: Point, lineStart: Point, lineEnd: Point): number {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;

  const numerator = Math.abs(
    dy * point.x - dx * point.y + lineEnd.x * lineStart.y - lineEnd.y * lineStart.x
  );

  const denominator = Math.sqrt(dx * dx + dy * dy);

  return denominator !== 0 ? numerator / denominator : 0;
}

/**
 * Calculates statistics about the vector stencil
 * @param stencil - Vector stencil
 * @returns Statistics object
 */
export function calculateStencilStats(stencil: VectorStencil): {
  holeCount: number;
  totalPoints: number;
  averagePointsPerHole: number;
} {
  const holeCount = stencil.holes.length;
  const totalPoints = stencil.holes.reduce((sum, hole) => {
    return sum + ('points' in hole ? hole.points.length : 0);
  }, 0);

  return {
    holeCount,
    totalPoints,
    averagePointsPerHole: holeCount > 0 ? totalPoints / holeCount : 0
  };
}
