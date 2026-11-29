import React from 'react';
import { buildTracingSvgMarkup, TracingOptions } from '../utils/tracing';

/**
 * Dotted Arabic letter-tracing row. Drop it anywhere a letter should be traced:
 * the sheet preview, an activity worksheet block, or the print/PDF templates.
 */
export const TracingRow: React.FC<{ text: string; className?: string } & TracingOptions> = ({
  text,
  className,
  ...options
}) => (
  <div
    className={className || 'w-full'}
    dir="rtl"
    dangerouslySetInnerHTML={{ __html: buildTracingSvgMarkup(text, options) }}
  />
);

export default TracingRow;
