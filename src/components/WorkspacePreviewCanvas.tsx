import { useRef, useEffect, useState, useCallback } from 'react';
import { CropRegion, ImageTransform } from '../types';
import styles from './WorkspacePreviewCanvas.module.css';

interface WorkspacePreviewCanvasProps {
  imageBlob: Blob | null;
  cropRegion: CropRegion;
  workspaceWidthMM: number;
  workspaceHeightMM: number;
  transform: ImageTransform;
  onTransformChange: (transform: ImageTransform) => void;
  lockAspect?: boolean;
}

type Handle = 'nw' | 'ne' | 'sw' | 'se' | 'n' | 'e' | 's' | 'w' | 'rotate' | 'move' | null;

const HANDLE_SIZE = 12;
const ROTATION_HANDLE_OFFSET = 30;

export function WorkspacePreviewCanvas({
  imageBlob,
  cropRegion,
  workspaceWidthMM,
  workspaceHeightMM,
  transform,
  onTransformChange,
  lockAspect = false
}: WorkspacePreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [currentHandle, setCurrentHandle] = useState<Handle>(null);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [scale, setScale] = useState(1);
  const [rotationStart, setRotationStart] = useState(0);

  // Load image with error handling
  useEffect(() => {
    if (!imageBlob) {
      setImage(null);
      return;
    }

    const img = new Image();
    const url = URL.createObjectURL(imageBlob);

    img.onload = () => {
      setImage(img);
      URL.revokeObjectURL(url);
    };

    img.onerror = () => {
      console.error('Failed to load image');
      URL.revokeObjectURL(url);
      setImage(null);
    };

    img.src = url;

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [imageBlob]);

  // Draw canvas
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Calculate scale to fit canvas
    const maxSize = 600;
    const scaleX = maxSize / workspaceWidthMM;
    const scaleY = maxSize / workspaceHeightMM;
    const newScale = Math.min(scaleX, scaleY, 2);

    setScale(newScale);

    canvas.width = workspaceWidthMM * newScale;
    canvas.height = workspaceHeightMM * newScale;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw workspace background
    ctx.fillStyle = '#fafafa';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw grid
    ctx.strokeStyle = '#e0e0e0';
    ctx.lineWidth = 1;
    const gridSpacingMM = 10;
    for (let x = gridSpacingMM; x < workspaceWidthMM; x += gridSpacingMM) {
      const px = x * newScale;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, canvas.height);
      ctx.stroke();
    }
    for (let y = gridSpacingMM; y < workspaceHeightMM; y += gridSpacingMM) {
      const py = y * newScale;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(canvas.width, py);
      ctx.stroke();
    }

    // Draw workspace border
    ctx.strokeStyle = '#666';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, canvas.width, canvas.height);

    if (!image) return;

    // Save context state
    ctx.save();

    // Transform context for image
    const imgX = transform.x * newScale;
    const imgY = transform.y * newScale;
    const imgW = transform.width * newScale;
    const imgH = transform.height * newScale;

    ctx.translate(imgX + imgW / 2, imgY + imgH / 2);
    ctx.rotate((transform.rotation * Math.PI) / 180);
    ctx.scale(transform.flipX ? -1 : 1, transform.flipY ? -1 : 1);

    // Draw cropped image with error handling
    try {
      ctx.drawImage(
        image,
        cropRegion.x,
        cropRegion.y,
        cropRegion.width,
        cropRegion.height,
        -imgW / 2,
        -imgH / 2,
        imgW,
        imgH
      );
    } catch (error) {
      console.error('Error drawing image:', error);
    }

    // Restore context
    ctx.restore();

    // Draw transform handles (only when not rotating for clarity)
    if (transform.rotation === 0) {
      ctx.strokeStyle = '#3B82F6';
      ctx.lineWidth = 2;
      ctx.strokeRect(imgX, imgY, imgW, imgH);

      ctx.fillStyle = '#3B82F6';

      // Corner handles
      ctx.fillRect(imgX - HANDLE_SIZE / 2, imgY - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE);
      ctx.fillRect(imgX + imgW - HANDLE_SIZE / 2, imgY - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE);
      ctx.fillRect(imgX - HANDLE_SIZE / 2, imgY + imgH - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE);
      ctx.fillRect(imgX + imgW - HANDLE_SIZE / 2, imgY + imgH - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE);

      // Edge handles
      ctx.fillRect(imgX + imgW / 2 - HANDLE_SIZE / 2, imgY - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE);
      ctx.fillRect(imgX + imgW / 2 - HANDLE_SIZE / 2, imgY + imgH - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE);
      ctx.fillRect(imgX - HANDLE_SIZE / 2, imgY + imgH / 2 - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE);
      ctx.fillRect(imgX + imgW - HANDLE_SIZE / 2, imgY + imgH / 2 - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE);

      // Rotation handle
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.arc(imgX + imgW / 2, imgY - ROTATION_HANDLE_OFFSET, HANDLE_SIZE / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Just draw the border when rotated
      ctx.save();
      ctx.translate(imgX + imgW / 2, imgY + imgH / 2);
      ctx.rotate((transform.rotation * Math.PI) / 180);
      ctx.strokeStyle = '#3B82F6';
      ctx.lineWidth = 2;
      ctx.strokeRect(-imgW / 2, -imgH / 2, imgW, imgH);
      ctx.restore();
    }
  }, [image, cropRegion, workspaceWidthMM, workspaceHeightMM, transform]);

  useEffect(() => {
    draw();
  }, [draw]);

  const getHandleAtPoint = (x: number, y: number): Handle => {
    if (transform.rotation !== 0) return null; // No handles when rotated

    const imgX = transform.x * scale;
    const imgY = transform.y * scale;
    const imgW = transform.width * scale;
    const imgH = transform.height * scale;

    const threshold = HANDLE_SIZE;

    // Check rotation handle
    const rotHandleX = imgX + imgW / 2;
    const rotHandleY = imgY - ROTATION_HANDLE_OFFSET;
    if (Math.abs(x - rotHandleX) < threshold && Math.abs(y - rotHandleY) < threshold) {
      return 'rotate';
    }

    // Check corners
    if (Math.abs(x - imgX) < threshold && Math.abs(y - imgY) < threshold) return 'nw';
    if (Math.abs(x - (imgX + imgW)) < threshold && Math.abs(y - imgY) < threshold) return 'ne';
    if (Math.abs(x - imgX) < threshold && Math.abs(y - (imgY + imgH)) < threshold) return 'sw';
    if (Math.abs(x - (imgX + imgW)) < threshold && Math.abs(y - (imgY + imgH)) < threshold) return 'se';

    // Check edges
    if (Math.abs(x - (imgX + imgW / 2)) < threshold && Math.abs(y - imgY) < threshold) return 'n';
    if (Math.abs(x - (imgX + imgW / 2)) < threshold && Math.abs(y - (imgY + imgH)) < threshold) return 's';
    if (Math.abs(x - imgX) < threshold && Math.abs(y - (imgY + imgH / 2)) < threshold) return 'w';
    if (Math.abs(x - (imgX + imgW)) < threshold && Math.abs(y - (imgY + imgH / 2)) < threshold) return 'e';

    // Check inside
    if (x >= imgX && x <= imgX + imgW && y >= imgY && y <= imgY + imgH) return 'move';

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
      setCurrentHandle(handle);
      setDragStart({ x, y });

      if (handle === 'rotate') {
        const imgX = transform.x * scale;
        const imgY = transform.y * scale;
        const imgW = transform.width * scale;
        const imgH = transform.height * scale;
        const centerX = imgX + imgW / 2;
        const centerY = imgY + imgH / 2;
        const angle = Math.atan2(y - centerY, x - centerX) * (180 / Math.PI);
        setRotationStart(angle - transform.rotation);
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !image) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (!isDragging) {
      // Update cursor
      const handle = getHandleAtPoint(x, y);
      if (handle === 'rotate') {
        canvas.style.cursor = 'grab';
      } else if (handle === 'nw' || handle === 'se') {
        canvas.style.cursor = 'nwse-resize';
      } else if (handle === 'ne' || handle === 'sw') {
        canvas.style.cursor = 'nesw-resize';
      } else if (handle === 'n' || handle === 's') {
        canvas.style.cursor = 'ns-resize';
      } else if (handle === 'e' || handle === 'w') {
        canvas.style.cursor = 'ew-resize';
      } else if (handle === 'move') {
        canvas.style.cursor = 'move';
      } else {
        canvas.style.cursor = 'default';
      }
      return;
    }

    try {
      if (currentHandle === 'rotate') {
        const imgX = transform.x * scale;
        const imgY = transform.y * scale;
        const imgW = transform.width * scale;
        const imgH = transform.height * scale;
        const centerX = imgX + imgW / 2;
        const centerY = imgY + imgH / 2;
        const angle = Math.atan2(y - centerY, x - centerX) * (180 / Math.PI);
        let newRotation = angle - rotationStart;

        // Normalize to 0-360
        while (newRotation < 0) newRotation += 360;
        while (newRotation >= 360) newRotation -= 360;

        onTransformChange({
          ...transform,
          rotation: Math.round(newRotation)
        });
        return;
      }

      const dx = (x - dragStart.x) / scale;
      const dy = (y - dragStart.y) / scale;

      if (currentHandle === 'move') {
        const newX = Math.max(
          0,
          Math.min(workspaceWidthMM - transform.width, transform.x + dx)
        );
        const newY = Math.max(
          0,
          Math.min(workspaceHeightMM - transform.height, transform.y + dy)
        );

        onTransformChange({
          ...transform,
          x: newX,
          y: newY
        });
      } else if (currentHandle) {
        // Resize
        let newWidth = transform.width;
        let newHeight = transform.height;
        let newX = transform.x;
        let newY = transform.y;
        const aspectRatio = transform.width / transform.height;

        if (currentHandle.includes('w')) {
          const deltaW = -dx;
          newWidth = Math.max(10, transform.width + deltaW);
          newX = transform.x - (newWidth - transform.width);
        }
        if (currentHandle.includes('e')) {
          newWidth = Math.max(10, transform.width + dx);
        }
        if (currentHandle.includes('n')) {
          const deltaH = -dy;
          newHeight = Math.max(10, transform.height + deltaH);
          newY = transform.y - (newHeight - transform.height);
        }
        if (currentHandle.includes('s')) {
          newHeight = Math.max(10, transform.height + dy);
        }

        // Apply aspect ratio lock for corner handles
        if (lockAspect && (currentHandle === 'nw' || currentHandle === 'ne' || currentHandle === 'sw' || currentHandle === 'se')) {
          if (currentHandle.includes('e') || currentHandle.includes('w')) {
            newHeight = newWidth / aspectRatio;
            if (currentHandle.includes('n')) {
              newY = transform.y - (newHeight - transform.height);
            }
          } else {
            newWidth = newHeight * aspectRatio;
            if (currentHandle.includes('w')) {
              newX = transform.x - (newWidth - transform.width);
            }
          }
        }

        // Bounds checking
        newWidth = Math.min(newWidth, workspaceWidthMM - newX);
        newHeight = Math.min(newHeight, workspaceHeightMM - newY);
        newX = Math.max(0, newX);
        newY = Math.max(0, newY);

        onTransformChange({
          ...transform,
          x: newX,
          y: newY,
          width: newWidth,
          height: newHeight
        });
      }

      setDragStart({ x, y });
    } catch (error) {
      console.error('Error during mouse move:', error);
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setCurrentHandle(null);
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
