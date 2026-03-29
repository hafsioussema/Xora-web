'use client';

import { useState, useRef, useEffect } from 'react';
import { X, Download } from 'lucide-react';
import styles from './screenshots.module.css';

interface SketchEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAnalyze: (sketch: Blob) => Promise<void>;
  isAnalyzing: boolean;
}

type DrawingMode = 'freehand' | 'shapes';
type ShapeTool = 'rectangle' | 'circle' | 'diamond' | 'arrow' | 'line' | 'text';
const MAX_HISTORY_SNAPSHOTS = 25;

export function SketchEditorModal({ isOpen, onClose, onAnalyze, isAnalyzing }: SketchEditorModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const historyRef = useRef<ImageData[]>([]);
  const strokeStartSnapshotRef = useRef<ImageData | null>(null);
  const pendingPointRef = useRef<{ x: number; y: number } | null>(null);
  const frameRef = useRef<number | null>(null);

  const [mode, setMode] = useState<DrawingMode>('freehand');
  const [isDrawing, setIsDrawing] = useState(false);
  const [selectedShape, setSelectedShape] = useState<ShapeTool>('rectangle');
  const [penColor, setPenColor] = useState('#ffffff');
  const [penSize, setPenSize] = useState(2);
  const [historyLength, setHistoryLength] = useState(1);
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });

  // Initialize canvas
  useEffect(() => {
    if (!canvasRef.current || !isOpen) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size
    canvas.width = canvas.offsetWidth;
    canvas.height = 300;

    // Fill with dark background
    ctx.fillStyle = '#1a1f2e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Save initial state
    const initialSnapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
    historyRef.current = [initialSnapshot];
    strokeStartSnapshotRef.current = initialSnapshot;
    return () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const getContext = () => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    return canvas.getContext('2d');
  };

  const saveToHistory = () => {
    const ctx = getContext();
    const canvas = canvasRef.current;
    if (!ctx || !canvas) return;

    const snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const nextHistory = historyRef.current.slice();
    nextHistory.push(snapshot);

    if (nextHistory.length > MAX_HISTORY_SNAPSHOTS) {
      nextHistory.splice(1, nextHistory.length - MAX_HISTORY_SNAPSHOTS);
    }

    historyRef.current = nextHistory;
    setHistoryLength(nextHistory.length);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsDrawing(true);
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const currentX = e.clientX - rect.left;
    const currentY = e.clientY - rect.top;
    setStartPos({ x: currentX, y: currentY });

    const ctx = getContext();
    if (ctx && mode === 'freehand') {
      ctx.beginPath();
      ctx.moveTo(currentX, currentY);
    }

    if (mode === 'shapes') {
      strokeStartSnapshotRef.current = historyRef.current[historyRef.current.length - 1] || null;
    }
  };

  const drawAtPoint = (x: number, y: number) => {
    const ctx = getContext();
    if (!ctx) return;

    ctx.strokeStyle = penColor;
    ctx.lineWidth = penSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (mode === 'freehand') {
      ctx.lineTo(x, y);
      ctx.stroke();
      return;
    }

    if (strokeStartSnapshotRef.current) {
      ctx.putImageData(strokeStartSnapshotRef.current, 0, 0);
    }
    drawShape(ctx, startPos.x, startPos.y, x, y, selectedShape, penColor, penSize);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;

    const canvas = canvasRef.current;
    const ctx = getContext();
    if (!canvas || !ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    pendingPointRef.current = { x, y };

    if (frameRef.current === null) {
      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = null;
        const point = pendingPointRef.current;
        if (!point) return;
        drawAtPoint(point.x, point.y);
      });
    }
  };

  const handleMouseUp = () => {
    if (!isDrawing) return;

    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }

    const pendingPoint = pendingPointRef.current;
    if (pendingPoint) {
      drawAtPoint(pendingPoint.x, pendingPoint.y);
      pendingPointRef.current = null;
    }

    const ctx = getContext();
    if (ctx && mode === 'freehand') {
      ctx.beginPath();
    }

    setIsDrawing(false);
    saveToHistory();
  };

  const drawShape = (
    ctx: CanvasRenderingContext2D,
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    shape: ShapeTool,
    color: string,
    size: number
  ) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.fillStyle = 'transparent';

    const width = endX - startX;
    const height = endY - startY;

    switch (shape) {
      case 'rectangle':
        ctx.strokeRect(startX, startY, width, height);
        break;
      case 'circle': {
        const radius = Math.sqrt(width * width + height * height) / 2;
        ctx.beginPath();
        ctx.arc(startX + width / 2, startY + height / 2, radius, 0, 2 * Math.PI);
        ctx.stroke();
        break;
      }
      case 'diamond': {
        ctx.beginPath();
        ctx.moveTo(startX + width / 2, startY);
        ctx.lineTo(startX + width, startY + height / 2);
        ctx.lineTo(startX + width / 2, startY + height);
        ctx.lineTo(startX, startY + height / 2);
        ctx.closePath();
        ctx.stroke();
        break;
      }
      case 'arrow': {
        const headlen = 15;
        const angle = Math.atan2(endY - startY, endX - startX);

        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(endX, endY);
        ctx.lineTo(endX - headlen * Math.cos(angle - Math.PI / 6), endY - headlen * Math.sin(angle - Math.PI / 6));
        ctx.moveTo(endX, endY);
        ctx.lineTo(endX - headlen * Math.cos(angle + Math.PI / 6), endY - headlen * Math.sin(angle + Math.PI / 6));
        ctx.stroke();
        break;
      }
      case 'line':
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        break;
      default:
        break;
    }
  };

  const handleClear = () => {
    const ctx = getContext();
    const canvas = canvasRef.current;
    if (!ctx || !canvas) return;

    ctx.fillStyle = '#1a1f2e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const initialSnapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
    historyRef.current = [initialSnapshot];
    strokeStartSnapshotRef.current = initialSnapshot;
    setHistoryLength(1);
  };

  const handleUndo = () => {
    if (historyRef.current.length <= 1) return;

    const ctx = getContext();
    const canvas = canvasRef.current;
    if (!ctx || !canvas) return;

    historyRef.current = historyRef.current.slice(0, -1);
    const latest = historyRef.current[historyRef.current.length - 1];
    ctx.putImageData(latest, 0, 0);
    strokeStartSnapshotRef.current = latest;
    setHistoryLength(historyRef.current.length);
  };

  const handleExport = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Convert canvas to blob
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        await onAnalyze(blob);
      } catch (error) {
        console.error('Error analyzing sketch:', error);
      }
    }, 'image/png');
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `sketch-${Date.now()}.png`;
    link.click();
  };

  const handleClose = () => {
    historyRef.current = [];
    strokeStartSnapshotRef.current = null;
    pendingPointRef.current = null;
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    setHistoryLength(1);
    setIsDrawing(false);
    onClose();
  };

  return (
    <div className={styles.overlay} onClick={handleClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <h2>Sketch Workflow</h2>
          </div>
          <button className={styles.closeBtn} onClick={handleClose} disabled={isAnalyzing}>
            <X size={20} />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className={styles.sketchTabs}>
          <button
            className={`${styles.sketchTab} ${mode === 'freehand' ? styles.sketchTabActive : ''}`}
            onClick={() => setMode('freehand')}
            disabled={isAnalyzing}
          >
            ✏️ Freehand
          </button>
          <button
            className={`${styles.sketchTab} ${mode === 'shapes' ? styles.sketchTabActive : ''}`}
            onClick={() => setMode('shapes')}
            disabled={isAnalyzing}
          >
            □ Shapes
          </button>
        </div>

        {/* Tools */}
        <div className={styles.sketchTools}>
          {mode === 'freehand' ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <label style={{ fontSize: '0.85rem', color: '#aaa' }}>Color:</label>
                <input
                  type="color"
                  value={penColor}
                  onChange={(e) => setPenColor(e.target.value)}
                  disabled={isAnalyzing}
                  style={{
                    width: '36px',
                    height: '32px',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    borderRadius: '4px',
                    cursor: 'pointer',
                  }}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <label style={{ fontSize: '0.85rem', color: '#aaa' }}>Size:</label>
                <input
                  type="range"
                  min="1"
                  max="20"
                  value={penSize}
                  onChange={(e) => setPenSize(parseInt(e.target.value))}
                  disabled={isAnalyzing}
                  style={{ width: '100px' }}
                />
                <span style={{ fontSize: '0.8rem', color: '#888', minWidth: '25px' }}>{penSize}px</span>
              </div>
            </>
          ) : (
            <>
              <label style={{ fontSize: '0.85rem', color: '#aaa' }}>Shape:</label>
              <select
                value={selectedShape}
                onChange={(e) => setSelectedShape(e.target.value as ShapeTool)}
                disabled={isAnalyzing}
                className={styles.formSelect}
                style={{ width: '120px', padding: '0.4rem' }}
              >
                <option value="rectangle">Rectangle</option>
                <option value="circle">Circle</option>
                <option value="diamond">Diamond</option>
                <option value="arrow">Arrow</option>
                <option value="line">Line</option>
              </select>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <label style={{ fontSize: '0.85rem', color: '#aaa' }}>Color:</label>
                <input
                  type="color"
                  value={penColor}
                  onChange={(e) => setPenColor(e.target.value)}
                  disabled={isAnalyzing}
                  style={{
                    width: '36px',
                    height: '32px',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    borderRadius: '4px',
                    cursor: 'pointer',
                  }}
                />
              </div>
            </>
          )}
        </div>

        {/* Canvas */}
        <canvas
          ref={canvasRef}
          className={styles.sketchCanvas}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        />

        {/* Controls */}
        <div className={styles.buttonGroup} style={{ marginBottom: '1rem', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              className={styles.sketchTool}
              onClick={handleDownload}
              disabled={isAnalyzing}
              title="Download sketch"
            >
              <Download size={16} />
              Download
            </button>
          </div>
        </div>

        {/* Action Buttons */}
        <div className={styles.buttonGroup}>
          <button className={styles.buttonSecondary} onClick={handleClose} disabled={isAnalyzing}>
            Close
          </button>
          <button className={styles.buttonPrimary} onClick={handleExport} disabled={isAnalyzing}>
            {isAnalyzing ? '🔄 Analyzing...' : '✨ Generate from Sketch'}
          </button>
        </div>
      </div>
    </div>
  );
}
