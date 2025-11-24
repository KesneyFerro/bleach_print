/**
 * Connectivity analysis and bridge generation for ensuring single connected mesh
 */

/**
 * Finds connected components in the material (pixels where mask = 0)
 * @param mask - Binary mask (0 = material, 255 = hole)
 * @param width - Mask width
 * @param height - Mask height
 * @returns Array of connected components (each is a set of pixel indices)
 */
export function findConnectedComponents(
  mask: Uint8ClampedArray,
  width: number,
  height: number
): number[][] {
  const visited = new Uint8Array(mask.length);
  const components: number[][] = [];

  for (let i = 0; i < mask.length; i++) {
    // Only consider material pixels (0)
    if (mask[i] === 0 && !visited[i]) {
      const component = floodFill(mask, width, height, i, visited);
      if (component.length > 0) {
        components.push(component);
      }
    }
  }

  return components;
}

/**
 * Performs flood fill to find all connected material pixels
 * @param mask - Binary mask
 * @param width - Mask width
 * @param height - Mask height
 * @param startIdx - Starting pixel index
 * @param visited - Visited array
 * @returns Array of pixel indices in this component
 */
function floodFill(
  mask: Uint8ClampedArray,
  width: number,
  height: number,
  startIdx: number,
  visited: Uint8Array
): number[] {
  const component: number[] = [];
  const queue: number[] = [startIdx];
  visited[startIdx] = 1;

  while (queue.length > 0) {
    const idx = queue.shift()!;
    component.push(idx);

    const x = idx % width;
    const y = Math.floor(idx / width);

    // Check 4-connected neighbors
    const neighbors = [
      { dx: -1, dy: 0 }, // left
      { dx: 1, dy: 0 },  // right
      { dx: 0, dy: -1 }, // up
      { dx: 0, dy: 1 }   // down
    ];

    for (const { dx, dy } of neighbors) {
      const nx = x + dx;
      const ny = y + dy;

      if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
        const nIdx = ny * width + nx;
        if (mask[nIdx] === 0 && !visited[nIdx]) {
          visited[nIdx] = 1;
          queue.push(nIdx);
        }
      }
    }
  }

  return component;
}

/**
 * Ensures connectivity by adding bridges between components
 * @param mask - Binary mask (modified in place)
 * @param width - Mask width
 * @param height - Mask height
 * @param minMaterialThicknessPx - Minimum bridge width in pixels
 * @param maxIterations - Maximum number of bridge iterations
 * @returns Number of bridges added
 */
export function ensureConnectivity(
  mask: Uint8ClampedArray,
  width: number,
  height: number,
  minMaterialThicknessPx: number,
  maxIterations: number = 10
): { bridgesAdded: number; warnings: string[] } {
  let bridgesAdded = 0;
  const warnings: string[] = [];
  let iteration = 0;

  while (iteration < maxIterations) {
    const components = findConnectedComponents(mask, width, height);

    if (components.length <= 1) {
      // Success - single connected component
      break;
    }

    if (iteration === 0) {
      warnings.push(`Found ${components.length} disconnected material regions. Adding bridges...`);
    }

    // Find the two largest components
    components.sort((a, b) => b.length - a.length);
    const comp1 = components[0];
    const comp2 = components[1];

    // Find shortest path between these components
    const bridge = findShortestBridge(mask, width, height, comp1, comp2);

    if (bridge) {
      // Add bridge by setting pixels to material (0)
      addBridge(mask, width, height, bridge, minMaterialThicknessPx);
      bridgesAdded++;
    } else {
      warnings.push('Could not find bridge path between components');
      break;
    }

    iteration++;
  }

  if (iteration >= maxIterations) {
    warnings.push('Maximum bridge iterations reached. Stencil may be fragile.');
  }

  return { bridgesAdded, warnings };
}

/**
 * Finds the shortest bridge path between two components
 * @param mask - Binary mask
 * @param width - Mask width
 * @param height - Mask height
 * @param comp1 - First component pixel indices
 * @param comp2 - Second component pixel indices
 * @returns Array of pixel indices forming the bridge path
 */
function findShortestBridge(
  _mask: Uint8ClampedArray,
  width: number,
  _height: number,
  comp1: number[],
  comp2: number[]
): number[] | null {
  let minDist = Infinity;
  let bestPair: { idx1: number; idx2: number } | null = null;

  // Sample points from each component to find closest pair
  const sampleSize = Math.min(100, comp1.length);
  const step1 = Math.max(1, Math.floor(comp1.length / sampleSize));
  const step2 = Math.max(1, Math.floor(comp2.length / sampleSize));

  for (let i = 0; i < comp1.length; i += step1) {
    const idx1 = comp1[i];
    const x1 = idx1 % width;
    const y1 = Math.floor(idx1 / width);

    for (let j = 0; j < comp2.length; j += step2) {
      const idx2 = comp2[j];
      const x2 = idx2 % width;
      const y2 = Math.floor(idx2 / width);

      const dist = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
      if (dist < minDist) {
        minDist = dist;
        bestPair = { idx1, idx2 };
      }
    }
  }

  if (!bestPair) return null;

  // Create straight line path between the two points
  const x1 = bestPair.idx1 % width;
  const y1 = Math.floor(bestPair.idx1 / width);
  const x2 = bestPair.idx2 % width;
  const y2 = Math.floor(bestPair.idx2 / width);

  return bresenhamLine(x1, y1, x2, y2, width);
}

/**
 * Bresenham's line algorithm to generate pixel path
 * @param x0 - Start X
 * @param y0 - Start Y
 * @param x1 - End X
 * @param y1 - End Y
 * @param width - Image width
 * @returns Array of pixel indices along the line
 */
function bresenhamLine(x0: number, y0: number, x1: number, y1: number, width: number): number[] {
  const points: number[] = [];
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  let x = x0;
  let y = y0;

  while (true) {
    points.push(y * width + x);

    if (x === x1 && y === y1) break;

    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
  }

  return points;
}

/**
 * Adds a bridge to the mask by setting pixels to material
 * @param mask - Binary mask (modified in place)
 * @param width - Mask width
 * @param height - Mask height
 * @param bridgePath - Array of pixel indices forming the bridge centerline
 * @param thicknessPx - Bridge thickness in pixels
 */
function addBridge(
  mask: Uint8ClampedArray,
  width: number,
  height: number,
  bridgePath: number[],
  thicknessPx: number
): void {
  const halfThickness = Math.ceil(thicknessPx / 2);

  for (const idx of bridgePath) {
    const cx = idx % width;
    const cy = Math.floor(idx / width);

    // Thicken the bridge by filling pixels around the centerline
    for (let dy = -halfThickness; dy <= halfThickness; dy++) {
      for (let dx = -halfThickness; dx <= halfThickness; dx++) {
        const x = cx + dx;
        const y = cy + dy;

        if (x >= 0 && x < width && y >= 0 && y < height) {
          const pixelIdx = y * width + x;
          // Set to material (0)
          mask[pixelIdx] = 0;
        }
      }
    }
  }
}

/**
 * Analyzes connectivity and returns statistics
 * @param mask - Binary mask
 * @param width - Mask width
 * @param height - Mask height
 * @returns Connectivity statistics
 */
export function analyzeConnectivity(
  mask: Uint8ClampedArray,
  width: number,
  height: number
): {
  componentCount: number;
  largestComponentSize: number;
  isFullyConnected: boolean;
} {
  const components = findConnectedComponents(mask, width, height);

  return {
    componentCount: components.length,
    largestComponentSize: components.length > 0 ? Math.max(...components.map(c => c.length)) : 0,
    isFullyConnected: components.length <= 1
  };
}
