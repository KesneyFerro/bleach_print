import { useCallback, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { loadImageFromFile } from '../utils/imageProcessing';
import styles from './UploadScreen.module.css';

export function UploadScreen() {
  const { updateImageState, setCurrentScreen } = useApp();
  const [preview, setPreview] = useState<string | null>(null);
  const [fileInfo, setFileInfo] = useState<{
    name: string;
    width: number;
    height: number;
    size: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = useCallback(async (file: File) => {
    setError(null);
    setWarning(null);
    setLoading(true);

    try {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        throw new Error('Please select an image file (JPG, PNG, etc.)');
      }

      // Load image
      const { width, height } = await loadImageFromFile(file);

      // Check size and show warnings
      const maxSize = 3000;
      if (width > maxSize || height > maxSize) {
        setWarning(
          `This image is very large (${width}×${height}px). Processing may be slow. Consider using a smaller image for better performance.`
        );
      }

      // Create preview
      const previewUrl = URL.createObjectURL(file);
      setPreview(previewUrl);

      // Set file info
      setFileInfo({
        name: file.name,
        width,
        height,
        size: file.size
      });

      // Calculate initial transform (fit to a default 200x200mm workspace, maintaining aspect ratio)
      const aspectRatio = width / height;
      const defaultSize = 200;
      let transformWidth = defaultSize;
      let transformHeight = defaultSize;

      if (aspectRatio > 1) {
        // Landscape
        transformHeight = defaultSize / aspectRatio;
      } else {
        // Portrait or square
        transformWidth = defaultSize * aspectRatio;
      }

      // Update app state with proper transform
      updateImageState({
        originalImageBlob: file,
        originalWidthPx: width,
        originalHeightPx: height,
        cropRegion: { x: 0, y: 0, width, height },
        aspectRatio,
        transform: {
          x: 0,
          y: 0,
          width: transformWidth,
          height: transformHeight,
          rotation: 0,
          flipX: false,
          flipY: false
        }
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load image');
      setPreview(null);
      setFileInfo(null);
    } finally {
      setLoading(false);
    }
  }, [updateImageState]);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) {
        handleFileSelect(file);
      }
    },
    [handleFileSelect]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        handleFileSelect(file);
      }
    },
    [handleFileSelect]
  );

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const handleContinue = () => {
    if (preview && fileInfo) {
      setCurrentScreen('crop');
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.header}>
          <h1 className={styles.title}>Upload an image</h1>
          <p className={styles.description}>
            Support common formats (JPG, PNG). Image stays on your device.
          </p>
        </div>

        <div
          className={`${styles.dropZone} ${isDragOver ? styles.dragOver : ''}`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={handleClick}
          role="button"
          tabIndex={0}
          aria-label="Upload image"
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleClick();
            }
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileInput}
            className={styles.fileInput}
            aria-label="File input"
          />

          <svg className={styles.dropZoneIcon} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>

          <p className={styles.dropZoneText}>Drop your image here</p>
          <p className={styles.dropZoneHint}>or click to browse</p>
        </div>

        {error && (
          <div className={styles.error} role="alert">
            <p className={styles.errorText}>{error}</p>
          </div>
        )}

        {warning && (
          <div className={styles.warning} role="alert">
            <p className={styles.warningText}>{warning}</p>
          </div>
        )}

        {fileInfo && preview && (
          <div className={styles.fileInfo}>
            <div className={styles.fileInfoRow}>
              <img src={preview} alt="Preview" className={styles.fileThumbnail} />
              <div className={styles.fileDetails}>
                <p className={styles.fileName}>{fileInfo.name}</p>
                <p className={styles.fileMetadata}>
                  {fileInfo.width} × {fileInfo.height} px
                </p>
                <p className={styles.fileMetadata}>{formatFileSize(fileInfo.size)}</p>
              </div>
            </div>
          </div>
        )}

        <button
          className={styles.continueButton}
          onClick={handleContinue}
          disabled={!preview || loading}
          aria-label="Continue to crop and workspace settings"
        >
          {loading ? (
            <>
              <span className={styles.spinner} aria-hidden="true" />
              Processing image...
            </>
          ) : (
            'Continue'
          )}
        </button>

        <div className={styles.privacyNote}>
          <p className={styles.privacyTitle}>Privacy Note</p>
          <p className={styles.privacyText}>
            All image processing happens locally in your browser. Your images are never uploaded to any server.
          </p>
        </div>
      </div>
    </div>
  );
}
