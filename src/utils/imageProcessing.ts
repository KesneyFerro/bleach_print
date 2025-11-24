/**
 * Core image processing utilities for bleach stencil generation
 */

import { CropRegion } from '../types';

/**
 * Loads an image file and returns image data
 * @param file - Image file blob
 * @returns Promise with image element and dimensions
 */
export function loadImageFromFile(file: Blob): Promise<{
  img: HTMLImageElement;
  width: number;
  height: number;
}> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({
        img,
        width: img.width,
        height: img.height
      });
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };

    img.src = url;
  });
}

/**
 * Extracts RGBA pixel data from an image
 * @param img - HTML Image element
 * @returns RGBA pixel data as Uint8ClampedArray
 */
export function getImageData(img: HTMLImageElement): {
  data: Uint8ClampedArray;
  width: number;
  height: number;
} {
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to get canvas context');
  }

  ctx.drawImage(img, 0, 0);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

  return {
    data: imageData.data,
    width: canvas.width,
    height: canvas.height
  };
}

/**
 * Crops and resamples image data
 * @param img - HTML Image element
 * @param cropRegion - Region to crop
 * @param targetWidth - Target width in pixels
 * @param targetHeight - Target height in pixels
 * @returns Cropped and resampled image data
 */
export function cropAndResample(
  img: HTMLImageElement,
  cropRegion: CropRegion,
  targetWidth: number,
  targetHeight: number
): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to get canvas context');
  }

  // Draw cropped and resampled image
  ctx.drawImage(
    img,
    cropRegion.x,
    cropRegion.y,
    cropRegion.width,
    cropRegion.height,
    0,
    0,
    targetWidth,
    targetHeight
  );

  const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight);
  return imageData.data;
}

/**
 * Converts RGBA image data to grayscale
 * Uses standard luminance formula: 0.299*R + 0.587*G + 0.114*B
 * Handles transparency by compositing over white background
 * @param rgbaData - RGBA pixel data
 * @returns Grayscale buffer (single channel)
 */
export function rgbaToGrayscale(rgbaData: Uint8ClampedArray): Uint8ClampedArray {
  const pixelCount = rgbaData.length / 4;
  const grayscale = new Uint8ClampedArray(pixelCount);

  for (let i = 0; i < pixelCount; i++) {
    let r = rgbaData[i * 4];
    let g = rgbaData[i * 4 + 1];
    let b = rgbaData[i * 4 + 2];
    const a = rgbaData[i * 4 + 3]; // Alpha channel

    // Handle transparency: composite over white background
    // This ensures PNG transparency is treated as white, not black
    if (a < 255) {
      const alpha = a / 255;
      r = Math.round(r * alpha + 255 * (1 - alpha));
      g = Math.round(g * alpha + 255 * (1 - alpha));
      b = Math.round(b * alpha + 255 * (1 - alpha));
    }

    // Standard grayscale conversion formula
    grayscale[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  }

  return grayscale;
}

/**
 * Normalizes grayscale values to [0, 1] range
 * @param grayscale - Grayscale buffer (0-255)
 * @returns Normalized brightness values (0-1)
 */
export function normalizeToFloat(grayscale: Uint8ClampedArray): Float32Array {
  const normalized = new Float32Array(grayscale.length);
  for (let i = 0; i < grayscale.length; i++) {
    normalized[i] = grayscale[i] / 255;
  }
  return normalized;
}

/**
 * Applies gamma correction to normalized brightness values
 * @param brightness - Normalized brightness (0-1)
 * @param gamma - Gamma value (1.0 = linear, 2.2 = standard)
 * @returns Gamma-corrected brightness
 */
export function applyGamma(brightness: Float32Array, gamma: number): Float32Array {
  const corrected = new Float32Array(brightness.length);
  for (let i = 0; i < brightness.length; i++) {
    corrected[i] = Math.pow(brightness[i], gamma);
  }
  return corrected;
}

/**
 * Applies simple box blur to grayscale image
 * @param grayscale - Grayscale buffer
 * @param width - Image width
 * @param height - Image height
 * @param radius - Blur radius in pixels
 * @returns Blurred grayscale buffer
 */
export function boxBlur(
  grayscale: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number
): Uint8ClampedArray {
  const result = new Uint8ClampedArray(grayscale.length);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let count = 0;

      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = x + dx;
          const ny = y + dy;

          if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
            sum += grayscale[ny * width + nx];
            count++;
          }
        }
      }

      result[y * width + x] = Math.round(sum / count);
    }
  }

  return result;
}

/**
 * Creates a binary mask initialized to all material (0)
 * @param width - Width in pixels
 * @param height - Height in pixels
 * @returns Binary mask buffer
 */
export function createBinaryMask(width: number, height: number): Uint8ClampedArray {
  return new Uint8ClampedArray(width * height);
}

/**
 * Draws a filled circle into a binary mask
 * @param mask - Binary mask buffer
 * @param width - Mask width
 * @param centerX - Circle center X (pixels)
 * @param centerY - Circle center Y (pixels)
 * @param radius - Circle radius (pixels)
 * @param value - Value to set (255 for hole)
 */
export function drawCircle(
  mask: Uint8ClampedArray,
  width: number,
  centerX: number,
  centerY: number,
  radius: number,
  value: number
): void {
  const radiusSq = radius * radius;
  const minX = Math.floor(centerX - radius);
  const maxX = Math.ceil(centerX + radius);
  const minY = Math.floor(centerY - radius);
  const maxY = Math.ceil(centerY + radius);

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const dx = x - centerX;
      const dy = y - centerY;
      const distSq = dx * dx + dy * dy;

      if (distSq <= radiusSq) {
        const idx = y * width + x;
        if (idx >= 0 && idx < mask.length) {
          mask[idx] = value;
        }
      }
    }
  }
}

/**
 * Draws a filled square into a binary mask
 * @param mask - Binary mask buffer
 * @param width - Mask width
 * @param centerX - Square center X (pixels)
 * @param centerY - Square center Y (pixels)
 * @param size - Square side length (pixels)
 * @param value - Value to set (255 for hole)
 */
export function drawSquare(
  mask: Uint8ClampedArray,
  width: number,
  centerX: number,
  centerY: number,
  size: number,
  value: number
): void {
  const halfSize = size / 2;
  const minX = Math.floor(centerX - halfSize);
  const maxX = Math.ceil(centerX + halfSize);
  const minY = Math.floor(centerY - halfSize);
  const maxY = Math.ceil(centerY + halfSize);

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const idx = y * width + x;
      if (idx >= 0 && idx < mask.length) {
        mask[idx] = value;
      }
    }
  }
}

/**
 * Applies rotation to RGBA image data
 * @param rgbaData - RGBA pixel data
 * @param width - Image width
 * @param height - Image height
 * @param rotation - Rotation in degrees (0, 90, 180, 270)
 * @returns Rotated RGBA data and new dimensions
 */
export function rotateImageData(
  rgbaData: Uint8ClampedArray,
  width: number,
  height: number,
  rotation: number
): { data: Uint8ClampedArray; width: number; height: number } {
  // Normalize rotation to 0, 90, 180, 270
  const normalizedRotation = ((Math.round(rotation / 90) * 90) % 360 + 360) % 360;

  if (normalizedRotation === 0) {
    return { data: rgbaData, width, height };
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to get canvas context');
  }

  // Create temp canvas with original data
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = width;
  tempCanvas.height = height;
  const tempCtx = tempCanvas.getContext('2d');
  if (!tempCtx) {
    throw new Error('Failed to get temp canvas context');
  }

  const imageData = tempCtx.createImageData(width, height);
  imageData.data.set(rgbaData);
  tempCtx.putImageData(imageData, 0, 0);

  // Set output canvas dimensions based on rotation
  if (normalizedRotation === 90 || normalizedRotation === 270) {
    canvas.width = height;
    canvas.height = width;
  } else {
    canvas.width = width;
    canvas.height = height;
  }

  // Apply rotation
  ctx.save();
  if (normalizedRotation === 90) {
    ctx.translate(height, 0);
    ctx.rotate(Math.PI / 2);
  } else if (normalizedRotation === 180) {
    ctx.translate(width, height);
    ctx.rotate(Math.PI);
  } else if (normalizedRotation === 270) {
    ctx.translate(0, width);
    ctx.rotate(-Math.PI / 2);
  }

  ctx.drawImage(tempCanvas, 0, 0);
  ctx.restore();

  const rotatedData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return {
    data: rotatedData.data,
    width: canvas.width,
    height: canvas.height
  };
}

/**
 * Applies flip transformations to RGBA image data
 * @param rgbaData - RGBA pixel data
 * @param width - Image width
 * @param height - Image height
 * @param flipX - Flip horizontally
 * @param flipY - Flip vertically
 * @returns Flipped RGBA data
 */
export function flipImageData(
  rgbaData: Uint8ClampedArray,
  width: number,
  height: number,
  flipX: boolean,
  flipY: boolean
): Uint8ClampedArray {
  if (!flipX && !flipY) {
    return rgbaData;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to get canvas context');
  }

  const imageData = ctx.createImageData(width, height);
  imageData.data.set(rgbaData);
  ctx.putImageData(imageData, 0, 0);

  // Create new canvas for flipped result
  const resultCanvas = document.createElement('canvas');
  resultCanvas.width = width;
  resultCanvas.height = height;
  const resultCtx = resultCanvas.getContext('2d');
  if (!resultCtx) {
    throw new Error('Failed to get result canvas context');
  }

  resultCtx.save();
  resultCtx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
  resultCtx.drawImage(
    canvas,
    flipX ? -width : 0,
    flipY ? -height : 0
  );
  resultCtx.restore();

  const flippedData = resultCtx.getImageData(0, 0, width, height);
  return flippedData.data;
}

