import { useRef, useEffect, useState, useCallback } from 'react';
import { CropRegion } from '../types';
import styles from './InteractiveCropCanvas.module.css';

interface InteractiveCropCanvasProps {
  imageBlob: Blob | null;
  cropRegion: CropRegion;
  onCropChange: (crop: CropRegion) => void;
  aspectRatio?: number | null;
  lockAspect?: boolean;
}

type DragHandle = 'nw' | 'ne' | 'sw' | 'se' | 'n' | 'e' | 's' | 'w' | 'move' | null;

export function InteractiveCropCanvas({
  imageBlob,
  cropRegion,
  onCropChange,
  aspectRatio,
  lockAspect
}: InteractiveCropCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragHandle, setDragHandle] = useState<DragHandle>(null);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [scale, setScale] = useState(1);

  // Load image
  useEffect(() => {
    if (!imageBlob) return;

    const img = new Image();
    const url = URL.createObjectURL(imageBlob);

    img.onload = () => {
      setImage(img);
      URL.revokeObjectURL(url);
    };

    img.src = url;
  }, [imageBlob]);

  // Draw canvas
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !image) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Calculate scale to fit canvas
    const maxSize = 600;
    const scaleX = maxSize / image.width;
    const scaleY = maxSize / image.height;
    const newScale = Math.min(scaleX, scaleY, 1);

    setScale(newScale);

    canvas.width = image.width * newScale;
    canvas.height = image.height * newScale;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw image
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

    // Draw overlay (darken non-crop area)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Clear crop region
    const cropX = cropRegion.x * newScale;
    const cropY = cropRegion.y * newScale;
    const cropW = cropRegion.width * newScale;
    const cropH = cropRegion.height * newScale;

    ctx.clearRect(cropX, cropY, cropW, cropH);
    ctx.drawImage(
      image,
      cropRegion.x,
      cropRegion.y,
      cropRegion.width,
      cropRegion.height,
      cropX,
      cropY,
      cropW,
      cropH
    );

    // Draw crop box border
    ctx.strokeStyle = '#3B82F6';
    ctx.lineWidth = 2;
    ctx.strokeRect(cropX, cropY, cropW, cropH);

    // Draw resize handles
    const handleSize = 12;
    ctx.fillStyle = '#3B82F6';

    // Corner handles
    ctx.fillRect(cropX - handleSize / 2, cropY - handleSize / 2, handleSize, handleSize);
    ctx.fillRect(cropX + cropW - handleSize / 2, cropY - handleSize / 2, handleSize, handleSize);
    ctx.fillRect(cropX - handleSize / 2, cropY + cropH - handleSize / 2, handleSize, handleSize);
    ctx.fillRect(cropX + cropW - handleSize / 2, cropY + cropH - handleSize / 2, handleSize, handleSize);

    // Edge handles
    ctx.fillRect(cropX + cropW / 2 - handleSize / 2, cropY - handleSize / 2, handleSize, handleSize);
    ctx.fillRect(cropX + cropW / 2 - handleSize / 2, cropY + cropH - handleSize / 2, handleSize, handleSize);
    ctx.fillRect(cropX - handleSize / 2, cropY + cropH / 2 - handleSize / 2, handleSize, handleSize);
    ctx.fillRect(cropX + cropW - handleSize / 2, cropY + cropH / 2 - handleSize / 2, handleSize, handleSize);
  }, [image, cropRegion]);

  useEffect(() => {
    draw();
  }, [draw]);

  const getHandleAtPoint = (x: number, y: number): DragHandle => {
    const handleSize = 12;
    const threshold = handleSize;

    const cropX = cropRegion.x * scale;
    const cropY = cropRegion.y * scale;
    const cropW = cropRegion.width * scale;
    const cropH = cropRegion.height * scale;

    // Check corners
    if (Math.abs(x - cropX) < threshold && Math.abs(y - cropY) < threshold) return 'nw';
    if (Math.abs(x - (cropX + cropW)) < threshold && Math.abs(y - cropY) < threshold) return 'ne';
    if (Math.abs(x - cropX) < threshold && Math.abs(y - (cropY + cropH)) < threshold) return 'sw';
    if (Math.abs(x - (cropX + cropW)) < threshold && Math.abs(y - (cropY + cropH)) < threshold) return 'se';

    // Check edges
    if (Math.abs(x - (cropX + cropW / 2)) < threshold && Math.abs(y - cropY) < threshold) return 'n';
    if (Math.abs(x - (cropX + cropW / 2)) < threshold && Math.abs(y - (cropY + cropH)) < threshold) return 's';
    if (Math.abs(x - cropX) < threshold && Math.abs(y - (cropY + cropH / 2)) < threshold) return 'w';
    if (Math.abs(x - (cropX + cropW)) < threshold && Math.abs(y - (cropY + cropH / 2)) < threshold) return 'e';

    // Check inside crop box
    if (x >= cropX && x <= cropX + cropW && y >= cropY && y <= cropY + cropH) return 'move';

    return null;
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !image) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const handle = getHandleAtPoint(x, y);
    if (handle) {
      setIsDragging(true);
      setDragHandle(handle);
      setDragStart({ x, y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !image) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (!isDragging) {
      // Update cursor based on handle
      const handle = getHandleAtPoint(x, y);
      if (handle === 'nw' || handle === 'se') canvas.style.cursor = 'nwse-resize';
      else if (handle === 'ne' || handle === 'sw') canvas.style.cursor = 'nesw-resize';
      else if (handle === 'n' || handle === 's') canvas.style.cursor = 'ns-resize';
      else if (handle === 'e' || handle === 'w') canvas.style.cursor = 'ew-resize';
      else if (handle === 'move') canvas.style.cursor = 'move';
      else canvas.style.cursor = 'default';
      return;
    }

    const dx = (x - dragStart.x) / scale;
    const dy = (y - dragStart.y) / scale;

    let newCrop = { ...cropRegion };

    if (dragHandle === 'move') {
      // Move crop box
      newCrop.x = Math.max(0, Math.min(image.width - cropRegion.width, cropRegion.x + dx));
      newCrop.y = Math.max(0, Math.min(image.height - cropRegion.height, cropRegion.y + dy));
    } else if (dragHandle) {
      // Resize crop box
      if (dragHandle.includes('w')) {
        const newX = Math.max(0, cropRegion.x + dx);
        newCrop.width = cropRegion.width + (cropRegion.x - newX);
        newCrop.x = newX;
      }
      if (dragHandle.includes('e')) {
        newCrop.width = Math.min(image.width - cropRegion.x, cropRegion.width + dx);
      }
      if (dragHandle.includes('n')) {
        const newY = Math.max(0, cropRegion.y + dy);
        newCrop.height = cropRegion.height + (cropRegion.y - newY);
        newCrop.y = newY;
      }
      if (dragHandle.includes('s')) {
        newCrop.height = Math.min(image.height - cropRegion.y, cropRegion.height + dy);
      }

      // Maintain aspect ratio if locked
      if (lockAspect && aspectRatio) {
        if (dragHandle.includes('e') || dragHandle.includes('w')) {
          newCrop.height = newCrop.width / aspectRatio;
        } else {
          newCrop.width = newCrop.height * aspectRatio;
        }
      }

      // Enforce minimum size
      newCrop.width = Math.max(50, newCrop.width);
      newCrop.height = Math.max(50, newCrop.height);
    }

    onCropChange(newCrop);
    setDragStart({ x, y });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setDragHandle(null);
  };

  return (
    <canvas
      ref={canvasRef}
      className={styles.canvas}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    />
  );
}
