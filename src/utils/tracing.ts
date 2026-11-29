/**
 * Arabic letter tracing (dotted) for print and preview.
 *
 * The old tracing box struck a solid character through with a line, which is not how a
 * handwriting worksheet works. Here the glyph is drawn as an outline and then again as a
 * dashed stroke, so a child traces the dots. Everything is plain inline SVG, which renders
 * the same in the preview and in the PDF/print output.
 */

export interface TracingOptions {
  /** Big letter height in the SVG view box. Default 88. */
  fontSize?: number;
  /** How many dotted copies before the empty practice slot. Default 3. */
  copies?: number;
  /** Colour of the faint guide outline. */
  guideColor?: string;
  /** Colour of the dots the child traces. */
  dotColor?: string;
  /** Draw the dashed baseline under the letters. Default true. */
  showBaseline?: boolean;
  /** Extra class names on the <svg>. */
  className?: string;
}

const ARABIC_FONT_STACK =
  "'Noto Naskh Arabic', 'Traditional Arabic', 'Amiri', 'Segoe UI', 'Arial', 'Tahoma', sans-serif";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Returns an inline `<svg>` string of dotted tracing letters, ready for
 * dangerouslySetInnerHTML or for a print/PDF HTML template.
 */
export function buildTracingSvgMarkup(text: string, options: TracingOptions = {}): string {
  const raw = (text || '').trim() || 'أ';
  const copies = Math.max(1, options.copies ?? 3);
  const slots = copies + 1; // last slot is left empty for the child
  const guideColor = options.guideColor || '#cbd5e1';
  const dotColor = options.dotColor || '#0f172a';
  const showBaseline = options.showBaseline !== false;

  // Long words get a smaller glyph so they still fit their slot.
  const base = options.fontSize ?? 88;
  const fontSize = raw.length <= 2 ? base : Math.max(34, Math.round(base * (2 / raw.length)));

  const width = 600;
  const height = Math.round(fontSize * 1.7);
  const baseline = Math.round(fontSize * 1.24);
  const slotWidth = width / slots;
  const safeText = escapeXml(raw);

  const groups: string[] = [];
  for (let i = 0; i < slots; i++) {
    const cx = Math.round(slotWidth * i + slotWidth / 2);
    // Faint solid outline: where the letter sits.
    groups.push(
      `<text x="${cx}" y="${baseline}" fill="none" stroke="${guideColor}" stroke-width="1.1" font-size="${fontSize}" font-family="${ARABIC_FONT_STACK}" text-anchor="middle" direction="rtl">${safeText}</text>`
    );
    // Dotted stroke on top: the part a child traces. The last slot stays empty.
    if (i < copies) {
      groups.push(
        `<text x="${cx}" y="${baseline}" fill="none" stroke="${dotColor}" stroke-width="1.7" stroke-dasharray="3 5" stroke-linecap="round" font-size="${fontSize}" font-family="${ARABIC_FONT_STACK}" text-anchor="middle" direction="rtl">${safeText}</text>`
      );
    }
  }

  const baselineLine = showBaseline
    ? `<line x1="0" y1="${baseline + Math.round(fontSize * 0.16)}" x2="${width}" y2="${baseline + Math.round(fontSize * 0.16)}" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="7 6" />`
    : '';

  return `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" class="${options.className || ''}" style="width:100%;height:auto;display:block">${baselineLine}${groups.join('')}</svg>`;
}

/** Same drawing as a data URL, for places that need an <img> source. */
export function buildTracingDataUrl(text: string, options: TracingOptions = {}): string {
  const svg = buildTracingSvgMarkup(text, options);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
