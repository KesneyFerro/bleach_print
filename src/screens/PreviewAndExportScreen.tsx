import { useState, useEffect, useRef, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { ensureConnectivity, analyzeConnectivity } from '../utils/connectivity';
import { vectorize, calculateStencilStats } from '../utils/vectorization';
import { generateDXF, downloadDXF, validateStencil } from '../utils/dxf';
import { mmToPx } from '../utils/conversions';
import styles from './PreviewAndExportScreen.module.css';

export function PreviewAndExportScreen() {
  const { state, setVectorStencil, updateRasterState, setCurrentScreen } = useApp();
  const { rasterState, physicalSettings, vectorStencil } = state;

  const [processing, setProcessing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [connectivityStatus, setConnectivityStatus] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [zoom, setZoom] = useState(100);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const processStencil = useCallback(async () => {
    if (!rasterState.binaryMask) {
      setErrors(['No halftone pattern generated. Please go back and generate a preview first.']);
      return;
    }

    setProcessing(true);
    setErrors([]);

    try {
      const width = Math.round(physicalSettings.targetWidthMM * 8);
      const height = Math.round(physicalSettings.targetHeightMM * 8);
      const pixelsPerMM = 8;

      const maskCopy = new Uint8ClampedArray(rasterState.binaryMask);
      const minThicknessPx = mmToPx(physicalSettings.minMaterialThicknessMM, pixelsPerMM);

      const connectivityResult = ensureConnectivity(maskCopy, width, height, minThicknessPx);
      const analysis = analyzeConnectivity(maskCopy, width, height);

      setConnectivityStatus({
        ...connectivityResult,
        ...analysis
      });

      updateRasterState({ binaryMask: maskCopy });

      const vector = vectorize(maskCopy, width, height, pixelsPerMM, 0.5);
      const validation = validateStencil(vector);

      if (!validation.isValid) {
        setErrors(validation.errors);
      }

      const vectorStats = calculateStencilStats(vector);
      setStats(vectorStats);
      setVectorStencil(vector);

      renderVectorPreview(vector, width, height);
    } catch (error) {
      setErrors([error instanceof Error ? error.message : 'Processing failed']);
    } finally {
      setProcessing(false);
    }
  }, [rasterState, physicalSettings, setVectorStencil, updateRasterState]);

  const renderVectorPreview = (vector: any, width: number, height: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const maxSize = 500;
    const scale = Math.min(maxSize / width, maxSize / height);
    canvas.width = width * scale;
    canvas.height = height * scale;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);

    // Draw outer frame
    ctx.strokeStyle = '#16A34A';
    ctx.lineWidth = 0.5 / scale;
    ctx.beginPath();
    const frame = vector.outerFrame.points;
    ctx.moveTo(frame[0].x, frame[0].y);
    for (let i = 1; i < frame.length; i++) {
      ctx.lineTo(frame[i].x, frame[i].y);
    }
    ctx.closePath();
    ctx.stroke();

    // Draw holes
    ctx.fillStyle = '#111827';
    for (const hole of vector.holes) {
      if ('points' in hole) {
        ctx.beginPath();
        ctx.moveTo(hole.points[0].x, hole.points[0].y);
        for (let i = 1; i < hole.points.length; i++) {
          ctx.lineTo(hole.points[i].x, hole.points[i].y);
        }
        ctx.closePath();
        ctx.fill();
      }
    }
  };

  useEffect(() => {
    processStencil();
  }, []);

  const handleExport = async () => {
    if (!vectorStencil) {
      setErrors(['No stencil to export']);
      return;
    }

    setExporting(true);
    try {
      const dxfContent = generateDXF(vectorStencil, physicalSettings);
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const filename = `bleach-stencil-${timestamp}.dxf`;
      downloadDXF(dxfContent, filename);
    } catch (error) {
      setErrors([error instanceof Error ? error.message : 'Export failed']);
    } finally {
      setExporting(false);
    }
  };

  const handleZoomIn = () => setZoom(prev => Math.min(prev + 25, 200));
  const handleZoomOut = () => setZoom(prev => Math.max(prev - 25, 50));

  return (
    <div className={styles.container}>
      <div className={styles.previewSection}>
        <h2 className={styles.sectionTitle}>Stencil Preview</h2>

        <div className={styles.zoomControls}>
          <button onClick={handleZoomOut} className={styles.zoomButton} aria-label="Zoom out">−</button>
          <span className={styles.zoomLevel}>{zoom}%</span>
          <button onClick={handleZoomIn} className={styles.zoomButton} aria-label="Zoom in">+</button>
        </div>

        <div className={styles.canvasWrapper}>
          <canvas
            ref={canvasRef}
            className={styles.canvas}
            style={{ transform: `scale(${zoom / 100})` }}
          />
          {processing && (
            <div className={styles.loadingOverlay}>
              <div className={styles.loadingSpinner} aria-hidden="true" />
              <p className={styles.loadingText}>Processing stencil...</p>
            </div>
          )}
        </div>
      </div>

      <div className={styles.summarySection}>
        <h2 className={styles.sectionTitle}>Summary</h2>

        {errors.length > 0 && (
          <div className={styles.errorBox} role="alert">
            <p className={styles.errorTitle}>Errors</p>
            <ul className={styles.errorList}>
              {errors.map((error, idx) => (
                <li key={idx} className={styles.errorItem}>{error}</li>
              ))}
            </ul>
          </div>
        )}

        {connectivityStatus && (
          <div className={styles.section}>
            <h3 className={styles.subsectionTitle}>Connectivity Status</h3>
            <div className={connectivityStatus.isFullyConnected ? styles.statusOk : styles.statusWarning}>
              <div className={styles.statusIndicator}>
                <span className={styles.statusIcon}>
                  {connectivityStatus.isFullyConnected ? '✓' : '⚠'}
                </span>
                <div className={styles.statusContent}>
                  <p className={styles.statusTitle}>
                    {connectivityStatus.isFullyConnected ? 'Fully Connected' : 'Warnings'}
                  </p>
                  <p className={styles.statusMessage}>
                    {connectivityStatus.isFullyConnected
                      ? 'Stencil is fully connected and ready to cut!'
                      : 'Multiple material regions detected'}
                  </p>
                  {connectivityStatus.bridgesAdded > 0 && (
                    <p className={styles.statusMessage}>
                      Added {connectivityStatus.bridgesAdded} bridge(s) to ensure connectivity
                    </p>
                  )}
                  {connectivityStatus.warnings && connectivityStatus.warnings.length > 0 && (
                    <ul className={styles.warningsList}>
                      {connectivityStatus.warnings.map((warning: string, idx: number) => (
                        <li key={idx} className={styles.warningItem}>{warning}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {stats && (
          <div className={styles.section}>
            <h3 className={styles.subsectionTitle}>Design Summary</h3>
            <div className={styles.statsList}>
              <div className={styles.statItem}>
                <span className={styles.statLabel}>Total holes:</span>
                <span className={styles.statValue}>{stats.holeCount}</span>
              </div>
              <div className={styles.statItem}>
                <span className={styles.statLabel}>Vector points:</span>
                <span className={styles.statValue}>{stats.totalPoints}</span>
              </div>
              <div className={styles.statItem}>
                <span className={styles.statLabel}>Workspace size:</span>
                <span className={styles.statValue}>
                  {physicalSettings.targetWidthMM} × {physicalSettings.targetHeightMM} mm
                </span>
              </div>
            </div>
          </div>
        )}

        <div className={styles.section}>
          <h3 className={styles.subsectionTitle}>Export</h3>
          <div className={styles.exportButtons}>
            <button
              onClick={handleExport}
              disabled={!vectorStencil || processing || exporting}
              className={`${styles.button} ${styles.buttonPrimary}`}
              aria-label="Export DXF file"
            >
              {exporting ? (
                <>
                  <span className={styles.buttonSpinner} aria-hidden="true" />
                  Generating DXF...
                </>
              ) : (
                'Export DXF'
              )}
            </button>
            <button
              className={`${styles.button} ${styles.buttonSecondary}`}
              onClick={() => setCurrentScreen('halftone')}
            >
              Back to Settings
            </button>
            <button
              className={`${styles.button} ${styles.buttonSecondary}`}
              onClick={() => setCurrentScreen('upload')}
            >
              Start Over
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
