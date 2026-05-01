// src/components/trading/PriceChartImproved.tsx
'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, Activity, PenSquare, Undo2, Redo2, Trash2, Download, Move, Type, RectangleHorizontal, Waves } from 'lucide-react';
import dynamic from 'next/dynamic';
import type { Candle } from '@/hooks/trading/useBackendStreamData';
import styles from './trading.module.css';

const ChartRenderer = dynamic(() => import('./ChartRenderer'), {
    ssr: false,
    loading: () => (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '500px', background: 'rgba(255,255,255,0.02)', borderRadius: '12px', border: '1px dashed rgba(255,255,255,0.1)' }}>
            <div style={{ textAlign: 'center' }}>
                <Activity size={32} style={{ color: '#00ff87', animation: 'pulse 1.5s infinite' }} />
                <p style={{ marginTop: '12px', color: 'rgba(255,255,255,0.5)' }}>Loading Chart...</p>
            </div>
        </div>
    ),
});

interface PriceChartImprovedProps {
    candles: Candle[];
    loading: boolean;
    symbol: string;
    timeframe?: string;
    showVolume?: boolean;
    showMA?: boolean;
    showRSI?: boolean;
}

type DrawTool = 'none' | 'select' | 'trend' | 'hline' | 'vline' | 'rect' | 'fib' | 'text';
type SnapMode = 'off' | 'ohlc' | 'close' | 'highlow' | 'custom';

type BaseAnn = {
    id: string;
    kind: 'trend' | 'hline' | 'vline' | 'rect' | 'fib' | 'text';
};

type TrendAnn = BaseAnn & { kind: 'trend'; x1: number; y1: number; x2: number; y2: number };
type HLineAnn = BaseAnn & { kind: 'hline'; y: number };
type VLineAnn = BaseAnn & { kind: 'vline'; x: number };
type RectAnn = BaseAnn & { kind: 'rect'; x1: number; y1: number; x2: number; y2: number };
type FibAnn = BaseAnn & { kind: 'fib'; x1: number; y1: number; x2: number; y2: number };
type TextAnn = BaseAnn & { kind: 'text'; x: number; y: number; text: string };

type Annotation = TrendAnn | HLineAnn | VLineAnn | RectAnn | FibAnn | TextAnn;

type Point = { x: number; y: number };
type TextEditorState = { mode: 'create'; point: Point } | { mode: 'edit'; id: string } | null;

const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];

export default function PriceChartImproved({
    candles,
    loading,
    symbol,
    timeframe = '1h',
    showVolume = true,
    showMA = true,
}: PriceChartImprovedProps) {
    const [hoveredPrice, setHoveredPrice] = useState<number | null>(null);
    const [hoveredTime, setHoveredTime] = useState<string | null>(null);

    const [activeTool, setActiveTool] = useState<DrawTool>('none');
    const [snapMode, setSnapMode] = useState<SnapMode>('ohlc');
    const [customSnapPrice, setCustomSnapPrice] = useState<string>('0.10');

    const [annotations, setAnnotations] = useState<Annotation[]>([]);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [undoStack, setUndoStack] = useState<Annotation[][]>([]);
    const [redoStack, setRedoStack] = useState<Annotation[][]>([]);
    const [textEditor, setTextEditor] = useState<TextEditorState>(null);
    const [textDraft, setTextDraft] = useState('Note');

    const chartStageRef = useRef<HTMLDivElement | null>(null);
    const svgRef = useRef<SVGSVGElement | null>(null);
    const textInputRef = useRef<HTMLInputElement | null>(null);

    const annRef = useRef<Annotation[]>([]);
    const interactionSnapshotRef = useRef<Annotation[] | null>(null);
    const activeAnnIdRef = useRef<string | null>(null);
    const activeHandleRef = useRef<string | null>(null);
    const isDraggingRef = useRef(false);

    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

    const storageKey = `chart_annotations:${symbol}:${timeframe}`;

    useEffect(() => {
        annRef.current = annotations;
    }, [annotations]);

    useEffect(() => {
        try {
            const raw = localStorage.getItem(storageKey);
            if (!raw) {
                setAnnotations([]);
                setUndoStack([]);
                setRedoStack([]);
                setSelectedId(null);
                return;
            }
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                setAnnotations(parsed as Annotation[]);
                setUndoStack([]);
                setRedoStack([]);
                setSelectedId(null);
            }
        } catch {
            setAnnotations([]);
        }
    }, [storageKey]);

    useEffect(() => {
        try {
            localStorage.setItem(storageKey, JSON.stringify(annotations));
        } catch {
            // Ignore local storage write errors.
        }
    }, [annotations, storageKey]);

    const sortedCandles = useMemo(() => {
        return [...candles]
            .map((c) => {
                const ts = typeof c.timestamp === 'number'
                    ? c.timestamp
                    : typeof c.timestamp === 'string'
                        ? Date.parse(c.timestamp)
                        : typeof c.time === 'number'
                            ? c.time * 1000
                            : 0;
                return { ...c, __ts: Number.isFinite(ts) ? ts : 0 };
            })
            .filter((c) => c.__ts > 0)
            .sort((a, b) => a.__ts - b.__ts);
    }, [candles]);

    const priceRange = useMemo(() => {
        if (sortedCandles.length === 0) return { min: 0, max: 1 };
        const lows = sortedCandles.map((c) => c.low);
        const highs = sortedCandles.map((c) => c.high);
        const min = Math.min(...lows);
        const max = Math.max(...highs);
        if (max <= min) return { min, max: min + 1e-6 };
        return { min, max };
    }, [sortedCandles]);

    const priceToY = (price: number) => {
        const span = priceRange.max - priceRange.min;
        if (span <= 0) return 0.5;
        return clamp01((priceRange.max - price) / span);
    };

    const yToPrice = (y: number) => {
        const yy = clamp01(y);
        return priceRange.max - yy * (priceRange.max - priceRange.min);
    };

    const snapPoint = (pt: Point): Point => {
        if (snapMode === 'off' || sortedCandles.length === 0) return pt;

        const optionsFromCandle = (candle: (Candle & { __ts: number })) => {
            if (snapMode === 'close') return [candle.close];
            if (snapMode === 'highlow') return [candle.high, candle.low];
            return [candle.open, candle.high, candle.low, candle.close];
        };

        if (snapMode === 'custom') {
            const parsed = Number(customSnapPrice);
            if (!Number.isFinite(parsed) || parsed <= 0) return pt;
            if (sortedCandles.length === 1) return { x: 0.5, y: priceToY(parsed) };
            const idx = Math.max(0, Math.min(sortedCandles.length - 1, Math.round(pt.x * (sortedCandles.length - 1))));
            return {
                x: idx / (sortedCandles.length - 1),
                y: priceToY(parsed),
            };
        }

        if (sortedCandles.length === 1) {
            const c = sortedCandles[0];
            const options = optionsFromCandle(c);
            const targetPrice = yToPrice(pt.y);
            const nearest = options.reduce((best, val) => Math.abs(val - targetPrice) < Math.abs(best - targetPrice) ? val : best, options[0]);
            return { x: 0.5, y: priceToY(nearest) };
        }

        const idx = Math.max(0, Math.min(sortedCandles.length - 1, Math.round(pt.x * (sortedCandles.length - 1))));
        const c = sortedCandles[idx];
        const options = optionsFromCandle(c);
        const targetPrice = yToPrice(pt.y);
        const nearest = options.reduce((best, val) => Math.abs(val - targetPrice) < Math.abs(best - targetPrice) ? val : best, options[0]);
        return {
            x: idx / (sortedCandles.length - 1),
            y: priceToY(nearest),
        };
    };

    const startInteraction = () => {
        interactionSnapshotRef.current = annRef.current;
    };

    const commitInteraction = () => {
        const before = interactionSnapshotRef.current;
        const after = annRef.current;
        interactionSnapshotRef.current = null;
        if (!before) return;
        if (JSON.stringify(before) === JSON.stringify(after)) return;
        setUndoStack((prev) => [...prev.slice(-49), before]);
        setRedoStack([]);
    };

    const undo = () => {
        setUndoStack((prev) => {
            if (prev.length === 0) return prev;
            const nextState = prev[prev.length - 1];
            setRedoStack((rPrev) => [...rPrev.slice(-49), annRef.current]);
            setAnnotations(nextState);
            setSelectedId(null);
            return prev.slice(0, -1);
        });
    };

    const redo = () => {
        setRedoStack((prev) => {
            if (prev.length === 0) return prev;
            const nextState = prev[prev.length - 1];
            setUndoStack((uPrev) => [...uPrev.slice(-49), annRef.current]);
            setAnnotations(nextState);
            setSelectedId(null);
            return prev.slice(0, -1);
        });
    };

    const getNormPoint = (event: React.PointerEvent<SVGSVGElement>): Point => {
        const svg = svgRef.current;
        if (!svg) return { x: 0, y: 0 };
        const rect = svg.getBoundingClientRect();
        if (!rect.width || !rect.height) return { x: 0, y: 0 };
        return {
            x: clamp01((event.clientX - rect.left) / rect.width),
            y: clamp01((event.clientY - rect.top) / rect.height),
        };
    };

    const hitTest = (pt: Point, ann: Annotation) => {
        const threshold = 0.018;
        const lineDist = (x1: number, y1: number, x2: number, y2: number) => {
            const abx = x2 - x1;
            const aby = y2 - y1;
            const apx = pt.x - x1;
            const apy = pt.y - y1;
            const ab2 = abx * abx + aby * aby;
            if (ab2 === 0) return Math.hypot(apx, apy);
            const t = Math.max(0, Math.min(1, (apx * abx + apy * aby) / ab2));
            const cx = x1 + t * abx;
            const cy = y1 + t * aby;
            return Math.hypot(pt.x - cx, pt.y - cy);
        };

        switch (ann.kind) {
            case 'hline':
                return Math.abs(pt.y - ann.y) <= threshold;
            case 'vline':
                return Math.abs(pt.x - ann.x) <= threshold;
            case 'trend':
                return lineDist(ann.x1, ann.y1, ann.x2, ann.y2) <= threshold;
            case 'rect': {
                const minX = Math.min(ann.x1, ann.x2);
                const maxX = Math.max(ann.x1, ann.x2);
                const minY = Math.min(ann.y1, ann.y2);
                const maxY = Math.max(ann.y1, ann.y2);
                const onBorder =
                    (Math.abs(pt.x - minX) <= threshold || Math.abs(pt.x - maxX) <= threshold) && pt.y >= minY - threshold && pt.y <= maxY + threshold ||
                    (Math.abs(pt.y - minY) <= threshold || Math.abs(pt.y - maxY) <= threshold) && pt.x >= minX - threshold && pt.x <= maxX + threshold;
                return onBorder || (pt.x >= minX && pt.x <= maxX && pt.y >= minY && pt.y <= maxY);
            }
            case 'fib':
                return lineDist(ann.x1, ann.y1, ann.x2, ann.y2) <= threshold || Math.abs(pt.x - ann.x1) <= threshold || Math.abs(pt.x - ann.x2) <= threshold;
            case 'text':
                return Math.hypot(pt.x - ann.x, pt.y - ann.y) <= 0.03;
            default:
                return false;
        }
    };

    const moveAnnotation = (ann: Annotation, dx: number, dy: number): Annotation => {
        switch (ann.kind) {
            case 'hline':
                return { ...ann, y: clamp01(ann.y + dy) };
            case 'vline':
                return { ...ann, x: clamp01(ann.x + dx) };
            case 'trend':
                return { ...ann, x1: clamp01(ann.x1 + dx), x2: clamp01(ann.x2 + dx), y1: clamp01(ann.y1 + dy), y2: clamp01(ann.y2 + dy) };
            case 'rect':
                return { ...ann, x1: clamp01(ann.x1 + dx), x2: clamp01(ann.x2 + dx), y1: clamp01(ann.y1 + dy), y2: clamp01(ann.y2 + dy) };
            case 'fib':
                return { ...ann, x1: clamp01(ann.x1 + dx), x2: clamp01(ann.x2 + dx), y1: clamp01(ann.y1 + dy), y2: clamp01(ann.y2 + dy) };
            case 'text':
                return { ...ann, x: clamp01(ann.x + dx), y: clamp01(ann.y + dy) };
            default:
                return ann;
        }
    };

    const updateAnnotationByHandle = (ann: Annotation, handle: string, pt: Point): Annotation => {
        switch (ann.kind) {
            case 'trend':
                if (handle === 'start') return { ...ann, x1: pt.x, y1: pt.y };
                if (handle === 'end') return { ...ann, x2: pt.x, y2: pt.y };
                return ann;
            case 'rect':
                if (handle === 'tl') return { ...ann, x1: pt.x, y1: pt.y };
                if (handle === 'tr') return { ...ann, x2: pt.x, y1: pt.y };
                if (handle === 'bl') return { ...ann, x1: pt.x, y2: pt.y };
                if (handle === 'br') return { ...ann, x2: pt.x, y2: pt.y };
                return ann;
            case 'fib':
                if (handle === 'start') return { ...ann, x1: pt.x, y1: pt.y };
                if (handle === 'end') return { ...ann, x2: pt.x, y2: pt.y };
                return ann;
            case 'hline':
                if (handle === 'line') return { ...ann, y: pt.y };
                return ann;
            case 'vline':
                if (handle === 'line') return { ...ann, x: pt.x };
                return ann;
            case 'text':
                if (handle === 'text') return { ...ann, x: pt.x, y: pt.y };
                return ann;
            default:
                return ann;
        }
    };

    const onTextDoubleClick = (ann: TextAnn) => {
        setTextDraft(ann.text || '');
        setTextEditor({ mode: 'edit', id: ann.id });
    };

    const onHandlePointerDown = (event: React.PointerEvent, annId: string, handle: string) => {
        event.preventDefault();
        event.stopPropagation();
        startInteraction();
        setSelectedId(annId);
        activeAnnIdRef.current = annId;
        activeHandleRef.current = handle;
        isDraggingRef.current = true;
        if (svgRef.current) {
            svgRef.current.style.cursor = 'grabbing';
        }
    };

    const onPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
        if (activeTool === 'none') return;
        event.preventDefault();
        const rawPt = getNormPoint(event);
        const pt = snapPoint(rawPt);

        if (activeTool === 'select') {
            const found = [...annRef.current].reverse().find((a) => hitTest(rawPt, a));
            setSelectedId(found?.id ?? null);
            if (found) {
                startInteraction();
                isDraggingRef.current = true;
                activeAnnIdRef.current = found.id;
                event.currentTarget.setPointerCapture(event.pointerId);
            }
            return;
        }

        if (activeTool === 'text') {
            setTextDraft('Note');
            setTextEditor({ mode: 'create', point: pt });
            return;
        }

        startInteraction();
        const id = `ann_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
        let ann: Annotation;
        if (activeTool === 'trend') ann = { id, kind: 'trend', x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y };
        else if (activeTool === 'hline') ann = { id, kind: 'hline', y: pt.y };
        else if (activeTool === 'vline') ann = { id, kind: 'vline', x: pt.x };
        else if (activeTool === 'rect') ann = { id, kind: 'rect', x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y };
        else ann = { id, kind: 'fib', x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y };

        activeAnnIdRef.current = id;
        setSelectedId(id);
        setAnnotations((prev) => [...prev, ann]);
        event.currentTarget.setPointerCapture(event.pointerId);
    };

    const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
        if (activeTool === 'none') return;
        const id = activeAnnIdRef.current;
        if (!id) return;

        const rawPt = getNormPoint(event);
        const pt = snapPoint(rawPt);

        if (activeHandleRef.current) {
            const handle = activeHandleRef.current;
            setAnnotations((prev) => prev.map((a) => a.id === id ? updateAnnotationByHandle(a, handle, pt) : a));
            return;
        }

        if (activeTool === 'select' && isDraggingRef.current) {
            const before = interactionSnapshotRef.current;
            if (!before) return;
            const current = annRef.current.find((a) => a.id === id);
            const original = before.find((a) => a.id === id);
            if (!current || !original) return;

            const anchorCurrent = current.kind === 'hline' ? { x: 0.5, y: current.y }
                : current.kind === 'vline' ? { x: current.x, y: 0.5 }
                    : current.kind === 'text' ? { x: current.x, y: current.y }
                        : { x: ('x1' in current ? current.x1 : 0.5), y: ('y1' in current ? current.y1 : 0.5) };

            const anchorOriginal = original.kind === 'hline' ? { x: 0.5, y: original.y }
                : original.kind === 'vline' ? { x: original.x, y: 0.5 }
                    : original.kind === 'text' ? { x: original.x, y: original.y }
                        : { x: ('x1' in original ? original.x1 : 0.5), y: ('y1' in original ? original.y1 : 0.5) };

            const dx = pt.x - anchorCurrent.x;
            const dy = pt.y - anchorCurrent.y;
            setAnnotations((prev) => prev.map((a) => a.id === id ? moveAnnotation(a, dx, dy) : a));
            return;
        }

        if (activeTool === 'hline') {
            setAnnotations((prev) => prev.map((a) => a.id === id && a.kind === 'hline' ? { ...a, y: pt.y } : a));
            return;
        }
        if (activeTool === 'vline') {
            setAnnotations((prev) => prev.map((a) => a.id === id && a.kind === 'vline' ? { ...a, x: pt.x } : a));
            return;
        }
        if (activeTool === 'trend') {
            setAnnotations((prev) => prev.map((a) => a.id === id && a.kind === 'trend' ? { ...a, x2: pt.x, y2: pt.y } : a));
            return;
        }
        if (activeTool === 'rect') {
            setAnnotations((prev) => prev.map((a) => a.id === id && a.kind === 'rect' ? { ...a, x2: pt.x, y2: pt.y } : a));
            return;
        }
        if (activeTool === 'fib') {
            setAnnotations((prev) => prev.map((a) => a.id === id && a.kind === 'fib' ? { ...a, x2: pt.x, y2: pt.y } : a));
        }
    };

    const onPointerUp = (event: React.PointerEvent<SVGSVGElement>) => {
        if (activeAnnIdRef.current) {
            commitInteraction();
        }
        activeAnnIdRef.current = null;
        activeHandleRef.current = null;
        isDraggingRef.current = false;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
        event.currentTarget.style.cursor = activeTool === 'select' ? 'grab' : activeTool !== 'none' ? 'crosshair' : 'default';
    };

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'd' && selectedId) {
                event.preventDefault();
                const source = annRef.current.find((a) => a.id === selectedId);
                if (!source) return;
                const duplicateId = `ann_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
                const duplicate = moveAnnotation({ ...source, id: duplicateId } as Annotation, 0.02, 0.02);
                startInteraction();
                setAnnotations((prev) => [...prev, duplicate]);
                setSelectedId(duplicateId);
                commitInteraction();
                return;
            }
            if ((event.key === 'Delete' || event.key === 'Backspace') && selectedId) {
                event.preventDefault();
                startInteraction();
                setAnnotations((prev) => prev.filter((a) => a.id !== selectedId));
                setSelectedId(null);
                commitInteraction();
                return;
            }
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !event.shiftKey) {
                event.preventDefault();
                undo();
                return;
            }
            if ((event.ctrlKey || event.metaKey) && (event.key.toLowerCase() === 'y' || (event.shiftKey && event.key.toLowerCase() === 'z'))) {
                event.preventDefault();
                redo();
                return;
            }
            if (event.key === 'Escape') {
                if (textEditor) {
                    setTextEditor(null);
                    return;
                }
                setSelectedId(null);
                setActiveTool('none');
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [selectedId, textEditor]);

    useEffect(() => {
        if (!textEditor) return;
        const t = window.setTimeout(() => {
            textInputRef.current?.focus();
            textInputRef.current?.select();
        }, 0);
        return () => window.clearTimeout(t);
    }, [textEditor]);

    const submitTextEditor = () => {
        if (!textEditor) return;
        const trimmed = textDraft.trim();
        if (!trimmed) {
            setTextEditor(null);
            return;
        }

        startInteraction();
        if (textEditor.mode === 'create') {
            const id = `ann_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
            setAnnotations((prev) => [...prev, { id, kind: 'text', x: textEditor.point.x, y: textEditor.point.y, text: trimmed }]);
            setSelectedId(id);
        } else {
            setAnnotations((prev) => prev.map((a) => a.id === textEditor.id && a.kind === 'text' ? { ...a, text: trimmed } : a));
            setSelectedId(textEditor.id);
        }
        commitInteraction();
        setTextEditor(null);
    };

    const overlaySvgMarkup = (width: number, height: number) => {
        const toX = (x: number) => x * width;
        const toY = (y: number) => y * height;

        const parts = annotations.map((ann) => {
            if (ann.kind === 'trend') return `<line x1="${toX(ann.x1)}" y1="${toY(ann.y1)}" x2="${toX(ann.x2)}" y2="${toY(ann.y2)}" stroke="#facc15" stroke-width="2" stroke-linecap="round" />`;
            if (ann.kind === 'hline') return `<line x1="0" y1="${toY(ann.y)}" x2="${width}" y2="${toY(ann.y)}" stroke="#f59e0b" stroke-width="2" stroke-dasharray="6 4" />`;
            if (ann.kind === 'vline') return `<line x1="${toX(ann.x)}" y1="0" x2="${toX(ann.x)}" y2="${height}" stroke="#60a5fa" stroke-width="2" stroke-dasharray="6 4" />`;
            if (ann.kind === 'rect') {
                const x = Math.min(ann.x1, ann.x2);
                const y = Math.min(ann.y1, ann.y2);
                const w = Math.abs(ann.x2 - ann.x1);
                const h = Math.abs(ann.y2 - ann.y1);
                return `<rect x="${toX(x)}" y="${toY(y)}" width="${Math.max(1, toX(w))}" height="${Math.max(1, toY(h))}" fill="rgba(168,85,247,0.12)" stroke="#c084fc" stroke-width="2" />`;
            }
            if (ann.kind === 'fib') {
                const left = Math.min(ann.x1, ann.x2);
                const right = Math.max(ann.x1, ann.x2);
                const top = Math.min(ann.y1, ann.y2);
                const bottom = Math.max(ann.y1, ann.y2);
                return FIB_LEVELS.map((lv) => {
                    const yy = top + (bottom - top) * lv;
                    return `<line x1="${toX(left)}" y1="${toY(yy)}" x2="${toX(right)}" y2="${toY(yy)}" stroke="#34d399" stroke-width="1.5" /><text x="${toX(right) + 4}" y="${toY(yy) - 3}" font-size="10" fill="#86efac">${lv.toFixed(3)}</text>`;
                }).join('');
            }
            return `<text x="${toX(ann.x)}" y="${toY(ann.y)}" fill="#f8fafc" font-size="12" font-family="JetBrains Mono, monospace">${ann.text.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</text>`;
        }).join('');

        return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${parts}</svg>`;
    };

    const exportPng = async () => {
        const stage = chartStageRef.current;
        if (!stage) return;
        const width = Math.max(1, Math.floor(stage.clientWidth));
        const height = Math.max(1, Math.floor(stage.clientHeight));

        const dpr = Math.max(1, window.devicePixelRatio || 1);
        const outCanvas = document.createElement('canvas');
        outCanvas.width = Math.floor(width * dpr);
        outCanvas.height = Math.floor(height * dpr);
        const ctx = outCanvas.getContext('2d');
        if (!ctx) return;

        ctx.scale(dpr, dpr);
        ctx.fillStyle = '#0f1724';
        ctx.fillRect(0, 0, width, height);

        const chartCanvases = Array.from(stage.querySelectorAll('canvas'));
        chartCanvases.forEach((canvas) => {
            try {
                ctx.drawImage(canvas, 0, 0, width, height);
            } catch {
                // Ignore draw failures for secure canvas.
            }
        });

        if (annotations.length > 0) {
            const overlayBlob = new Blob([overlaySvgMarkup(width, height)], { type: 'image/svg+xml;charset=utf-8' });
            const overlayUrl = URL.createObjectURL(overlayBlob);
            await new Promise<void>((resolve) => {
                const img = new Image();
                img.onload = () => {
                    ctx.drawImage(img, 0, 0, width, height);
                    URL.revokeObjectURL(overlayUrl);
                    resolve();
                };
                img.onerror = () => {
                    URL.revokeObjectURL(overlayUrl);
                    resolve();
                };
                img.src = overlayUrl;
            });
        }

        const link = document.createElement('a');
        link.href = outCanvas.toDataURL('image/png');
        link.download = `${symbol.replace('/', '_')}_${timeframe}_chart_${Date.now()}.png`;
        link.click();
    };

    const exportSvg = () => {
        const stage = chartStageRef.current;
        if (!stage) return;
        const width = Math.max(1, Math.floor(stage.clientWidth));
        const height = Math.max(1, Math.floor(stage.clientHeight));

        const chartCanvas = stage.querySelector('canvas');
        const rasterDataUrl = chartCanvas ? chartCanvas.toDataURL('image/png') : null;
        const overlay = overlaySvgMarkup(width, height)
            .replace('<svg xmlns="http://www.w3.org/2000/svg"', '<g')
            .replace('</svg>', '</g>');

        const svg = [
            `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
            '<rect width="100%" height="100%" fill="#0f1724" />',
            rasterDataUrl ? `<image href="${rasterDataUrl}" x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="none" />` : '',
            overlay,
            '</svg>',
        ].join('');

        const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${symbol.replace('/', '_')}_${timeframe}_chart_${Date.now()}.svg`;
        link.click();
        URL.revokeObjectURL(url);
    };

    const formatPrice = (value: number) => {
        if (!Number.isFinite(value)) return '-';
        if (value >= 1000) return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        if (value >= 100) return value.toFixed(3);
        if (value >= 1) return value.toFixed(4);
        if (value >= 0.01) return value.toFixed(6);
        return value.toFixed(8);
    };

    const movingAverages = useMemo(() => {
        if (candles.length === 0) return { ma20: [], ma50: [] };
        const prices = candles.map((c) => c.close);
        const calculateMA = (period: number) => prices.map((_, i) => i < period - 1 ? null : prices.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0) / period);
        return { ma20: calculateMA(20), ma50: calculateMA(50) };
    }, [candles]);

    const lastCandle = candles[candles.length - 1];
    const toTimestampMs = (candle: Candle) => {
        if (typeof candle.timestamp === 'number') return candle.timestamp;
        if (typeof candle.timestamp === 'string') {
            const parsed = Date.parse(candle.timestamp);
            if (Number.isFinite(parsed)) return parsed;
        }
        if (typeof candle.time === 'number') return candle.time * 1000;
        return 0;
    };

    const lastTime = lastCandle ? toTimestampMs(lastCandle) : 0;
    const candles24h = useMemo(() => candles.filter(c => {
        const t = toTimestampMs(c);
        if (!t || !lastTime) return false;
        return lastTime - t <= 24 * 60 * 60 * 1000;
    }), [candles, lastTime]);

    const statsCandles = candles24h.length > 0 ? candles24h : (lastCandle ? [lastCandle] : []);
    const high24h = statsCandles.length > 0 ? Math.max(...statsCandles.map(c => c.high)) : 0;
    const low24h = statsCandles.length > 0 ? Math.min(...statsCandles.map(c => c.low)) : 0;
    const avgVol24h = statsCandles.length > 0 ? statsCandles.reduce((a, c) => a + c.volume, 0) / statsCandles.length : 0;
    const volatility24h = lastCandle && lastCandle.close > 0 ? ((high24h - low24h) / lastCandle.close) * 100 : 0;

    const renderAnnotation = (ann: Annotation) => {
        const selected = ann.id === selectedId;
        if (ann.kind === 'trend') {
            return (
                <g key={ann.id}>
                    <line x1={`${ann.x1 * 100}%`} y1={`${ann.y1 * 100}%`} x2={`${ann.x2 * 100}%`} y2={`${ann.y2 * 100}%`} stroke={selected ? '#fb7185' : '#facc15'} strokeWidth={selected ? 3 : 2} strokeLinecap="round" />
                    {selected && (
                        <>
                            <circle cx={`${ann.x1 * 100}%`} cy={`${ann.y1 * 100}%`} r="5" fill="#0b1220" stroke="#fb7185" strokeWidth="2" onPointerDown={(e) => onHandlePointerDown(e, ann.id, 'start')} />
                            <circle cx={`${ann.x2 * 100}%`} cy={`${ann.y2 * 100}%`} r="5" fill="#0b1220" stroke="#fb7185" strokeWidth="2" onPointerDown={(e) => onHandlePointerDown(e, ann.id, 'end')} />
                        </>
                    )}
                </g>
            );
        }
        if (ann.kind === 'hline') {
            return (
                <g key={ann.id}>
                    <line x1="0%" y1={`${ann.y * 100}%`} x2="100%" y2={`${ann.y * 100}%`} stroke={selected ? '#fb7185' : '#f59e0b'} strokeWidth={selected ? 3 : 2} strokeDasharray="6 4" />
                    {selected && <circle cx="98%" cy={`${ann.y * 100}%`} r="5" fill="#0b1220" stroke="#fb7185" strokeWidth="2" onPointerDown={(e) => onHandlePointerDown(e, ann.id, 'line')} />}
                </g>
            );
        }
        if (ann.kind === 'vline') {
            return (
                <g key={ann.id}>
                    <line x1={`${ann.x * 100}%`} y1="0%" x2={`${ann.x * 100}%`} y2="100%" stroke={selected ? '#fb7185' : '#60a5fa'} strokeWidth={selected ? 3 : 2} strokeDasharray="6 4" />
                    {selected && <circle cx={`${ann.x * 100}%`} cy="2%" r="5" fill="#0b1220" stroke="#fb7185" strokeWidth="2" onPointerDown={(e) => onHandlePointerDown(e, ann.id, 'line')} />}
                </g>
            );
        }
        if (ann.kind === 'rect') {
            const x = Math.min(ann.x1, ann.x2);
            const y = Math.min(ann.y1, ann.y2);
            const w = Math.abs(ann.x2 - ann.x1);
            const h = Math.abs(ann.y2 - ann.y1);
            return (
                <g key={ann.id}>
                    <rect x={`${x * 100}%`} y={`${y * 100}%`} width={`${w * 100}%`} height={`${h * 100}%`} fill={selected ? 'rgba(251,113,133,0.14)' : 'rgba(168,85,247,0.12)'} stroke={selected ? '#fb7185' : '#c084fc'} strokeWidth={selected ? 3 : 2} />
                    {selected && (
                        <>
                            <circle cx={`${ann.x1 * 100}%`} cy={`${ann.y1 * 100}%`} r="4.5" fill="#0b1220" stroke="#fb7185" strokeWidth="2" onPointerDown={(e) => onHandlePointerDown(e, ann.id, 'tl')} />
                            <circle cx={`${ann.x2 * 100}%`} cy={`${ann.y1 * 100}%`} r="4.5" fill="#0b1220" stroke="#fb7185" strokeWidth="2" onPointerDown={(e) => onHandlePointerDown(e, ann.id, 'tr')} />
                            <circle cx={`${ann.x1 * 100}%`} cy={`${ann.y2 * 100}%`} r="4.5" fill="#0b1220" stroke="#fb7185" strokeWidth="2" onPointerDown={(e) => onHandlePointerDown(e, ann.id, 'bl')} />
                            <circle cx={`${ann.x2 * 100}%`} cy={`${ann.y2 * 100}%`} r="4.5" fill="#0b1220" stroke="#fb7185" strokeWidth="2" onPointerDown={(e) => onHandlePointerDown(e, ann.id, 'br')} />
                        </>
                    )}
                </g>
            );
        }
        if (ann.kind === 'fib') {
            const left = Math.min(ann.x1, ann.x2);
            const right = Math.max(ann.x1, ann.x2);
            const top = Math.min(ann.y1, ann.y2);
            const bottom = Math.max(ann.y1, ann.y2);
            return (
                <g key={ann.id}>
                    {FIB_LEVELS.map((lv) => {
                        const yy = top + (bottom - top) * lv;
                        return (
                            <g key={`${ann.id}_${lv}`}>
                                <line x1={`${left * 100}%`} y1={`${yy * 100}%`} x2={`${right * 100}%`} y2={`${yy * 100}%`} stroke={selected ? '#fb7185' : '#34d399'} strokeWidth={selected ? 2.4 : 1.6} />
                                <text x={`${Math.min(99.2, right * 100 + 0.3)}%`} y={`${Math.max(1.5, yy * 100 - 0.6)}%`} fill={selected ? '#fecdd3' : '#86efac'} fontSize="10" fontFamily="JetBrains Mono, monospace">{lv.toFixed(3)}</text>
                            </g>
                        );
                    })}
                    {selected && (
                        <>
                            <circle cx={`${ann.x1 * 100}%`} cy={`${ann.y1 * 100}%`} r="5" fill="#0b1220" stroke="#fb7185" strokeWidth="2" onPointerDown={(e) => onHandlePointerDown(e, ann.id, 'start')} />
                            <circle cx={`${ann.x2 * 100}%`} cy={`${ann.y2 * 100}%`} r="5" fill="#0b1220" stroke="#fb7185" strokeWidth="2" onPointerDown={(e) => onHandlePointerDown(e, ann.id, 'end')} />
                        </>
                    )}
                </g>
            );
        }
        return (
            <g key={ann.id}>
                <text
                    x={`${ann.x * 100}%`}
                    y={`${ann.y * 100}%`}
                    fill={selected ? '#fecdd3' : '#f8fafc'}
                    fontSize="12"
                    fontFamily="JetBrains Mono, monospace"
                    onDoubleClick={() => onTextDoubleClick(ann)}
                >
                    {ann.text}
                </text>
                {selected && <circle cx={`${ann.x * 100}%`} cy={`${ann.y * 100}%`} r="5" fill="#0b1220" stroke="#fb7185" strokeWidth="2" onPointerDown={(e) => onHandlePointerDown(e, ann.id, 'text')} />}
            </g>
        );
    };

    const toolButtonStyle = (active: boolean, color: string) => ({
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '6px 10px',
        borderRadius: '8px',
        border: active ? `1px solid ${color}` : '1px solid rgba(255,255,255,0.14)',
        background: active ? `${color}2e` : 'rgba(255,255,255,0.04)',
        color: active ? '#ffffff' : 'rgba(255,255,255,0.85)',
        cursor: 'pointer',
        fontSize: '0.78rem',
    } as const);

    return (
        <div className={styles.card}>
            <div className={styles.cardHeader}>
                <div className={styles.chartTitleSection}>
                    <span className={styles.cardTitle}>Price Chart</span>
                    <div className={styles.liveIndicator} style={{ opacity: candles[candles.length - 1]?.isLive ? 1 : 0.5 }}>
                        <span className={styles.liveDot} />
                        {candles[candles.length - 1]?.isLive ? 'LIVE' : 'CACHED'}
                    </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <button type="button" onClick={() => setActiveTool(activeTool === 'select' ? 'none' : 'select')} style={toolButtonStyle(activeTool === 'select', '#7c3aed')} title="Select + move objects"><Move size={14} />Select</button>
                    <button type="button" onClick={() => setActiveTool(activeTool === 'trend' ? 'none' : 'trend')} style={toolButtonStyle(activeTool === 'trend', '#f59e0b')} title="Trend line"><PenSquare size={14} />Trend</button>
                    <button type="button" onClick={() => setActiveTool(activeTool === 'hline' ? 'none' : 'hline')} style={toolButtonStyle(activeTool === 'hline', '#ea580c')} title="Horizontal line">H-Line</button>
                    <button type="button" onClick={() => setActiveTool(activeTool === 'vline' ? 'none' : 'vline')} style={toolButtonStyle(activeTool === 'vline', '#2563eb')} title="Vertical line">V-Line</button>
                    <button type="button" onClick={() => setActiveTool(activeTool === 'rect' ? 'none' : 'rect')} style={toolButtonStyle(activeTool === 'rect', '#a855f7')} title="Rectangle zone"><RectangleHorizontal size={14} />Rect</button>
                    <button type="button" onClick={() => setActiveTool(activeTool === 'fib' ? 'none' : 'fib')} style={toolButtonStyle(activeTool === 'fib', '#059669')} title="Fibonacci"><Waves size={14} />Fib</button>
                    <button type="button" onClick={() => setActiveTool(activeTool === 'text' ? 'none' : 'text')} style={toolButtonStyle(activeTool === 'text', '#e11d48')} title="Text"><Type size={14} />Text</button>

                    <button type="button" onClick={undo} disabled={undoStack.length === 0} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.14)', background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.85)', opacity: undoStack.length === 0 ? 0.45 : 1, cursor: undoStack.length === 0 ? 'not-allowed' : 'pointer' }} title="Undo"><Undo2 size={14} /></button>
                    <button type="button" onClick={redo} disabled={redoStack.length === 0} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.14)', background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.85)', opacity: redoStack.length === 0 ? 0.45 : 1, cursor: redoStack.length === 0 ? 'not-allowed' : 'pointer' }} title="Redo"><Redo2 size={14} /></button>
                    <button type="button" onClick={() => { startInteraction(); setAnnotations([]); setSelectedId(null); commitInteraction(); }} disabled={annotations.length === 0} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.14)', background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.85)', opacity: annotations.length === 0 ? 0.45 : 1, cursor: annotations.length === 0 ? 'not-allowed' : 'pointer' }} title="Clear"><Trash2 size={14} /></button>

                    <select
                        value={snapMode}
                        onChange={(e) => setSnapMode(e.target.value as SnapMode)}
                        title="Snap mode"
                        style={{
                            padding: '6px 8px',
                            borderRadius: '8px',
                            border: '1px solid rgba(255,255,255,0.2)',
                            background: 'rgba(8,145,178,0.18)',
                            color: '#e0f2fe',
                            fontSize: '0.78rem',
                        }}
                    >
                        <option value="off">Snap: Off</option>
                        <option value="ohlc">Snap: OHLC</option>
                        <option value="close">Snap: Close</option>
                        <option value="highlow">Snap: High/Low</option>
                        <option value="custom">Snap: Custom Price</option>
                    </select>
                    {snapMode === 'custom' && (
                        <input
                            type="number"
                            step="0.000001"
                            value={customSnapPrice}
                            onChange={(e) => setCustomSnapPrice(e.target.value)}
                            title="Custom snap price"
                            style={{
                                width: '120px',
                                padding: '6px 8px',
                                borderRadius: '8px',
                                border: '1px solid rgba(255,255,255,0.2)',
                                background: 'rgba(15,23,36,0.9)',
                                color: '#f8fafc',
                                fontSize: '0.78rem',
                            }}
                        />
                    )}
                    <button type="button" onClick={exportPng} style={{ ...toolButtonStyle(false, '#2563eb'), border: '1px solid rgba(59,130,246,0.6)', background: 'rgba(59,130,246,0.18)' }} title="Export PNG"><Download size={14} />PNG</button>
                    <button type="button" onClick={exportSvg} style={{ ...toolButtonStyle(false, '#059669'), border: '1px solid rgba(16,185,129,0.6)', background: 'rgba(16,185,129,0.18)' }} title="Export SVG"><Download size={14} />SVG</button>
                </div>
            </div>

            {loading || candles.length === 0 ? (
                <div className={styles.chartContainer}>
                    <div className={styles.emptyState}>
                        <BarChart3 size={32} className={styles.emptyIcon} />
                        <span>{loading ? 'Loading real-time data…' : 'No market data available yet'}</span>
                    </div>
                </div>
            ) : (
                <>
                    <div className={styles.chartContainer} style={{ minHeight: '500px', position: 'relative' }} ref={chartStageRef}>
                        <ChartRenderer
                            candles={candles}
                            symbol={symbol}
                            showVolume={showVolume}
                            showMA={showMA}
                            movingAverages={movingAverages}
                            onHoverPrice={setHoveredPrice}
                            onHoverTime={setHoveredTime}
                        />

                        <svg
                            ref={svgRef}
                            onPointerDown={onPointerDown}
                            onPointerMove={onPointerMove}
                            onPointerUp={onPointerUp}
                            onPointerCancel={onPointerUp}
                            style={{
                                position: 'absolute',
                                inset: 0,
                                width: '100%',
                                height: '100%',
                                zIndex: 8,
                                pointerEvents: activeTool !== 'none' ? 'auto' : 'none',
                                cursor: activeTool === 'select' ? 'grab' : activeTool !== 'none' ? 'crosshair' : 'default',
                            }}
                        >
                            {annotations.map(renderAnnotation)}
                        </svg>

                        {activeTool !== 'none' && (
                            <div style={{ position: 'absolute', left: '10px', top: '10px', zIndex: 9, background: 'rgba(7, 12, 20, 0.72)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '8px', padding: '6px 10px', fontSize: '0.72rem', color: 'rgba(255,255,255,0.86)', pointerEvents: 'none' }}>
                                {activeTool === 'select' ? 'Select/move: click and drag an object, Delete to remove' : 'Draw: click-drag. Snap OHLC is configurable.'}
                            </div>
                        )}

                        {hoveredPrice != null && (
                            <div style={{ position: 'absolute', top: '10px', right: '10px', background: 'rgba(0, 0, 0, 0.85)', padding: '8px 12px', borderRadius: '6px', fontSize: '0.85rem', fontFamily: "'JetBrains Mono', monospace", border: '1px solid rgba(0, 255, 135, 0.3)', pointerEvents: 'none' }}>
                                <div style={{ color: '#00ff87', fontWeight: '600' }}>${formatPrice(hoveredPrice)}</div>
                                <div style={{ color: 'rgba(255, 255, 255, 0.6)', fontSize: '0.75rem' }}>{hoveredTime}</div>
                            </div>
                        )}

                        {textEditor && (
                            <div style={{ position: 'absolute', inset: 0, zIndex: 12, background: 'rgba(2,6,23,0.58)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <div style={{ width: 'min(520px, calc(100% - 24px))', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.14)', background: 'rgba(10,15,28,0.96)', boxShadow: '0 16px 40px rgba(2,6,23,0.55)', padding: '14px' }}>
                                    <div style={{ marginBottom: '8px', fontSize: '0.78rem', letterSpacing: '0.04em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.62)', fontWeight: 700 }}>Text annotation</div>
                                    <input
                                        ref={textInputRef}
                                        value={textDraft}
                                        onChange={(e) => setTextDraft(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                submitTextEditor();
                                            }
                                            if (e.key === 'Escape') {
                                                e.preventDefault();
                                                setTextEditor(null);
                                            }
                                        }}
                                        placeholder="Note"
                                        style={{ width: '100%', height: '38px', borderRadius: '8px', border: '1px solid rgba(125,211,252,0.55)', background: 'rgba(15,23,42,0.94)', color: '#e2e8f0', padding: '0 12px', fontSize: '0.88rem', outline: 'none' }}
                                    />
                                    <div style={{ marginTop: '10px', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                                        <button type="button" onClick={() => setTextEditor(null)} style={{ height: '32px', padding: '0 12px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.16)', background: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.84)', fontSize: '0.8rem', cursor: 'pointer' }}>Cancel</button>
                                        <button type="button" onClick={submitTextEditor} style={{ height: '32px', padding: '0 12px', borderRadius: '8px', border: '1px solid rgba(56,189,248,0.55)', background: 'rgba(56,189,248,0.2)', color: '#e0f2fe', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}>Save</button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', padding: '12px 0', borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
                        <div style={{ textAlign: 'center', fontSize: '0.8rem' }}><p style={{ opacity: 0.6, margin: 0 }}>24h High</p><p style={{ fontFamily: "'JetBrains Mono'", fontWeight: '600', margin: 0 }}>${formatPrice(high24h)}</p></div>
                        <div style={{ textAlign: 'center', fontSize: '0.8rem' }}><p style={{ opacity: 0.6, margin: 0 }}>24h Low</p><p style={{ fontFamily: "'JetBrains Mono'", fontWeight: '600', margin: 0 }}>${formatPrice(low24h)}</p></div>
                        <div style={{ textAlign: 'center', fontSize: '0.8rem' }}><p style={{ opacity: 0.6, margin: 0 }}>Avg Volume</p><p style={{ fontFamily: "'JetBrains Mono'", fontWeight: '600', margin: 0 }}>{(avgVol24h / 1e6).toFixed(1)}M</p></div>
                        <div style={{ textAlign: 'center', fontSize: '0.8rem' }}><p style={{ opacity: 0.6, margin: 0 }}>Volatility</p><p style={{ fontFamily: "'JetBrains Mono'", fontWeight: '600', margin: 0 }}>{volatility24h.toFixed(2)}%</p></div>
                    </div>
                </>
            )}
        </div>
    );
}
