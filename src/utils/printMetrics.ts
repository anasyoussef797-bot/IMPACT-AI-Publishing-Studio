/**
 * Single source of truth for page geometry in preview, print and PDF export.
 */
export type PaperPreset = 'A4' | 'A3' | 'Letter';

export interface PrintMetrics {
  paper: PaperPreset;
  widthMm: number;
  heightMm: number;
  marginMm: number;
  fullBleed: boolean;
  pageWpx: number;
  pageHpx: number;
  marginPx: number;
  paddingCss: string;
}

const PAPER_SIZES: Record<PaperPreset, { width: number; height: number }> = {
  A4: { width: 210, height: 297 },
  A3: { width: 297, height: 420 },
  Letter: { width: 215.9, height: 279.4 }
};

export const mmToPx = (mm: number): number => Math.round((mm * 96) / 25.4);

export function getPrintMetrics(metadata?: { paperSize?: string; printMarginMm?: number; fullBleed?: boolean } | null): PrintMetrics {
  const paper: PaperPreset =
    metadata && (metadata.paperSize === 'A3' || metadata.paperSize === 'Letter') ? (metadata.paperSize as PaperPreset) : 'A4';
  const size = PAPER_SIZES[paper];
  const fullBleed = !!(metadata && metadata.fullBleed);
  const rawMargin = metadata && typeof metadata.printMarginMm === 'number' ? metadata.printMarginMm : 12;
  const marginMm = fullBleed ? 0 : Math.max(0, Math.min(25, rawMargin));

  return {
    paper,
    widthMm: size.width,
    heightMm: size.height,
    marginMm,
    fullBleed,
    pageWpx: mmToPx(size.width),
    pageHpx: mmToPx(size.height),
    marginPx: mmToPx(marginMm),
    paddingCss: fullBleed ? '0' : `${marginMm}mm`
  };
}
