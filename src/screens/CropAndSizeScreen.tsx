import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { WorkspacePreviewCanvas } from '../components/WorkspacePreviewCanvas';
import { InteractiveCropCanvas } from '../components/InteractiveCropCanvas';
import { CropRegion, ImageTransform } from '../types';
import styles from './CropAndSizeScreen.module.css';

export function CropAndSizeScreen() {
  const { state, updatePhysicalSettings, updateImageState, setCurrentScreen } = useApp();
  const { imageState, physicalSettings } = state;
  const [lockWorkspaceAspect, setLockWorkspaceAspect] = useState(false);
  const [lockImageAspect, setLockImageAspect] = useState(true);
  const [showCropModal, setShowCropModal] = useState(false);

  const handleCropChange = (newCrop: CropRegion) => {
    updateImageState({ cropRegion: newCrop });
  };

  const handleTransformChange = (newTransform: ImageTransform) => {
    updateImageState({ transform: newTransform });
  };

  // Workspace size handlers
  const handleWorkspaceWidthChange = (value: number) => {
    updatePhysicalSettings({ targetWidthMM: value });
    if (lockWorkspaceAspect && physicalSettings.targetHeightMM > 0) {
      const aspectRatio = physicalSettings.targetWidthMM / physicalSettings.targetHeightMM;
      updatePhysicalSettings({ targetHeightMM: value / aspectRatio });
    }
  };

  const handleWorkspaceHeightChange = (value: number) => {
    updatePhysicalSettings({ targetHeightMM: value });
    if (lockWorkspaceAspect && physicalSettings.targetWidthMM > 0) {
      const aspectRatio = physicalSettings.targetWidthMM / physicalSettings.targetHeightMM;
      updatePhysicalSettings({ targetWidthMM: value * aspectRatio });
    }
  };

  // Image transform handlers
  const handleImageWidthChange = (value: number) => {
    if (lockImageAspect) {
      const aspectRatio = imageState.transform.width / imageState.transform.height;
      updateImageState({
        transform: {
          ...imageState.transform,
          width: value,
          height: value / aspectRatio
        }
      });
    } else {
      updateImageState({
        transform: {
          ...imageState.transform,
          width: value
        }
      });
    }
  };

  const handleImageHeightChange = (value: number) => {
    if (lockImageAspect) {
      const aspectRatio = imageState.transform.width / imageState.transform.height;
      updateImageState({
        transform: {
          ...imageState.transform,
          height: value,
          width: value * aspectRatio
        }
      });
    } else {
      updateImageState({
        transform: {
          ...imageState.transform,
          height: value
        }
      });
    }
  };

  const handleRotationChange = (degrees: number) => {
    updateImageState({
      transform: {
        ...imageState.transform,
        rotation: degrees
      }
    });
  };

  const rotateBy = (degrees: number) => {
    const newRotation = (imageState.transform.rotation + degrees) % 360;
    handleRotationChange(newRotation);
  };

  const toggleFlipX = () => {
    updateImageState({
      transform: {
        ...imageState.transform,
        flipX: !imageState.transform.flipX
      }
    });
  };

  const toggleFlipY = () => {
    updateImageState({
      transform: {
        ...imageState.transform,
        flipY: !imageState.transform.flipY
      }
    });
  };

  const centerImage = () => {
    updateImageState({
      transform: {
        ...imageState.transform,
        x: (physicalSettings.targetWidthMM - imageState.transform.width) / 2,
        y: (physicalSettings.targetHeightMM - imageState.transform.height) / 2
      }
    });
  };

  const fitImageToWorkspace = () => {
    updateImageState({
      transform: {
        ...imageState.transform,
        x: 0,
        y: 0,
        width: physicalSettings.targetWidthMM,
        height: physicalSettings.targetHeightMM
      }
    });
  };

  return (
    <div className={styles.container}>
      <div className={styles.controlsSection}>
        <h2 className={styles.sectionTitle}>Workspace & Image Settings</h2>

        {/* Workspace Size Section */}
        <div className={styles.section}>
          <h3 className={styles.subsectionTitle}>Workspace Size</h3>
          <p className={styles.hint}>Physical dimensions of the output stencil</p>

          <div className={styles.fieldRow}>
            <label className={styles.label} htmlFor="workspaceWidth">Width (mm)</label>
            <input
              id="workspaceWidth"
              type="number"
              min="10"
              max="1000"
              step="1"
              value={physicalSettings.targetWidthMM}
              onChange={(e) => handleWorkspaceWidthChange(Number(e.target.value))}
              className={styles.input}
            />
          </div>

          <div className={styles.fieldRow}>
            <label className={styles.label} htmlFor="workspaceHeight">Height (mm)</label>
            <input
              id="workspaceHeight"
              type="number"
              min="10"
              max="1000"
              step="1"
              value={physicalSettings.targetHeightMM}
              onChange={(e) => handleWorkspaceHeightChange(Number(e.target.value))}
              className={styles.input}
            />
          </div>

          <label className={styles.lockToggle}>
            <input
              type="checkbox"
              checked={lockWorkspaceAspect}
              onChange={(e) => setLockWorkspaceAspect(e.target.checked)}
              className={styles.checkbox}
            />
            <span>Lock aspect ratio</span>
          </label>
        </div>

        {/* Image Size Section */}
        <div className={styles.section}>
          <h3 className={styles.subsectionTitle}>Image Size</h3>

          <div className={styles.fieldRow}>
            <label className={styles.label} htmlFor="imageWidth">Width (mm)</label>
            <input
              id="imageWidth"
              type="number"
              min="10"
              max={physicalSettings.targetWidthMM}
              step="1"
              value={Math.round(imageState.transform.width)}
              onChange={(e) => handleImageWidthChange(Number(e.target.value))}
              className={styles.input}
            />
          </div>

          <div className={styles.fieldRow}>
            <label className={styles.label} htmlFor="imageHeight">Height (mm)</label>
            <input
              id="imageHeight"
              type="number"
              min="10"
              max={physicalSettings.targetHeightMM}
              step="1"
              value={Math.round(imageState.transform.height)}
              onChange={(e) => handleImageHeightChange(Number(e.target.value))}
              className={styles.input}
            />
          </div>

          <label className={styles.lockToggle}>
            <input
              type="checkbox"
              checked={lockImageAspect}
              onChange={(e) => setLockImageAspect(e.target.checked)}
              className={styles.checkbox}
            />
            <span>Lock aspect ratio</span>
          </label>

          <button onClick={fitImageToWorkspace} className={styles.fitButton}>
            Fit to Workspace
          </button>
        </div>

        {/* Image Transformation Section */}
        <div className={styles.section}>
          <h3 className={styles.subsectionTitle}>Rotation & Flip</h3>

          <div className={styles.fieldRow}>
            <label className={styles.label} htmlFor="rotation">Rotation (degrees)</label>
            <input
              id="rotation"
              type="number"
              min="0"
              max="359"
              step="1"
              value={imageState.transform.rotation}
              onChange={(e) => handleRotationChange(Number(e.target.value))}
              className={styles.input}
            />
          </div>

          <div className={styles.rotationButtons}>
            <button onClick={() => rotateBy(-90)} className={styles.transformButton}>
              ↺ 90° CCW
            </button>
            <button onClick={() => rotateBy(90)} className={styles.transformButton}>
              ↻ 90° CW
            </button>
          </div>

          <div className={styles.flipButtons}>
            <button
              onClick={toggleFlipX}
              className={`${styles.transformButton} ${imageState.transform.flipX ? styles.active : ''}`}
            >
              ⇄ Flip Horizontal
            </button>
            <button
              onClick={toggleFlipY}
              className={`${styles.transformButton} ${imageState.transform.flipY ? styles.active : ''}`}
            >
              ⇅ Flip Vertical
            </button>
          </div>
        </div>

        {/* Crop Section */}
        <div className={styles.section}>
          <h3 className={styles.subsectionTitle}>Crop Image</h3>
          <p className={styles.hint}>Adjust which part of the image to use</p>
          <button
            onClick={() => setShowCropModal(true)}
            className={styles.cropButton}
            title="Open crop editor"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M23 19v2H5a2 2 0 01-2-2V1h2v2h16a2 2 0 012 2v14z"/>
              <path d="M1 5v14a2 2 0 002 2h14M21 19H7a2 2 0 01-2-2V3"/>
            </svg>
            Open Crop Editor
          </button>
        </div>

        <div className={styles.navButtons}>
          <button
            className={`${styles.button} ${styles.buttonSecondary}`}
            onClick={() => setCurrentScreen('upload')}
          >
            Back
          </button>
          <button
            className={`${styles.button} ${styles.buttonPrimary}`}
            onClick={() => setCurrentScreen('halftone')}
          >
            Continue
          </button>
        </div>
      </div>

      <div className={styles.canvasSection}>
        <div className={styles.previewCard}>
          <h3 className={styles.previewTitle}>Workspace Preview</h3>
          <p className={styles.hint}>Drag to move image, drag corner to resize</p>

          <div className={styles.positionButtons}>
            <button onClick={centerImage} className={styles.positionBtn}>
              Center
            </button>
          </div>

          <div className={styles.canvasWrapper}>
            <WorkspacePreviewCanvas
              imageBlob={imageState.originalImageBlob}
              cropRegion={imageState.cropRegion}
              workspaceWidthMM={physicalSettings.targetWidthMM}
              workspaceHeightMM={physicalSettings.targetHeightMM}
              transform={imageState.transform}
              onTransformChange={handleTransformChange}
              lockAspect={lockImageAspect}
            />
          </div>
        </div>
      </div>

      {/* Crop Modal */}
      {showCropModal && (
        <div className={styles.modal} onClick={() => setShowCropModal(false)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Crop Image</h3>
              <button onClick={() => setShowCropModal(false)} className={styles.closeButton}>
                ×
              </button>
            </div>
            <div className={styles.modalBody}>
              <InteractiveCropCanvas
                imageBlob={imageState.originalImageBlob}
                cropRegion={imageState.cropRegion}
                onCropChange={handleCropChange}
                aspectRatio={imageState.aspectRatio}
                lockAspect={true}
              />
              <p className={styles.hint}>
                Drag corners/edges to resize, drag inside to move
              </p>
            </div>
            <div className={styles.modalFooter}>
              <button onClick={() => setShowCropModal(false)} className={styles.button}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
