export interface RemoveBgOptions {
  /** Tolerance 10..90 (default 36) */
  tolerance: number;
  /** Soft edge feather 0..10 (default 2) */
  feather: number;
  /** Also clear enclosed background holes matching border palette */
  removeInnerHoles?: boolean;
}

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

function colorDistance(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const rMean = (r1 + r2) * 0.5;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  const weightR = 2 + rMean / 256;
  const weightG = 4;
  const weightB = 2 + (255 - rMean) / 256;
  return Math.sqrt(weightR * dr * dr + weightG * dg * dg + weightB * db * db) / 3;
}

function extractBorderPalette(
  data: Uint8ClampedArray,
  width: number,
  height: number
): RgbColor[] {
  const samples: RgbColor[] = [];
  const stepX = Math.max(1, Math.floor(width / 48));
  const stepY = Math.max(1, Math.floor(height / 48));
  const margin = Math.max(2, Math.floor(Math.min(width, height) * 0.015));

  const pushPixel = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    if (data[idx + 3] < 20) return;
    samples.push({
      r: data[idx],
      g: data[idx + 1],
      b: data[idx + 2],
    });
  };

  for (let x = 0; x < width; x += stepX) {
    pushPixel(x, 0);
    pushPixel(x, Math.min(height - 1, margin));
    pushPixel(x, height - 1);
    pushPixel(x, Math.max(0, height - 1 - margin));
  }
  for (let y = 0; y < height; y += stepY) {
    pushPixel(0, y);
    pushPixel(Math.min(width - 1, margin), y);
    pushPixel(width - 1, y);
    pushPixel(Math.max(0, width - 1 - margin), y);
  }

  if (samples.length === 0) {
    return [{ r: 255, g: 255, b: 255 }];
  }

  // Greedy clustering into up to 8 dominant border clusters
  const clusters: Array<{ r: number; g: number; b: number; count: number }> = [];
  const clusterThreshold = 22;

  for (const s of samples) {
    let matched: { r: number; g: number; b: number; count: number } | null = null;
    let bestDist = Infinity;
    for (const c of clusters) {
      const d = colorDistance(s.r, s.g, s.b, c.r, c.g, c.b);
      if (d < clusterThreshold && d < bestDist) {
        bestDist = d;
        matched = c;
      }
    }
    if (matched) {
      const n = matched.count + 1;
      matched.r = (matched.r * matched.count + s.r) / n;
      matched.g = (matched.g * matched.count + s.g) / n;
      matched.b = (matched.b * matched.count + s.b) / n;
      matched.count = n;
    } else if (clusters.length < 10) {
      clusters.push({ r: s.r, g: s.g, b: s.b, count: 1 });
    }
  }

  clusters.sort((a, b) => b.count - a.count);
  return clusters.slice(0, 6).map(({ r, g, b }) => ({ r, g, b }));
}

function minPaletteDistance(
  r: number,
  g: number,
  b: number,
  palette: RgbColor[]
): number {
  let best = Infinity;
  for (let i = 0; i < palette.length; i += 1) {
    const p = palette[i];
    const d = colorDistance(r, g, b, p.r, p.g, p.b);
    if (d < best) best = d;
  }
  return best;
}

export function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Gagal membaca file gambar.'));
    };
    img.src = url;
  });
}

export function loadImageFromUrl(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar.'));
    img.src = src;
  });
}

export function createScaledCanvasFromImage(
  img: HTMLImageElement,
  maxEdge = 1100
): HTMLCanvasElement {
  const natW = img.naturalWidth || img.width || 1;
  const natH = img.naturalHeight || img.height || 1;
  const scale = Math.min(1, maxEdge / Math.max(natW, natH));
  const w = Math.max(1, Math.round(natW * scale));
  const h = Math.max(1, Math.round(natH * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.drawImage(img, 0, 0, w, h);
  }
  return canvas;
}

/**
 * Smart edge-seeded background removal with soft alpha edge feathering.
 * Works purely client-side without external model downloads.
 */
export function removeImageBackground(
  sourceCanvas: HTMLCanvasElement,
  options: RemoveBgOptions
): HTMLCanvasElement {
  const width = sourceCanvas.width;
  const height = sourceCanvas.height;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = width;
  outCanvas.height = height;

  const srcCtx = sourceCanvas.getContext('2d', { willReadFrequently: true });
  const outCtx = outCanvas.getContext('2d', { willReadFrequently: true });
  if (!srcCtx || !outCtx) return outCanvas;

  const imgData = srcCtx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const totalPixels = width * height;

  const palette = extractBorderPalette(data, width, height);
  const hardThreshold = Math.max(6, options.tolerance * 1.05);
  const softRange = Math.max(8, 10 + options.feather * 4.5);
  const softThreshold = hardThreshold + softRange;

  // Distance map & local neighbor consistency for flood fill
  const distMap = new Float32Array(totalPixels);
  for (let i = 0; i < totalPixels; i += 1) {
    const pIdx = i * 4;
    if (data[pIdx + 3] <= 10) {
      distMap[i] = 0;
    } else {
      distMap[i] = minPaletteDistance(data[pIdx], data[pIdx + 1], data[pIdx + 2], palette);
    }
  }

  // Flood fill from all edges through background-like pixels
  const visited = new Uint8Array(totalPixels);
  const isBgFlooded = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  const enqueueIfBg = (idx: number) => {
    if (visited[idx]) return;
    visited[idx] = 1;
    if (distMap[idx] <= softThreshold) {
      isBgFlooded[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x += 1) {
    enqueueIfBg(x);
    enqueueIfBg((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y += 1) {
    enqueueIfBg(y * width);
    enqueueIfBg(y * width + (width - 1));
  }

  while (head < tail) {
    const curr = queue[head++];
    const cx = curr % width;
    const cy = (curr - cx) / width;

    const cIdx = curr * 4;
    const cr = data[cIdx];
    const cg = data[cIdx + 1];
    const cb = data[cIdx + 2];

    const tryNeighbor = (nx: number, ny: number) => {
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) return;
      const nPixel = ny * width + nx;
      if (visited[nPixel]) return;

      const dBorder = distMap[nPixel];
      const nIdx = nPixel * 4;
      const dStep = colorDistance(cr, cg, cb, data[nIdx], data[nIdx + 1], data[nIdx + 2]);

      // Allow traversal if close to border palette OR smooth gradient continuation from current bg pixel
      if (dBorder <= softThreshold || (dBorder <= softThreshold * 1.3 && dStep <= 10)) {
        visited[nPixel] = 1;
        isBgFlooded[nPixel] = 1;
        queue[tail++] = nPixel;
      }
    };

    tryNeighbor(cx - 1, cy);
    tryNeighbor(cx + 1, cy);
    tryNeighbor(cx, cy - 1);
    tryNeighbor(cx, cy + 1);
  }

  // Optional pass to clear enclosed background pockets (e.g. between arm & waist)
  if (options.removeInnerHoles !== false) {
    const strictHoleLimit = hardThreshold * 0.72;
    for (let i = 0; i < totalPixels; i += 1) {
      if (!isBgFlooded[i] && distMap[i] <= strictHoleLimit) {
        isBgFlooded[i] = 1;
      }
    }
  }

  // Compute alpha matte
  const alphaBuffer = new Uint8ClampedArray(totalPixels);
  for (let i = 0; i < totalPixels; i += 1) {
    const origAlpha = data[i * 4 + 3];
    if (!isBgFlooded[i]) {
      alphaBuffer[i] = origAlpha;
      continue;
    }

    const d = distMap[i];
    if (d <= hardThreshold) {
      alphaBuffer[i] = 0;
    } else if (d < softThreshold) {
      const ratio = (d - hardThreshold) / (softThreshold - hardThreshold);
      const smooth = ratio * ratio * (3 - 2 * ratio);
      alphaBuffer[i] = Math.round(origAlpha * smooth);
    } else {
      alphaBuffer[i] = Math.round(origAlpha * 0.65);
    }
  }

  // Light boundary alpha smoothing when feather > 0 to eliminate jagged cutout edges
  if (options.feather > 0) {
    const smoothed = new Uint8ClampedArray(alphaBuffer);
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        const idx = y * width + x;
        const a = alphaBuffer[idx];
        if (a > 0 && a < 250) {
          const sum =
            alphaBuffer[idx - 1] +
            alphaBuffer[idx + 1] +
            alphaBuffer[idx - width] +
            alphaBuffer[idx + width] +
            a * 2;
          smoothed[idx] = Math.round(sum / 6);
        }
      }
    }
    for (let i = 0; i < totalPixels; i += 1) {
      data[i * 4 + 3] = smoothed[i];
    }
  } else {
    for (let i = 0; i < totalPixels; i += 1) {
      data[i * 4 + 3] = alphaBuffer[i];
    }
  }

  outCtx.putImageData(imgData, 0, 0);
  return outCanvas;
}
