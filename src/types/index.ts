/**
 * Data model types for the Bleach Stencil DXF Generator
 */

export interface ImageTransform {
  x: number; // Position within workspace (mm)
  y: number; // Position within workspace (mm)
  width: number; // Image width (mm)
  height: number; // Image height (mm)
  rotation: number; // Rotation in degrees
  flipX: boolean; // Horizontal flip
  flipY: boolean; // Vertical flip
}

export interface ImageState {
  originalImageBlob: Blob | null;
  originalWidthPx: number;
  originalHeightPx: number;
  cropRegion: CropRegion;
  aspectRatio: number; // width / height
  transform: ImageTransform; // Image position and transformation within workspace
}

export interface CropRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PhysicalSettings {
  targetWidthMM: number;
  targetHeightMM: number;
  minHoleSizeMM: number; // Minimum diameter/side length for any cut opening
  minMaterialThicknessMM: number; // Minimum uncut material thickness between holes
}

export interface MaterialProfile {
  id: string;
  name: string; // e.g. "Mylar 0.2mm", "Cardboard 2mm"
  thicknessMM: number;
  machineType: string; // User-entered free text
  recommendedPowerPercent: number;
  recommendedSpeedMMs: number;
  passes: number; // Number of passes to cut
}

export type HalftoneMode = 'gridCircles' | 'luminosityGrid';

export interface HalftoneSettings {
  mode: HalftoneMode;
  gridResolution: number; // Number of cells (n×n) across the width
  gammaCorrection: number; // Gamma for brightness mapping (1.0 = linear, 2.2 = gamma corrected)
  invert: boolean; // If true, bright areas = more material

  // New luminosity-based settings
  enableGrouping: boolean; // Enable grouping of similar luminosities
  groupingThreshold: number; // Luminosity difference threshold for grouping (0-1)
  cellGapPercent: number; // Gap between circle and cell edge (0-100, default 5)
}

export interface RasterProcessingState {
  grayscaleBuffer: Uint8ClampedArray | null;
  normalizedBrightness: Float32Array | null;
  binaryMask: Uint8ClampedArray | null; // 0 = material, 255 = hole
}

export interface Point {
  x: number;
  y: number;
}

export interface Polygon {
  points: Point[];
}

export interface Circle {
  center: Point;
  radius: number;
}

export type Hole = Polygon | Circle;

export interface VectorStencil {
  holes: Hole[];
  outerFrame: Polygon;
  bridges: Polygon[];
}

export interface AppState {
  currentScreen: 'upload' | 'crop' | 'halftone' | 'preview';
  imageState: ImageState;
  physicalSettings: PhysicalSettings;
  halftoneSettings: HalftoneSettings;
  rasterState: RasterProcessingState;
  vectorStencil: VectorStencil | null;
}

// Processing pipeline messages for Web Worker
export type WorkerMessageType =
  | 'grayscale'
  | 'halftone'
  | 'connectivity'
  | 'vectorize'
  | 'progress';

export interface WorkerMessage {
  type: WorkerMessageType;
  data: any;
}

export interface WorkerResult {
  type: WorkerMessageType;
  success: boolean;
  data?: any;
  error?: string;
  progress?: number;
}
