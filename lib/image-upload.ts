export type UploadProgressInfo = {
  percent: number;
  loaded: number;
  total: number;
  speedBps: number;
  stage: 'preparing' | 'uploading' | 'processing' | 'done';
};

export type CropOptions = {
  /** Normalized pan offset in [-1, 1] relative to available overflow. */
  offsetX: number;
  offsetY: number;
  /** Zoom multiplier >= 1. */
  zoom: number;
  /** Rotation in degrees (0, 90, 180, 270). */
  rotation: number;
  /** Target aspect ratio (width / height). Default 16/9 for cover. */
  aspect: number;
  /** Max output width in pixels. Default 1600 (crisp without bloat). */
  maxWidth?: number;
  /** Output quality (0–1). Default 0.92 (high quality). */
  quality?: number;
};

export const MAX_COVER_UPLOAD_BYTES = 12 * 1024 * 1024;
export const SUPPORTED_SERVER_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/bmp',
  'image/heic',
  'image/heif',
  'image/tiff',
]);

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatSpeed(bps: number): string {
  if (!Number.isFinite(bps) || bps <= 0) return '';
  if (bps < 1024 * 1024) return `${(bps / 1024).toFixed(0)} KB/s`;
  return `${(bps / (1024 * 1024)).toFixed(2)} MB/s`;
}

export function normalizeImageMimeType(file: File): string {
  const raw = (file.type || '').toLowerCase().trim();
  if (raw === 'image/jpg' || raw === 'image/pjpeg') return 'image/jpeg';
  if (raw === 'image/x-png') return 'image/png';
  if (raw === 'image/x-ms-bmp') return 'image/bmp';
  if (raw && SUPPORTED_SERVER_TYPES.has(raw)) return raw;
  const name = (file.name || '').toLowerCase();
  if (name.endsWith('.jpg') || name.endsWith('.jpeg') || name.endsWith('.jfif')) return 'image/jpeg';
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.webp')) return 'image/webp';
  if (name.endsWith('.gif')) return 'image/gif';
  if (name.endsWith('.avif')) return 'image/avif';
  if (name.endsWith('.bmp')) return 'image/bmp';
  if (name.endsWith('.heic')) return 'image/heic';
  if (name.endsWith('.heif')) return 'image/heif';
  if (name.endsWith('.tif') || name.endsWith('.tiff')) return 'image/tiff';
  if (name.endsWith('.svg')) return 'image/svg+xml';
  if (raw.startsWith('image/')) return raw;
  return 'image/jpeg';
}

export function safeUploadFilename(originalName: string, mimeType: string): string {
  const base = (originalName || 'cover')
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 60) || 'cover';
  const ext =
    mimeType === 'image/webp'
      ? 'webp'
      : mimeType === 'image/png'
        ? 'png'
        : mimeType === 'image/gif'
          ? 'gif'
          : mimeType === 'image/avif'
            ? 'avif'
            : mimeType === 'image/bmp'
              ? 'bmp'
              : mimeType === 'image/heic'
                ? 'heic'
                : mimeType === 'image/heif'
                  ? 'heif'
                  : mimeType === 'image/tiff'
                    ? 'tiff'
                    : 'jpg';
  return `${base}.${ext}`;
}

export function isAnyImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  const name = (file.name || '').toLowerCase();
  return /\.(jpe?g|jfif|png|webp|gif|avif|bmp|heic|heif|tiff?|svg|ico)$/i.test(name);
}

/**
 * Loads any browser-supported image into an HTMLImageElement.
 * Materializes bytes into a Blob URL first to avoid Android content:// URI issues.
 */
export async function loadImageElement(file: File): Promise<{ img: HTMLImageElement; objectUrl: string }> {
  const mimeType = normalizeImageMimeType(file);
  const bytes = await file.arrayBuffer();
  const blob = new Blob([bytes], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);

  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve({ img, objectUrl });
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Browser could not decode this image format for cropping. You can still try uploading the original file.'));
    };
    img.src = objectUrl;
  });
}

function exportCanvasBlob(canvas: HTMLCanvasElement, preferredType: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
          return;
        }
        // Fallback to JPEG if WebP encoding isn't supported in this browser
        if (preferredType !== 'image/jpeg') {
          canvas.toBlob(
            (jpgBlob) => {
              if (jpgBlob) resolve(jpgBlob);
              else reject(new Error('Failed to encode cropped image.'));
            },
            'image/jpeg',
            quality,
          );
          return;
        }
        reject(new Error('Failed to encode cropped image.'));
      },
      preferredType,
      quality,
    );
  });
}

/**
 * Renders the cropped, zoomed, rotated cover image onto a high-resolution canvas
 * and exports a crisp WebP (fallback JPEG) Blob without visible quality loss.
 */
export async function cropImageToBlob(
  file: File,
  options: CropOptions,
): Promise<{ blob: Blob; mimeType: string; filename: string; width: number; height: number }> {
  const { img, objectUrl } = await loadImageElement(file);
  try {
    const rotation = ((options.rotation % 360) + 360) % 360;
    const swapped = rotation === 90 || rotation === 270;
    const srcW = swapped ? img.naturalHeight : img.naturalWidth;
    const srcH = swapped ? img.naturalWidth : img.naturalHeight;

    const maxWidth = options.maxWidth ?? 1600;
    const quality = options.quality ?? 0.92;
    const aspect = options.aspect > 0 ? options.aspect : 16 / 9;

    const outW = Math.min(maxWidth, Math.max(640, Math.round(srcW)));
    const outH = Math.round(outW / aspect);

    // Draw rotated source onto an offscreen canvas first
    const rotCanvas = document.createElement('canvas');
    rotCanvas.width = srcW;
    rotCanvas.height = srcH;
    const rotCtx = rotCanvas.getContext('2d');
    if (!rotCtx) throw new Error('Canvas 2D context is unavailable.');
    rotCtx.translate(srcW / 2, srcH / 2);
    rotCtx.rotate((rotation * Math.PI) / 180);
    rotCtx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

    // Compute cover-fit crop window with zoom and pan
    const srcAspect = srcW / srcH;
    let baseCropW = srcW;
    let baseCropH = srcH;
    if (srcAspect > aspect) {
      baseCropW = srcH * aspect;
    } else {
      baseCropH = srcW / aspect;
    }

    const zoom = Math.max(1, options.zoom);
    const cropW = baseCropW / zoom;
    const cropH = baseCropH / zoom;

    const maxOffsetX = Math.max(0, (srcW - cropW) / 2);
    const maxOffsetY = Math.max(0, (srcH - cropH) / 2);

    const centerX = srcW / 2 + Math.max(-1, Math.min(1, options.offsetX)) * maxOffsetX;
    const centerY = srcH / 2 + Math.max(-1, Math.min(1, options.offsetY)) * maxOffsetY;

    const sx = Math.max(0, Math.min(srcW - cropW, centerX - cropW / 2));
    const sy = Math.max(0, Math.min(srcH - cropH, centerY - cropH / 2));

    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) throw new Error('Canvas 2D context is unavailable.');
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = 'high';
    outCtx.drawImage(rotCanvas, sx, sy, cropW, cropH, 0, 0, outW, outH);

    const blob = await exportCanvasBlob(outCanvas, 'image/webp', quality);
    const outType = blob.type || 'image/jpeg';
    return {
      blob,
      mimeType: outType,
      filename: safeUploadFilename(file.name, outType),
      width: outW,
      height: outH,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Prepares ANY image file for upload: materializes bytes into memory (fixing Android content:// issues)
 * and converts exotic browser-readable formats (SVG, BMP, TIFF, HEIC if decodable) to high-quality WebP/JPEG.
 */
export async function prepareFileForUpload(file: File): Promise<{ blob: Blob; filename: string; mimeType: string }> {
  const mimeType = normalizeImageMimeType(file);
  if (SUPPORTED_SERVER_TYPES.has(mimeType) && mimeType !== 'image/svg+xml') {
    const bytes = await file.arrayBuffer();
    const blob = new Blob([bytes], { type: mimeType });
    return { blob, mimeType, filename: safeUploadFilename(file.name, mimeType) };
  }

  // Try converting SVG / exotic formats via canvas to high-quality WebP/JPEG
  const { img, objectUrl } = await loadImageElement(file);
  try {
    const maxDim = 2048;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 1200) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 675) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');
    ctx.drawImage(img, 0, 0, width, height);
    const blob = await exportCanvasBlob(canvas, 'image/webp', 0.92);
    const outType = blob.type || 'image/jpeg';
    return { blob, mimeType: outType, filename: safeUploadFilename(file.name, outType) };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export type UploadTaskHandle = {
  promise: Promise<{ ok: boolean; status: number; payload: { error?: string; coverFileId?: string } }>;
  cancel: () => void;
};

/**
 * Starts an XHR multipart upload with real-time percentage, bytes loaded, speed (B/s),
 * automatic fetch fallback, and clean cancellation support.
 */
export function startCoverUpload(
  blob: Blob,
  filename: string,
  onProgress: (info: UploadProgressInfo) => void,
): UploadTaskHandle {
  let xhrRef: XMLHttpRequest | null = null;
  let cancelled = false;

  const promise = new Promise<{ ok: boolean; status: number; payload: { error?: string; coverFileId?: string } }>((resolve, reject) => {
    const startTime = performance.now();
    const totalBytes = blob.size;
    onProgress({ percent: 1, loaded: 0, total: totalBytes, speedBps: 0, stage: 'uploading' });

    const xhr = new XMLHttpRequest();
    xhrRef = xhr;
    xhr.open('POST', '/api/profile/cover', true);
    xhr.timeout = 90000;

    xhr.upload.onprogress = (event) => {
      if (cancelled) return;
      const total = event.lengthComputable && event.total > 0 ? event.total : totalBytes;
      const loaded = event.loaded;
      const elapsedSec = Math.max(0.05, (performance.now() - startTime) / 1000);
      const speedBps = loaded / elapsedSec;
      const rawPct = total > 0 ? Math.round((loaded / total) * 100) : 0;
      const clamped = Math.min(99, Math.max(1, rawPct));
      onProgress({
        percent: clamped,
        loaded,
        total,
        speedBps,
        stage: clamped >= 99 ? 'processing' : 'uploading',
      });
    };

    xhr.upload.onload = () => {
      if (cancelled) return;
      const elapsedSec = Math.max(0.05, (performance.now() - startTime) / 1000);
      onProgress({
        percent: 99,
        loaded: totalBytes,
        total: totalBytes,
        speedBps: totalBytes / elapsedSec,
        stage: 'processing',
      });
    };

    xhr.onload = () => {
      if (cancelled) return;
      let payload: { error?: string; coverFileId?: string } = {};
      try {
        payload = JSON.parse(xhr.responseText || '{}');
      } catch {
        payload = xhr.status >= 400 ? { error: `Server returned HTTP ${xhr.status}.` } : {};
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress({ percent: 100, loaded: totalBytes, total: totalBytes, speedBps: 0, stage: 'done' });
      }
      resolve({
        ok: xhr.status >= 200 && xhr.status < 300,
        status: xhr.status,
        payload,
      });
    };

    xhr.ontimeout = () => reject(new Error('Upload timed out (90s). Check your connection and try again.'));
    xhr.onabort = () => reject(new Error('Upload cancelled.'));
    xhr.onerror = () => {
      if (cancelled) {
        reject(new Error('Upload cancelled.'));
        return;
      }
      const fallback = new FormData();
      fallback.set('file', blob, filename);
      fetch('/api/profile/cover', { method: 'POST', body: fallback, credentials: 'same-origin' })
        .then(async (res) => {
          const payload = await res.json().catch(() => ({
            error: !res.ok ? `Server returned HTTP ${res.status}.` : undefined,
          }));
          if (res.ok) {
            onProgress({ percent: 100, loaded: totalBytes, total: totalBytes, speedBps: 0, stage: 'done' });
          }
          resolve({ ok: res.ok, status: res.status, payload });
        })
        .catch((err) => {
          reject(
            new Error(
              `Network error while uploading cover image (${err instanceof Error ? err.message : 'connection failed'}).`,
            ),
          );
        });
    };

    const formData = new FormData();
    formData.set('file', blob, filename);
    xhr.send(formData);
  });

  return {
    promise,
    cancel: () => {
      cancelled = true;
      xhrRef?.abort();
    },
  };
}
