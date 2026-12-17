'use client';

import type { PointerEvent as ReactPointerEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { cropImageToBlob, type CropOptions } from '@/lib/image-upload';

type CoverCropperProps = {
  file: File;
  previewUrl: string;
  onCancel: () => void;
  onSkipCrop: () => void;
  onConfirm: (result: { blob: Blob; filename: string; mimeType: string; previewUrl: string }) => void;
};

const ASPECT_PRESETS = [
  { label: '16:9 Cover', value: 16 / 9 },
  { label: '3:2 Wide', value: 3 / 2 },
  { label: '4:3 Classic', value: 4 / 3 },
];

export function CoverCropper({ file, previewUrl, onCancel, onSkipCrop, onConfirm }: CoverCropperProps) {
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [rotation, setRotation] = useState(0);
  const [aspect, setAspect] = useState(16 / 9);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  const dragging = useRef(false);
  const dragStart = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
    setRotation(0);
    setError('');
  }, [file]);

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (processing) return;
    dragging.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStart.current = { x: event.clientX, y: event.clientY, ox: offsetX, oy: offsetY };
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!dragging.current || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const dx = ((event.clientX - dragStart.current.x) / Math.max(1, rect.width)) * -2.2;
    const dy = ((event.clientY - dragStart.current.y) / Math.max(1, rect.height)) * -2.2;
    setOffsetX(Math.max(-1, Math.min(1, dragStart.current.ox + dx)));
    setOffsetY(Math.max(-1, Math.min(1, dragStart.current.oy + dy)));
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (!dragging.current) return;
    dragging.current = false;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // ignore release errors
    }
  }

  async function applyCrop() {
    if (processing) return;
    setProcessing(true);
    setError('');
    try {
      const options: CropOptions = {
        offsetX,
        offsetY,
        zoom,
        rotation,
        aspect,
        maxWidth: 1600,
        quality: 0.92,
      };
      const cropped = await cropImageToBlob(file, options);
      const nextPreviewUrl = URL.createObjectURL(cropped.blob);
      onConfirm({
        blob: cropped.blob,
        filename: cropped.filename,
        mimeType: cropped.mimeType,
        previewUrl: nextPreviewUrl,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not crop this image.');
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div
      className="cropper-box"
      style={{
        marginTop: '0.85rem',
        padding: '0.9rem',
        borderRadius: '14px',
        border: '1px solid rgba(250, 204, 21, 0.35)',
        background: 'rgba(20, 11, 33, 0.92)',
        display: 'grid',
        gap: '0.75rem',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
        <strong style={{ fontSize: '0.88rem', letterSpacing: '0.02em' }}>Crop &amp; position cover</strong>
        <button
          type="button"
          className="btn btn-ghost"
          style={{ padding: '0.25rem 0.6rem', fontSize: '0.78rem' }}
          onClick={() => {
            setZoom(1);
            setOffsetX(0);
            setOffsetY(0);
            setRotation(0);
          }}
        >
          Reset
        </button>
      </div>

      <div
        ref={stageRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        role="application"
        aria-label="Drag to reposition cover image"
        style={{
          position: 'relative',
          width: '100%',
          aspectRatio: String(aspect),
          overflow: 'hidden',
          borderRadius: '10px',
          border: '1px dashed rgba(255,255,255,0.28)',
          background: '#0d0716',
          touchAction: 'none',
          cursor: 'grab',
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={previewUrl}
          alt="Crop preview"
          draggable={false}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: `${50 + offsetX * 50}% ${50 + offsetY * 50}%`,
            transform: `scale(${zoom}) rotate(${rotation}deg)`,
            transformOrigin: 'center center',
            userSelect: 'none',
            pointerEvents: 'none',
          }}
        />
      </div>

      <small style={{ color: 'var(--ink-300)', fontSize: '0.78rem' }}>
        Drag photo to adjust position. Use zoom &amp; rotate below.
      </small>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
        {ASPECT_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className={`btn ${Math.abs(aspect - preset.value) < 0.01 ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '0.3rem 0.65rem', fontSize: '0.76rem' }}
            onClick={() => setAspect(preset.value)}
          >
            {preset.label}
          </button>
        ))}
        <button
          type="button"
          className="btn btn-secondary"
          style={{ padding: '0.3rem 0.65rem', fontSize: '0.76rem' }}
          onClick={() => setRotation((prev) => (prev + 90) % 360)}
        >
          ↻ Rotate 90°
        </button>
      </div>

      <label style={{ display: 'grid', gap: '0.3rem', fontSize: '0.8rem' }}>
        <span>Zoom: {zoom.toFixed(2)}×</span>
        <input
          type="range"
          min={1}
          max={3}
          step={0.05}
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          style={{ width: '100%' }}
        />
      </label>

      {error && <p className="field-error" role="alert" style={{ margin: 0 }}>{error}</p>}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
        <button
          type="button"
          className="btn btn-primary"
          disabled={processing}
          onClick={applyCrop}
          style={{ flex: '1 1 160px' }}
        >
          {processing ? 'Cropping…' : 'Apply crop & upload now'}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={processing}
          onClick={onSkipCrop}
        >
          Upload original
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          disabled={processing}
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
