/**
 * Web Worker for heavy image processing operations
 * Keeps the main thread responsive during computation
 */

import { rgbaToGrayscale, normalizeToFloat, applyGamma } from '../utils/imageProcessing';
import { generateHalftone } from '../utils/halftone';
import { ensureConnectivity, analyzeConnectivity } from '../utils/connectivity';
import { vectorize } from '../utils/vectorization';
import type { WorkerMessage, WorkerResult, HalftoneSettings, PhysicalSettings } from '../types';

// Handle messages from main thread
self.onmessage = (event: MessageEvent<WorkerMessage>) => {
  const { type, data } = event.data;

  try {
    switch (type) {
      case 'grayscale':
        handleGrayscale(data);
        break;

      case 'halftone':
        handleHalftone(data);
        break;

      case 'connectivity':
        handleConnectivity(data);
        break;

      case 'vectorize':
        handleVectorize(data);
        break;

      default:
        postError('Unknown message type');
    }
  } catch (error) {
    postError(error instanceof Error ? error.message : 'Unknown error');
  }
};

/**
 * Processes RGBA to grayscale conversion
 */
function handleGrayscale(data: {
  rgbaData: Uint8ClampedArray;
  width: number;
  height: number;
  gamma: number;
}) {
  postProgress('grayscale', 0);

  const grayscale = rgbaToGrayscale(data.rgbaData);
  postProgress('grayscale', 50);

  const normalized = normalizeToFloat(grayscale);
  postProgress('grayscale', 75);

  const gammaCorrected = applyGamma(normalized, data.gamma);
  postProgress('grayscale', 100);

  const result: WorkerResult = {
    type: 'grayscale',
    success: true,
    data: {
      grayscale,
      normalized: gammaCorrected
    }
  };

  self.postMessage(result);
}

/**
 * Generates halftone pattern
 */
function handleHalftone(data: {
  brightness: Float32Array;
  width: number;
  height: number;
  halftoneSettings: HalftoneSettings;
  physicalSettings: PhysicalSettings;
  pixelsPerMM: number;
}) {
  postProgress('halftone', 0);

  const binaryMask = generateHalftone(
    data.brightness,
    data.width,
    data.height,
    data.halftoneSettings,
    data.physicalSettings,
    data.pixelsPerMM
  );

  postProgress('halftone', 100);

  const result: WorkerResult = {
    type: 'halftone',
    success: true,
    data: { binaryMask }
  };

  self.postMessage(result);
}

/**
 * Ensures connectivity by adding bridges
 */
function handleConnectivity(data: {
  binaryMask: Uint8ClampedArray;
  width: number;
  height: number;
  minMaterialThicknessPx: number;
}) {
  postProgress('connectivity', 0);

  // Check initial connectivity
  const initialAnalysis = analyzeConnectivity(
    data.binaryMask,
    data.width,
    data.height
  );

  postProgress('connectivity', 30);

  // Add bridges if needed
  const { bridgesAdded, warnings } = ensureConnectivity(
    data.binaryMask,
    data.width,
    data.height,
    data.minMaterialThicknessPx
  );

  postProgress('connectivity', 80);

  // Verify final connectivity
  const finalAnalysis = analyzeConnectivity(
    data.binaryMask,
    data.width,
    data.height
  );

  postProgress('connectivity', 100);

  const result: WorkerResult = {
    type: 'connectivity',
    success: true,
    data: {
      binaryMask: data.binaryMask,
      bridgesAdded,
      warnings,
      initialComponentCount: initialAnalysis.componentCount,
      finalComponentCount: finalAnalysis.componentCount,
      isFullyConnected: finalAnalysis.isFullyConnected
    }
  };

  self.postMessage(result);
}

/**
 * Vectorizes the binary mask
 */
function handleVectorize(data: {
  binaryMask: Uint8ClampedArray;
  width: number;
  height: number;
  pixelsPerMM: number;
  simplifyTolerance: number;
}) {
  postProgress('vectorize', 0);

  const vectorStencil = vectorize(
    data.binaryMask,
    data.width,
    data.height,
    data.pixelsPerMM,
    data.simplifyTolerance
  );

  postProgress('vectorize', 100);

  const result: WorkerResult = {
    type: 'vectorize',
    success: true,
    data: { vectorStencil }
  };

  self.postMessage(result);
}

/**
 * Posts a progress update
 */
function postProgress(type: string, progress: number) {
  const result: WorkerResult = {
    type: 'progress',
    success: true,
    progress,
    data: { step: type }
  };

  self.postMessage(result);
}

/**
 * Posts an error message
 */
function postError(error: string) {
  const result: WorkerResult = {
    type: 'progress',
    success: false,
    error
  };

  self.postMessage(result);
}
