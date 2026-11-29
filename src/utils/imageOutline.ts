import { RedactionBlock } from '../types';

/**
 * Bakes redaction/shading blocks directly onto an image canvas and returns a Data URL.
 */
export async function applyRedactionsToImage(imageUrl: string, redactionBlocks: RedactionBlock[] = []): Promise<string> {
  if (!imageUrl) return '';
  if (!redactionBlocks || redactionBlocks.length === 0) return imageUrl;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const w = img.naturalWidth || img.width || 800;
        const h = img.naturalHeight || img.height || 800;
        canvas.width = w;
        canvas.height = h;

        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(imageUrl);

        ctx.drawImage(img, 0, 0, w, h);

        // Draw redaction blocks onto image canvas
        redactionBlocks.forEach((b) => {
          ctx.fillStyle = b.color || '#ffffff';
          ctx.fillRect(
            (b.x / 100) * w,
            (b.y / 100) * h,
            (b.width / 100) * w,
            (b.height / 100) * h
          );
        });

        resolve(canvas.toDataURL('image/png'));
      } catch (e) {
        console.warn('Failed to bake redactions to image:', e);
        resolve(imageUrl);
      }
    };

    img.onerror = () => resolve(imageUrl);
    img.src = imageUrl;
  });
}

/** How a coloring page should treat its artwork. */
export type OutlineMode = 'clean' | 'bold' | 'none';

export interface LineArtOptions {
  mode?: OutlineMode;
  /** 5 = very fine lines, 100 = stronger lines. Default 40. */
  threshold?: number;
  redactionBlocks?: RedactionBlock[];
  /** Longest edge used for processing, keeps big photos fast. Default 1600. */
  maxEdge?: number;
}

function loadImage(imageUrl: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = imageUrl;
  });
}

function boxBlur(src: Float32Array, w: number, h: number, radius: number): Float32Array {
  // Separable box blur, keeps edges soft enough for stable adaptive thresholding.
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  const win = radius * 2 + 1;

  for (let y = 0; y < h; y++) {
    let sum = 0;
    const row = y * w;
    for (let x = -radius; x <= radius; x++) {
      sum += src[row + Math.min(w - 1, Math.max(0, x))];
    }
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum / win;
      const outIdx = Math.min(w - 1, Math.max(0, x - radius));
      const inIdx = Math.min(w - 1, Math.max(0, x + radius + 1));
      sum += src[row + inIdx] - src[row + outIdx];
    }
  }

  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -radius; y <= radius; y++) {
      sum += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    }
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum / win;
      const outIdx = Math.min(h - 1, Math.max(0, y - radius));
      const inIdx = Math.min(h - 1, Math.max(0, y + radius + 1));
      sum += tmp[inIdx * w + x] - tmp[outIdx * w + x];
    }
  }

  return out;
}

/**
 * Turns any artwork into a printable line drawing.
 *
 * - `clean` (default): soft blur + adaptive local threshold, so photos become thin, even
 *   lines instead of big black blobs. This is the mode for "make me a coloring page".
 * - `bold`: same detection, then one dilation pass for thicker preschool-friendly strokes.
 * - `none`: artwork is used exactly as uploaded (already-clean line art stays untouched).
 */
export async function generateLineArt(imageUrl: string, options: LineArtOptions = {}): Promise<string> {
  if (!imageUrl) return '';

  const mode: OutlineMode = options.mode || 'clean';
  const threshold = Math.min(100, Math.max(5, options.threshold ?? 40));
  const redactionBlocks = options.redactionBlocks || [];
  const maxEdge = options.maxEdge ?? 1600;

  const img = await loadImage(imageUrl);
  if (!img) return imageUrl;

  const naturalW = img.naturalWidth || img.width || 800;
  const naturalH = img.naturalHeight || img.height || 800;
  const scale = Math.min(1, maxEdge / Math.max(naturalW, naturalH));
  const w = Math.max(1, Math.round(naturalW * scale));
  const h = Math.max(1, Math.round(naturalH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return imageUrl;

  ctx.drawImage(img, 0, 0, w, h);

  // Redactions are erased before detection, so hidden lines never come back.
  if (redactionBlocks.length > 0) {
    redactionBlocks.forEach((b) => {
      ctx.fillStyle = b.color || '#ffffff';
      ctx.fillRect((b.x / 100) * w, (b.y / 100) * h, (b.width / 100) * w, (b.height / 100) * h);
    });
  }

  if (mode === 'none') {
    try {
      return canvas.toDataURL('image/png');
    } catch {
      return imageUrl;
    }
  }

  try {
    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    // 1. Grayscale (luma)
    const gray = new Float32Array(w * h);
    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      gray[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }

    // 2. Two light blur passes: removes photo texture (skin, fabric, gradients) so only
    //    real shapes survive the threshold.
    const radius = Math.max(2, Math.round(Math.min(w, h) / 180));
    let smooth = boxBlur(gray, w, h, radius);
    smooth = boxBlur(smooth, w, h, radius);

    // 3. Integral image for an O(1) local mean per pixel.
    const integral = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) {
      let rowSum = 0;
      for (let x = 0; x < w; x++) {
        rowSum += smooth[y * w + x];
        integral[(y + 1) * (w + 1) + (x + 1)] = integral[y * (w + 1) + (x + 1)] + rowSum;
      }
    }

    const win = Math.max(9, Math.round(Math.min(w, h) / 12));
    const half = Math.floor(win / 2);
    // Slider matches the UI: 5 = fine detail, 100 = thick bold preschool lines.
    const offset = 20 - (threshold / 100) * 16;
    const minGradient = 12 + (100 - threshold) * 0.16;

    const binary = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - half);
      const y1 = Math.min(h - 1, y + half);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - half);
        const x1 = Math.min(w - 1, x + half);
        const area = (x1 - x0 + 1) * (y1 - y0 + 1);
        const sum =
          integral[(y1 + 1) * (w + 1) + (x1 + 1)] -
          integral[y0 * (w + 1) + (x1 + 1)] -
          integral[(y1 + 1) * (w + 1) + x0] +
          integral[y0 * (w + 1) + x0];
        const localMean = sum / area;

        // Gradient gate: keeps flat photo texture (grass, fabric, skin) from turning into speckles.
        const gx =
          -smooth[(y - 1) * w + (x - 1)] + smooth[(y - 1) * w + (x + 1)] +
          -2 * smooth[y * w + (x - 1)] + 2 * smooth[y * w + (x + 1)] +
          -smooth[(y + 1) * w + (x - 1)] + smooth[(y + 1) * w + (x + 1)];
        const gy =
          -smooth[(y - 1) * w + (x - 1)] - 2 * smooth[(y - 1) * w + x] - smooth[(y - 1) * w + (x + 1)] +
          smooth[(y + 1) * w + (x - 1)] + 2 * smooth[(y + 1) * w + x] + smooth[(y + 1) * w + (x + 1)];
        const grad = Math.sqrt(gx * gx + gy * gy);

        binary[y * w + x] = smooth[y * w + x] < localMean - offset && grad > minGradient ? 1 : 0;
      }
    }

    // 4. Despeckle: label connected blobs and drop the small ones (photo texture, JPEG
    //    dust) so only real shapes survive to print.
    const despeckled = new Uint8Array(w * h);
    const minBlob = Math.max(8, Math.round(w * h * 0.0002));
    const labels = new Int32Array(w * h).fill(-1);
    const sizes: number[] = [];
    const stack = new Int32Array(w * h);

    for (let start = 0; start < w * h; start++) {
      if (!binary[start] || labels[start] !== -1) continue;
      const label = sizes.length;
      let sp = 0;
      let count = 0;
      stack[sp++] = start;
      labels[start] = label;
      while (sp > 0) {
        const idx = stack[--sp];
        count++;
        const x = idx % w;
        const y = (idx - x) / w;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= w || (dx === 0 && dy === 0)) continue;
            const nIdx = ny * w + nx;
            if (binary[nIdx] && labels[nIdx] === -1) {
              labels[nIdx] = label;
              stack[sp++] = nIdx;
            }
          }
        }
      }
      sizes.push(count);
    }

    for (let p = 0; p < w * h; p++) {
      const label = labels[p];
      if (label !== -1 && sizes[label] >= minBlob) despeckled[p] = 1;
    }

    // 5. Bold mode: one dilation pass so small hands can trace the line.
    let lines = despeckled;
    if (mode === 'bold' || threshold >= 65) {
      lines = new Uint8Array(w * h);
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const idx = y * w + x;
          if (
            despeckled[idx] ||
            despeckled[idx - 1] || despeckled[idx + 1] ||
            despeckled[idx - w] || despeckled[idx + w]
          ) {
            lines[idx] = 1;
          }
        }
      }
    }

    const output = ctx.createImageData(w, h);
    const out = output.data;
    for (let p = 0, i = 0; p < w * h; p++, i += 4) {
      const v = lines[p] ? 0 : 255;
      out[i] = v;
      out[i + 1] = v;
      out[i + 2] = v;
      out[i + 3] = 255;
    }

    ctx.putImageData(output, 0, 0);
    return canvas.toDataURL('image/png');
  } catch (e) {
    console.warn('Line-art conversion failed (probably a cross-origin image):', e);
    try {
      return canvas.toDataURL('image/png');
    } catch {
      return imageUrl;
    }
  }
}

/**
 * Backwards compatible entry point. Defaults to the clean mode.
 */
export async function generateColoringOutline(
  imageUrl: string,
  threshold = 40,
  redactionBlocks: RedactionBlock[] = [],
  mode: OutlineMode = 'clean'
): Promise<string> {
  return generateLineArt(imageUrl, { mode, threshold, redactionBlocks });
}
