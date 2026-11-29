/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type BookType =
  | 'alphabet'
  | 'numbers'
  | 'phonics'
  | 'arabic'
  | 'english'
  | 'french'
  | 'german'
  | 'vocabulary'
  | 'coloring'
  | 'tracing'
  | 'logic'
  | 'math'
  | 'worksheets'
  | 'flashcards'
  | 'teacher_resources';

export type BookLanguage = 'ar' | 'en' | 'fr' | 'de';

export interface BookMetadata {
  title: string;
  subtitle?: string;
  author?: string;
  ageGroup: 'toddlers' | 'preschool' | 'early_grade' | 'middle_grade' | 'teacher';
  targetAge?: string;
  bookType: BookType;
  language: BookLanguage;
  targetCurriculum: 'montessori' | 'british_national' | 'common_core' | 'pyp_ib' | 'traditional';
  pedagogicalGoal: string;
  dimensions: {
    width: number;
    height: number;
    unit: 'in' | 'mm';
  };
  bleed: number; // in inches or mm
  margin: number; // in inches or mm
  coverImage?: string;
  themeColor?: string;
  targetPages?: number;
  customBookName?: string;
  platformName?: string;
  nurseryName?: string;
  institutionLogoUrl?: string;
  nurseryLogoUrl?: string;
  paperSize?: 'A4' | 'A3' | 'Letter' | 'Custom';
  printMarginMm?: number; // inner print margin in mm, used by preview, print and PDF export
  fullBleed?: boolean; // trim-to-edge printing: artwork runs past the page edge with a bleed allowance
  designMode?: 'coloring' | 'fullcolor';
  customDimensions?: {
    width: number;
    height: number;
    unit: 'cm' | 'in' | 'mm';
  };
}

export interface Chapter {
  id: string;
  title: string;
  description: string;
  learningObjectives: string[];
  pageRange: [number, number];
}

export type LayoutType =
  | 'title'
  | 'full-illustration'
  | 'text-illustration'
  | 'text-only'
  | 'activity'
  | 'activity-worksheet'
  | 'tracing'
  | 'coloring'
  | 'vocabulary-grid';

export interface ActivityBlock {
  id: string;
  title: string; // e.g. "Activity 1 - LOOK" or "النشاط 1 - انظر"
  icon?: string; // 'pencil' | 'crayon' | 'search' | 'link' | 'chat' | 'star' | 'count' | 'trace'
  borderColor?: string; // 'blue' | 'yellow' | 'green' | 'purple' | 'orange' | 'teal' | 'pink' | 'slate'
  bgColor?: string; // light background color hex e.g. '#f0f9ff'
  borderStyle?: 'solid' | 'dashed' | 'thick';
  widthSpan?: 'full' | 'half' | 'third' | 'twothirds'; // 100%, 50%, 33.3%, 66.6%
  minHeight?: number; // e.g., 140 (px)
  imageHeightPx?: number; // e.g., 80 (px)
  fontSizePx?: number; // e.g., 12 (px)
  instructionAr?: string; // e.g., "انظر إلى الصورة."
  instructionEn?: string; // e.g., "Look at the picture."
  contentType?: 'image' | 'text' | 'tracing' | 'matching' | 'hybrid';
  imageUrl?: string;
  imagePrompt?: string;
  textContent?: string;
  textAr?: string;
  textEn?: string;
  tracingText?: string;
  matchingPairs?: { left: string; right: string; leftIcon?: string; rightIcon?: string }[];
}

export interface ActivityWorksheetConfig {
  headerTitleAr?: string;
  headerTitleEn?: string;
  headerSubtitle?: string;
  headerThemeColor?: string;
  headerSize?: 'compact' | 'medium' | 'large' | 'hidden';
  showHeader?: boolean;
  gridCols?: 1 | 2 | 3;
  globalBlockHeight?: number;
  footerTextAr?: string;
  footerTextEn?: string;
  showFooter?: boolean; // Defaults to false
  blocks: ActivityBlock[];
}

export interface PageActivity {
  id: string;
  type: 'tracing' | 'coloring' | 'match-up' | 'fill-blank' | 'puzzle' | 'math-problems';
  instructions: string;
  difficulty: 'easy' | 'medium' | 'hard';
  prompt?: string;
  contentData?: any; // Questions, tracing vectors, matching pairs
}

export interface PageImageItem {
  id: string;
  url: string;
  scale?: number;
  scaleX?: number;
  scaleY?: number;
  offsetX?: number;
  offsetY?: number;
  widthCm?: number;
  heightCm?: number;
  opacity?: number; // Opacity 10% to 100% (e.g. 20 for watermark)
  isWatermark?: boolean; // Whether placed as background watermark behind text
}

export interface RedactionBlock {
  id: string;
  x: number; // percentage 0 - 100
  y: number; // percentage 0 - 100
  width: number; // percentage 0 - 100
  height: number; // percentage 0 - 100
  color?: string; // hex color e.g. '#ffffff' (whiteout) or '#000000' (blackout) or '#64748b' (slate shading)
  label?: string;
}

export interface Page {
  id: string;
  pageNumber: number;
  chapterId?: string;
  layoutType: LayoutType;
  title?: string;
  textContent?: string;
  illustrationPrompt?: string;
  illustrationAssetId?: string;
  illustrationUrl?: string;
  pageImages?: PageImageItem[];
  redactionBlocks?: RedactionBlock[];
  activity?: PageActivity;
  activityWorksheet?: ActivityWorksheetConfig;
  textPageTheme?: 'clean' | 'warm-cream' | 'pastel-blue' | 'framed' | 'storybook';
  secondaryTextContent?: string;
  isDoublePage: boolean;
  bleedSafetyZone: boolean;
  cropMarksEnabled: boolean;
  reviewStatus: 'pending' | 'reviewed' | 'approved';
  pedagogicalCritique?: string;
  colorsUsed?: string[];
  imageScale?: number; // e.g., 50 to 150 (%)
  imageScaleX?: number; // e.g., 20 to 300 (%) for freeform horizontal stretch
  imageScaleY?: number; // e.g., 20 to 300 (%) for freeform vertical stretch
  imageOffsetY?: number; // vertical offset in % or px
  imageOffsetX?: number; // horizontal offset in % or px
  imageOpacity?: number; // e.g. 10 to 100 (%) for watermark / transparency
  topMargin?: '0cm' | '1.5cm' | '3cm' | '5cm' | number; // page top margin control
  textSize?: number; // font size in px e.g. 8 to 36
  textColor?: string; // hex string e.g. '#0f172a'
  lineHeight?: number; // e.g. 1.0, 1.2, 1.5, 1.8, 2.0
  textAlign?: 'right' | 'center' | 'left' | 'justify';
  fontWeight?: 'normal' | 'medium' | 'semibold' | 'bold' | 'extrabold';
  textPadding?: number; // inner card padding in px
  titleSize?: number; // font size for title in px e.g. 18, 22, 28, 36
  titleColor?: string; // hex string for title
  titlePosition?: 'top' | 'middle' | 'bottom' | 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
  titleBgCard?: boolean; // card background for title
  textPosition?: 'top' | 'middle' | 'bottom' | 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
  textBgCard?: boolean; // translucent card background for text
  extraText?: string; // custom extra text block
  extraTextSize?: number; // font size for extra text
  extraTextColor?: string; // hex color for extra text
  extraTextPosition?: 'top' | 'middle' | 'bottom' | 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
  extraTextBgCard?: boolean; // card background for extra text
  hidePageHeaderFooter?: boolean; // hide top header and bottom footer text
  showColoringActivityBox?: boolean; // optional bottom practice box
  fullBleedImage?: boolean; // whether image takes 100% full page without inner padding
  outlineThreshold?: number; // Line sensitivity / threshold for black line outline (5 - 100)
  outlineMode?: 'clean' | 'bold' | 'none'; // clean = thin even line art, bold = thicker strokes, none = use artwork as uploaded
  showColorGuide?: boolean; // Show mini colored reference model thumbnail in top right
  colorGuideSize?: 'small' | 'medium' | 'large'; // Size of mini colored reference model
  colorGuidePosition?: 'top-right' | 'top-left'; // Position of mini colored reference model
  showPageFrame?: boolean; // Whether to display a border frame around the page (defaults to false for free page)
}

export interface Asset {
  id: string;
  name: string;
  type: 'image' | 'illustration' | 'character' | 'background' | 'icon' | 'pdf_resource';
  url: string;
  prompt?: string;
  costEstimate?: number;
  mimeType: string;
  createdAt: string;
}

export interface PreflightCheck {
  id: string;
  name: string;
  status: 'pass' | 'warning' | 'fail';
  message: string;
  module: 'educational' | 'print' | 'resolution' | 'consistency';
}

export interface QualityReport {
  isPreflightPassed: boolean;
  educationalConsistencyScore: number; // 0-100
  printSafetyScore: number; // 0-100
  imageResolutionScore: number; // 0-100
  finalScore: number; // 0-100
  checks: PreflightCheck[];
  preflightRunAt?: string;
}

export interface Book {
  id: string;
  createdAt: string;
  updatedAt: string;
  metadata: BookMetadata;
  chapters: Chapter[];
  pages: Page[];
  assets: Asset[];
  qualityReport?: QualityReport;
  exportConfig?: {
    cmykEnabled: boolean;
    highRes300Dpi: boolean;
    bleedIncluded: boolean;
    cropMarksEnabled: boolean;
    registrationMarksEnabled: boolean;
    colorBarsEnabled: boolean;
  };
}

export type WorkflowStage =
  | 'dashboard'
  | 'workspace'
  | 'planning'
  | 'plan-review'
  | 'composer'
  | 'quality-review'
  | 'export'
  | 'done';

export interface WorkflowTransitionGuard {
  from: WorkflowStage;
  to: WorkflowStage;
  canTransition: (book: Book | null) => { allowed: boolean; reason?: string };
}

export interface TranslationDictionary {
  [key: string]: {
    ar: string;
    en: string;
    fr: string;
    de: string;
  };
}
