import { useState, useCallback, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { loadImageFromFile, cropAndResample, rgbaToGrayscale, normalizeToFloat, applyGamma, rotateImageData, flipImageData } from '../utils/imageProcessing';
import { calculateWorkingResolution } from '../utils/conversions';
import { generateHalftone } from '../utils/halftone';
import type { HalftoneMode } from '../types';
import styles from './HalftoneSettingsScreen.module.css';

type PreviewTab = 'gray' | 'mask' | 'stencil';

export function HalftoneSettingsScreen() {
  const { state, updateHalftoneSettings, updatePhysicalSettings, updateRasterState, setCurrentScreen } = useApp();
  const { imageState, physicalSettings, halftoneSettings } = state;

  const [processing, setProcessing] = useState(false);
  const [previewReady, setPreviewReady] = useState(false);
  const [activeTab, setActiveTab] = useState<PreviewTab>('mask');
  const [zoom, setZoom] = useState(100);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Store preview data locally for tab switching
  const [previewData, setPreviewData] = useState<{
    grayscale: Uint8ClampedArray | null;
    binaryMask: Uint8ClampedArray | null;
    width: number;
    height: number;
  }>({
    grayscale: null,
    binaryMask: null,
    width: 0,
    height: 0
  });

  const generatePreview = useCallback(async () => {
    if (!imageState.originalImageBlob) {
      console.error('No image loaded');
      return;
    }

    const startTime = Date.now();
    setProcessing(true);
    setPreviewReady(false);

    try {
      const { img } = await loadImageFromFile(imageState.originalImageBlob);

      // Use image transform dimensions, not workspace dimensions
      const { widthPx, heightPx, pixelsPerMM } = calculateWorkingResolution(
        imageState.transform.width,
        imageState.transform.height
      );

      let processedData = cropAndResample(img, imageState.cropRegion, widthPx, heightPx);
      let currentWidth = widthPx;
      let currentHeight = heightPx;

      // Apply flip transformations first
      if (imageState.transform.flipX || imageState.transform.flipY) {
        processedData = flipImageData(
          processedData,
          currentWidth,
          currentHeight,
          imageState.transform.flipX,
          imageState.transform.flipY
        );
      }

      // Apply rotation if needed
      if (imageState.transform.rotation !== 0) {
        const rotated = rotateImageData(
          processedData,
          currentWidth,
          currentHeight,
          imageState.transform.rotation
        );
        processedData = rotated.data;
        currentWidth = rotated.width;
        currentHeight = rotated.height;
      }

      const grayscale = rgbaToGrayscale(processedData);
      const normalized = normalizeToFloat(grayscale);
      const gammaCorrected = applyGamma(normalized, halftoneSettings.gammaCorrection);

      const binaryMask = generateHalftone(
        gammaCorrected,
        currentWidth,
        currentHeight,
        halftoneSettings,
        physicalSettings,
        pixelsPerMM
      );

      updateRasterState({
        grayscaleBuffer: grayscale,
        normalizedBrightness: gammaCorrected,
        binaryMask
      });

      setPreviewData({
        grayscale,
        binaryMask,
        width: currentWidth,
        height: currentHeight
      });

      // Ensure minimum loading time to prevent epilepsy-triggering flashing (min 500ms)
      const elapsed = Date.now() - startTime;
      const minLoadTime = 500;
      if (elapsed < minLoadTime) {
        await new Promise(resolve => setTimeout(resolve, minLoadTime - elapsed));
      }

      setPreviewReady(true);
    } catch (error) {
      console.error('Preview generation failed:', error);
      if (error instanceof Error) {
        console.error('Error details:', error.message);
      }
    } finally {
      setProcessing(false);
    }
  }, [imageState, physicalSettings, halftoneSettings, updateRasterState]);

  const renderPreview = useCallback((
    grayscale: Uint8ClampedArray,
    mask: Uint8ClampedArray,
    width: number,
    height: number,
    tab: PreviewTab
  ) => {
    const canvas = canvasRef.current;
    if (!canvas) {
      console.error('Canvas element not found');
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      console.error('Could not get canvas context');
      return;
    }

    const maxSize = 500;
    const scale = Math.min(maxSize / width, maxSize / height);
    canvas.width = width * scale;
    canvas.height = height * scale;

    const imageData = ctx.createImageData(width, height);

    // Render based on active tab
    if (tab === 'gray') {
      // Show grayscale image
      for (let i = 0; i < grayscale.length; i++) {
        const val = grayscale[i];
        imageData.data[i * 4] = val;
        imageData.data[i * 4 + 1] = val;
        imageData.data[i * 4 + 2] = val;
        imageData.data[i * 4 + 3] = 255;
      }
    } else if (tab === 'mask') {
      // Show binary mask (255 = hole/cut = black, 0 = material = white)
      for (let i = 0; i < mask.length; i++) {
        const val = mask[i] === 255 ? 0 : 255;
        imageData.data[i * 4] = val;
        imageData.data[i * 4 + 1] = val;
        imageData.data[i * 4 + 2] = val;
        imageData.data[i * 4 + 3] = 255;
      }
    } else if (tab === 'stencil') {
      // Show stencil approximation (255 = hole = white, 0 = material = black)
      for (let i = 0; i < mask.length; i++) {
        const val = mask[i];
        imageData.data[i * 4] = val;
        imageData.data[i * 4 + 1] = val;
        imageData.data[i * 4 + 2] = val;
        imageData.data[i * 4 + 3] = 255;
      }
    }

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = width;
    tempCanvas.height = height;
    const tempCtx = tempCanvas.getContext('2d');
    if (!tempCtx) {
      console.error('Could not create temporary canvas context');
      return;
    }

    tempCtx.putImageData(imageData, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tempCanvas, 0, 0, canvas.width, canvas.height);
  }, []);

  // Re-render preview when tab changes or when preview data updates
  useEffect(() => {
    if (previewData.grayscale && previewData.binaryMask && previewData.width > 0) {
      renderPreview(
        previewData.grayscale,
        previewData.binaryMask,
        previewData.width,
        previewData.height,
        activeTab
      );
    }
  }, [activeTab, previewData, renderPreview]);

  const handleZoomIn = () => setZoom(prev => Math.min(prev + 25, 500));
  const handleZoomOut = () => setZoom(prev => Math.max(prev - 25, 25));

  return (
    <div className={styles.container}>
      <div className={styles.controlsSection}>
        <h2 className={styles.sectionTitle}>Halftone Settings</h2>

        <div className={styles.section}>
          <h3 className={styles.subsectionTitle}>Feature Sizes</h3>

          <div className={styles.fieldRow}>
            <label className={styles.label} htmlFor="minHole">
              Minimum hole size (mm)
            </label>
            <input
              id="minHole"
              type="number"
              min="0.1"
              max="20"
              step="0.1"
              value={physicalSettings.minHoleSizeMM}
              onChange={(e) => updatePhysicalSettings({ minHoleSizeMM: Number(e.target.value) })}
              className={styles.input}
            />
            <p className={styles.hint}>Smallest hole diameter to cut - prevents fragile features</p>
          </div>
        </div>

        <div className={styles.section}>
          <h3 className={styles.subsectionTitle}>Halftone Style</h3>

          <div className={styles.fieldRow}>
            <label className={styles.label} htmlFor="style">Algorithm</label>
            <select
              id="style"
              value={halftoneSettings.mode}
              onChange={(e) => updateHalftoneSettings({ mode: e.target.value as HalftoneMode })}
              className={styles.select}
            >
              <option value="gridCircles">Legacy Grid (backwards compatibility)</option>
              <option value="luminosityGrid">Luminosity Grid (recommended)</option>
            </select>
            <p className={styles.hint}>Luminosity Grid creates circles sized by darkness with optional grouping</p>
          </div>

          {halftoneSettings.mode === 'luminosityGrid' && (
            <>
              <div className={styles.sliderGroup}>
                <div className={styles.sliderLabel}>
                  <span>Cell gap (%)</span>
                  <span className={styles.sliderValue}>{halftoneSettings.cellGapPercent}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="20"
                  step="1"
                  value={halftoneSettings.cellGapPercent}
                  onChange={(e) => updateHalftoneSettings({ cellGapPercent: Number(e.target.value) })}
                  className={styles.slider}
                  aria-label="Cell gap percentage"
                />
                <p className={styles.hint}>Gap between circle edge and grid cell (default 5%)</p>
              </div>

              <div className={styles.toggleRow}>
                <input
                  type="checkbox"
                  id="enableGrouping"
                  checked={halftoneSettings.enableGrouping}
                  onChange={(e) => updateHalftoneSettings({ enableGrouping: e.target.checked })}
                  className={styles.checkbox}
                />
                <label htmlFor="enableGrouping">Enable grouping</label>
              </div>
              <p className={styles.hint}>Merge adjacent cells with similar luminosity into larger circles</p>

              {halftoneSettings.enableGrouping && (
                <div className={styles.sliderGroup}>
                  <div className={styles.sliderLabel}>
                    <span>Grouping threshold</span>
                    <span className={styles.sliderValue}>{halftoneSettings.groupingThreshold.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min="0.01"
                    max="0.5"
                    step="0.01"
                    value={halftoneSettings.groupingThreshold}
                    onChange={(e) => updateHalftoneSettings({ groupingThreshold: Number(e.target.value) })}
                    className={styles.slider}
                    aria-label="Grouping threshold"
                  />
                  <p className={styles.hint}>Maximum luminosity difference for grouping cells (lower = stricter)</p>
                </div>
              )}
            </>
          )}

          <div className={styles.sliderGroup}>
            <div className={styles.sliderLabel}>
              <span>Detail level (grid resolution)</span>
              <span className={styles.sliderValue}>{halftoneSettings.gridResolution}</span>
            </div>
            <input
              type="range"
              min="50"
              max="400"
              step="10"
              value={halftoneSettings.gridResolution}
              onChange={(e) => updateHalftoneSettings({ gridResolution: Number(e.target.value) })}
              className={styles.slider}
              aria-label="Grid resolution"
            />
            <p className={styles.hint}>Higher = more detail, smaller holes</p>
          </div>

          <div className={styles.sliderGroup}>
            <div className={styles.sliderLabel}>
              <span>Brightness curve (gamma)</span>
              <span className={styles.sliderValue}>{halftoneSettings.gammaCorrection.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="3.0"
              step="0.1"
              value={halftoneSettings.gammaCorrection}
              onChange={(e) => updateHalftoneSettings({ gammaCorrection: Number(e.target.value) })}
              className={styles.slider}
              aria-label="Gamma correction"
            />
            <p className={styles.hint}>Adjusts brightness mapping</p>
          </div>

          <div className={styles.toggleRow}>
            <input
              type="checkbox"
              id="invert"
              checked={halftoneSettings.invert}
              onChange={(e) => updateHalftoneSettings({ invert: e.target.checked })}
              className={styles.checkbox}
            />
            <label htmlFor="invert">Invert pattern (light areas = more material)</label>
          </div>
        </div>

        <div className={styles.section}>
          <button
            onClick={generatePreview}
            disabled={processing}
            className={styles.updateButton}
            aria-label="Update preview"
          >
            {processing ? (
              <>
                <span className={styles.spinner} aria-hidden="true" />
                Generating preview...
              </>
            ) : (
              'Update preview'
            )}
          </button>
        </div>

        <div className={styles.navButtons}>
          <button
            className={`${styles.button} ${styles.buttonSecondary}`}
            onClick={() => setCurrentScreen('crop')}
          >
            Back
          </button>
          <button
            className={`${styles.button} ${styles.buttonPrimary}`}
            onClick={() => setCurrentScreen('preview')}
            disabled={!previewReady}
          >
            Continue
          </button>
        </div>
      </div>

      <div className={styles.previewSection}>
        <div className={styles.previewCard}>
          <div className={styles.previewHeader}>
            <h3 className={styles.previewTitle}>Preview</h3>
            <div className={styles.previewHeaderRight}>
              {processing && (
                <div className={styles.processingIndicator}>
                  <span className={styles.processingDot} />
                  <span className={styles.processingText}>Updating...</span>
                </div>
              )}
              <div className={styles.zoomControls}>
                <button onClick={handleZoomOut} className={styles.zoomButton} aria-label="Zoom out">−</button>
                <span className={styles.zoomLevel}>{zoom}%</span>
                <button onClick={handleZoomIn} className={styles.zoomButton} aria-label="Zoom in">+</button>
              </div>
            </div>
          </div>

          <div className={styles.tabs} role="tablist">
            <button
              role="tab"
              aria-selected={activeTab === 'gray'}
              className={`${styles.tab} ${activeTab === 'gray' ? styles.tabActive : ''}`}
              onClick={() => setActiveTab('gray')}
            >
              Grayscale source
            </button>
            <button
              role="tab"
              aria-selected={activeTab === 'mask'}
              className={`${styles.tab} ${activeTab === 'mask' ? styles.tabActive : ''}`}
              onClick={() => setActiveTab('mask')}
            >
              Binary mask
            </button>
            <button
              role="tab"
              aria-selected={activeTab === 'stencil'}
              className={`${styles.tab} ${activeTab === 'stencil' ? styles.tabActive : ''}`}
              onClick={() => setActiveTab('stencil')}
            >
              Stencil approximation
            </button>
          </div>

          <div className={styles.canvasWrapper}>
            <canvas
              ref={canvasRef}
              className={styles.canvas}
              style={{ transform: `scale(${zoom / 100})` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
