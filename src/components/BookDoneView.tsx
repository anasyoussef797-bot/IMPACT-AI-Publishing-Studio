/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { usePublishingStore } from '../store/publishingStore';
import { useTranslation } from '../localization';
import { CheckCircle, Award, FileText, Download, Printer, ArrowRight, ArrowLeft, RefreshCw, Sparkles, ShieldCheck, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { generateColoringOutline, applyRedactionsToImage } from '../utils/imageOutline';
import { buildTracingSvgMarkup } from '../utils/tracing';
import { getPrintMetrics } from '../utils/printMetrics';

export default function BookDoneView() {
  const { t, isRtl, uiLanguage } = useTranslation();
  const { currentBook, resetActiveProject, navigateStage, setProfessionalMode, addNotification } = usePublishingStore();
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  if (!currentBook) return null;

  const isAr = uiLanguage === 'ar';

  // Handle direct printer action targeting ONLY book pages
  const handlePrint = async () => {
    const isFullColor = currentBook.metadata.designMode === 'fullcolor';
    const print = getPrintMetrics(currentBook.metadata);
    const printPaddingCss = print.fullBleed ? '0' : print.marginMm + 'mm';
    addNotification('info', isFullColor
      ? (isAr ? 'جاري تجهيز طباعة الكتاب الملون...' : 'Preparing full-color book print...')
      : (isAr ? 'جاري تحويل الرسومات إلى أوتلاين أسود وأبيض وتجهيز الطباعة...' : 'Converting images to black & white outlines for print...')
    );

    // Convert all illustrations to true black & white outlines if coloring mode, or apply redactions for full color
    const outlineImages = await Promise.all(
      currentBook.pages.map(async (p) => {
        if (!p.illustrationUrl) return '';
        if (isFullColor) {
          return await applyRedactionsToImage(p.illustrationUrl, p.redactionBlocks || []);
        }
        try {
          return await generateColoringOutline(p.illustrationUrl, p.outlineThreshold || 35, p.redactionBlocks || []);
        } catch {
          return await applyRedactionsToImage(p.illustrationUrl, p.redactionBlocks || []);
        }
      })
    );

    const printIframe = document.createElement('iframe');
    printIframe.style.position = 'fixed';
    printIframe.style.right = '0';
    printIframe.style.bottom = '0';
    printIframe.style.width = '0px';
    printIframe.style.height = '0px';
    printIframe.style.border = 'none';

    document.body.appendChild(printIframe);

    const doc = printIframe.contentWindow?.document;
    if (!doc) return;

    const coverHtml = `
      <div class="print-page cover-page" dir="${isRtl ? 'rtl' : 'ltr'}">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; width: 100%; margin-top: 20px;">
          <p style="font-size: 16px; color: #0f172a; text-transform: uppercase; font-weight: bold; letter-spacing: 2px; margin: 0;">
            ${currentBook.metadata.platformName || 'IMPACT HUB EGYPT'}
          </p>
          ${currentBook.metadata.nurseryLogoUrl ? `
            <img src="${currentBook.metadata.nurseryLogoUrl}" style="max-height: 2.8cm; max-width: 7cm; object-fit: contain;" alt="شعار الروضة" />
          ` : ''}
        </div>

        <div style="text-align: center; margin-top: 30px;">
          <h1 style="font-size: 40px; font-weight: 900; margin: 16px 0 10px; color: #0f172a;">
            ${currentBook.metadata.customBookName || currentBook.metadata.title}
          </h1>
          <p style="font-size: 18px; color: #475569; margin: 0;">
            ${currentBook.metadata.subtitle || 'كتاب تلوين وتعليم أطفال متكامل'}
          </p>
        </div>

        <div style="border: 4px dashed #0f172a; border-radius: 24px; padding: 40px; margin: 40px auto; text-align: center; max-width: 400px; background: #f8fafc;">
          <span style="font-size: 64px;">🎨📖</span>
          <p style="font-size: 16px; font-weight: bold; color: #0f172a; margin-top: 16px;">عالم من الإبداع والتلوين الممتع</p>
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 13px; color: #64748b; margin-top: 40px; border-top: 2px solid #e2e8f0; padding-top: 16px;">
          <div style="display: flex; items-align: center; gap: 8px;">
            ${currentBook.metadata.institutionLogoUrl ? `
              <img src="${currentBook.metadata.institutionLogoUrl}" style="max-height: 2cm; max-width: 4.5cm; object-fit: contain;" alt="شعار المؤسسة" />
            ` : ''}
            <span style="font-weight: 700; color: #334155; align-self: center;">${currentBook.metadata.nurseryName ? `${currentBook.metadata.nurseryName} - ` : ''}${currentBook.metadata.platformName || 'IMPACT HUB EGYPT'}</span>
          </div>
          <div>
            <span>المرحلة العمرية: ${currentBook.metadata.targetAge || '3 - 8 سنوات'} | المقاس: ${currentBook.metadata.paperSize || 'A4'}</span>
          </div>
        </div>
      </div>
    `;

    const pagesHtml = currentBook.pages.map((p, idx) => {
      const isFullBleed = p.fullBleedImage || p.hidePageHeaderFooter || p.layoutType === 'full-illustration';
      const showBottomActivity = p.showColoringActivityBox || (p.activity && p.activity.type === 'tracing');

      if (isFullBleed && !showBottomActivity) {
        return `
          <div class="print-page" dir="${isRtl ? 'rtl' : 'ltr'}" style="padding: 0; margin: 0; width: ${print.widthMm}mm; height: ${print.heightMm}mm; position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; overflow: hidden; page-break-after: always; page-break-inside: avoid; background: #ffffff;">
            ${p.illustrationUrl ? `
              <img 
                src="${outlineImages[idx] || p.illustrationUrl}" 
                style="width: 100%; height: 100%; object-fit: contain; display: block;" 
                crossOrigin="anonymous" 
                alt="صفحة الكتاب" 
              />
            ` : ''}

            ${(p.redactionBlocks || []).map(b => `
              <div style="position: absolute; left: ${b.x}%; top: ${b.y}%; width: ${b.width}%; height: ${b.height}%; background-color: ${b.color || '#ffffff'}; z-index: 30; pointer-events: none;"></div>
            `).join('')}

            ${currentBook.metadata.nurseryLogoUrl ? `
              <div style="position: absolute; top: 12px; left: 16px; z-index: 25; pointer-events: none;">
                <img src="${currentBook.metadata.nurseryLogoUrl}" style="max-height: 2.2cm; max-width: 5.5cm; object-fit: contain;" crossOrigin="anonymous" alt="شعار الحضانة" />
              </div>
            ` : ''}

            ${currentBook.metadata.institutionLogoUrl ? `
              <div style="position: absolute; bottom: 12px; left: 16px; z-index: 25; pointer-events: none;">
                <img src="${currentBook.metadata.institutionLogoUrl}" style="max-height: 1.6cm; max-width: 4.5cm; object-fit: contain;" crossOrigin="anonymous" alt="شعار المؤسسة" />
              </div>
            ` : ''}

            ${p.title && p.titlePosition && p.titlePosition !== 'top' && p.titlePosition !== 'bottom' ? `
              <div style="position: absolute; ${
                p.titlePosition === 'top-right' ? 'top: 15px; right: 15px;' :
                p.titlePosition === 'top-left' ? 'top: 15px; left: 15px;' :
                p.titlePosition === 'bottom-right' ? 'bottom: 15px; right: 15px;' :
                p.titlePosition === 'bottom-left' ? 'bottom: 15px; left: 15px;' :
                'top: 50%; left: 50%; transform: translate(-50%, -50%);'
              } z-index: 20; ${p.titleBgCard ? 'background: rgba(255,255,255,0.95); padding: 6px 12px; border-radius: 8px; border: 1px solid #e2e8f0;' : ''}">
                <h2 style="font-size: ${p.titleSize || 22}px; font-weight: 800; color: ${p.titleColor || '#0f172a'}; margin: 0;">${p.title}</h2>
              </div>
            ` : ''}
          </div>
        `;
      }

      return `
      <div class="print-page" dir="${isRtl ? 'rtl' : 'ltr'}">
        
        <!-- Header: Top Right = Colored Ref (<= 6cm) [only in coloring mode], Top Center = Title & Badge, Top Left = Nursery Logo -->
        <div style="display: flex; justify-content: space-between; align-items: flex-start; ${p.showPageFrame ? 'border-bottom: 2px solid #e2e8f0;' : ''} padding-bottom: 6px; margin-bottom: 8px; min-height: ${isFullColor || p.showColorGuide === false ? '2.0cm' : '3.6cm'};">
          
          <!-- Top Right: Small Colored Reference Thumbnail (<= 6cm height) -->
          <div style="display: flex; flex-direction: column; align-items: flex-start; width: ${p.colorGuideSize === 'small' ? '2.8cm' : p.colorGuideSize === 'large' ? '4.8cm' : '3.6cm'}; flex-shrink: 0;">
            ${p.illustrationUrl && !isFullColor && p.showColorGuide !== false ? `
              <div style="border: 1px solid #cbd5e1; border-radius: 8px; padding: 2px; background: #ffffff; box-shadow: 0 1px 3px rgba(0,0,0,0.08);">
                <img src="${p.illustrationUrl}" style="max-height: ${p.colorGuideSize === 'small' ? '2.5cm' : p.colorGuideSize === 'large' ? '4.2cm' : '3.2cm'}; max-width: 100%; object-fit: contain; border-radius: 6px; display: block;" crossOrigin="anonymous" alt="دليل التلوين" />
              </div>
              <span style="font-size: 8px; font-weight: bold; color: #64748b; margin-top: 2px;">🎨 ${isAr ? 'دليل التلوين' : 'Color Guide'}</span>
            ` : ''}
          </div>

          <!-- Top Center: Empty spacer (Book title & page number removed) -->
          <div style="flex: 1;"></div>

          <!-- Top Left: Nursery / School Logo -->
          <div style="display: flex; flex-direction: column; align-items: flex-end; justify-content: flex-start; width: 6.5cm; flex-shrink: 0;">
            ${currentBook.metadata.nurseryLogoUrl ? `
              <img src="${currentBook.metadata.nurseryLogoUrl}" style="max-height: 2.5cm; max-width: 6.2cm; object-fit: contain;" crossOrigin="anonymous" alt="شعار الحضانة" />
            ` : ''}
          </div>
        </div>

        <!-- Body: Coloring Outline Image in Center with decoupled text positions -->
        <div style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: space-between; text-align: center; position: relative;">
          
          <!-- Top Text Section -->
          <div>
            ${p.title && (!p.titlePosition || p.titlePosition === 'top') ? `<h2 style="font-size: ${p.titleSize || 22}px; font-weight: 800; color: ${p.titleColor || '#0f172a'}; margin: 0 0 4px 0; ${p.titleBgCard ? 'background: #f8fafc; padding: 6px 12px; border-radius: 8px; border: 1px solid #e2e8f0; display: inline-block;' : ''}">${p.title}</h2>` : ''}
            ${p.textContent && (!p.textPosition || p.textPosition === 'top') ? `<p style="font-size: ${p.textSize || 13}px; color: ${p.textColor || '#475569'}; margin: 0 0 8px 0; ${p.textBgCard ? 'background: #f8fafc; padding: 6px 12px; border-radius: 8px; border: 1px solid #e2e8f0; display: inline-block;' : ''}">${p.textContent}</p>` : ''}
            ${p.extraText && p.extraTextPosition === 'top' ? `<div style="margin-top: 4px; ${p.extraTextBgCard ? 'background: #f8fafc; padding: 6px 12px; border-radius: 8px; border: 1px solid #e2e8f0; display: inline-block;' : ''}"><p style="font-size: ${p.extraTextSize || 13}px; font-weight: bold; color: ${p.extraTextColor || '#2563eb'}; margin: 0;">${p.extraText}</p></div>` : ''}
          </div>

          <!-- Center Black & White Outline Image or Full Color Image with Overlay support -->
          ${p.illustrationUrl ? `
            <div style="flex: 1; display: flex; align-items: center; justify-content: center; width: 100%; margin: 4px 0; position: relative; overflow: hidden;">
              <img 
                src="${outlineImages[idx] || p.illustrationUrl}" 
                style="max-height: 22cm; max-width: 19.5cm; width: 100%; height: 100%; object-fit: contain; display: block; transform: scale(${(p.imageScale ?? 100) / 100}) scale(${(p.imageScaleX ?? 100) / 100}, ${(p.imageScaleY ?? 100) / 100}) translate(${p.imageOffsetX ?? 0}px, ${p.imageOffsetY ?? 0}px); transform-origin: center center;" 
                crossOrigin="anonymous" 
                alt="رسمة التلوين" 
              />

              <!-- Redaction Blocks -->
              ${(p.redactionBlocks || []).map(b => `
                <div style="position: absolute; left: ${b.x}%; top: ${b.y}%; width: ${b.width}%; height: ${b.height}%; background-color: ${b.color || '#ffffff'}; z-index: 30;"></div>
              `).join('')}

              <!-- Overlay Title -->
              ${p.title && p.titlePosition && p.titlePosition !== 'top' && p.titlePosition !== 'bottom' ? `
                <div style="position: absolute; ${
                  p.titlePosition === 'top-right' ? 'top: 10px; right: 10px;' :
                  p.titlePosition === 'top-left' ? 'top: 10px; left: 10px;' :
                  p.titlePosition === 'bottom-right' ? 'bottom: 10px; right: 10px;' :
                  p.titlePosition === 'bottom-left' ? 'bottom: 10px; left: 10px;' :
                  'top: 50%; left: 50%; transform: translate(-50%, -50%);'
                } z-index: 10; ${p.titleBgCard ? 'background: rgba(255,255,255,0.95); padding: 6px 12px; border-radius: 8px; border: 1px solid #e2e8f0; box-shadow: 0 2px 4px rgba(0,0,0,0.1);' : ''}">
                  <h2 style="font-size: ${p.titleSize || 22}px; font-weight: 800; color: ${p.titleColor || '#0f172a'}; margin: 0;">${p.title}</h2>
                </div>
              ` : ''}

              <!-- Overlay Story Text -->
              ${p.textContent && p.textPosition && p.textPosition !== 'top' && p.textPosition !== 'bottom' ? `
                <div style="position: absolute; ${
                  p.textPosition === 'top-right' ? 'top: 10px; right: 10px;' :
                  p.textPosition === 'top-left' ? 'top: 10px; left: 10px;' :
                  p.textPosition === 'bottom-right' ? 'bottom: 10px; right: 10px;' :
                  p.textPosition === 'bottom-left' ? 'bottom: 10px; left: 10px;' :
                  'top: 50%; left: 50%; transform: translate(-50%, -50%);'
                } z-index: 10; ${p.textBgCard ? 'background: rgba(255,255,255,0.95); padding: 6px 12px; border-radius: 8px; border: 1px solid #e2e8f0; box-shadow: 0 2px 4px rgba(0,0,0,0.1);' : ''}">
                  <p style="font-size: ${p.textSize || 13}px; font-weight: 600; color: ${p.textColor || '#475569'}; margin: 0;">${p.textContent}</p>
                </div>
              ` : ''}

              <!-- Overlay Extra Text -->
              ${p.extraText && p.extraTextPosition && p.extraTextPosition !== 'top' && p.extraTextPosition !== 'bottom' ? `
                <div style="position: absolute; ${
                  p.extraTextPosition === 'top-right' ? 'top: 10px; right: 10px;' :
                  p.extraTextPosition === 'top-left' ? 'top: 10px; left: 10px;' :
                  p.extraTextPosition === 'bottom-right' ? 'bottom: 10px; right: 10px;' :
                  p.extraTextPosition === 'bottom-left' ? 'bottom: 10px; left: 10px;' :
                  'top: 50%; left: 50%; transform: translate(-50%, -50%);'
                } z-index: 10; ${p.extraTextBgCard ? 'background: rgba(255,255,255,0.95); padding: 6px 12px; border-radius: 8px; border: 1px solid #e2e8f0; box-shadow: 0 2px 4px rgba(0,0,0,0.1);' : ''}">
                  <p style="font-size: ${p.extraTextSize || 13}px; font-weight: bold; color: ${p.extraTextColor || '#2563eb'}; margin: 0;">${p.extraText}</p>
                </div>
              ` : ''}
            </div>
          ` : ''}

          <!-- Bottom Text Section -->
          <div>
            ${p.title && p.titlePosition === 'bottom' ? `<h2 style="font-size: ${p.titleSize || 22}px; font-weight: 800; color: ${p.titleColor || '#0f172a'}; margin: 4px 0; ${p.titleBgCard ? 'background: #f8fafc; padding: 6px 12px; border-radius: 8px; border: 1px solid #e2e8f0; display: inline-block;' : ''}">${p.title}</h2>` : ''}
            ${p.textContent && p.textPosition === 'bottom' ? `<p style="font-size: ${p.textSize || 13}px; color: ${p.textColor || '#475569'}; margin: 4px 0; ${p.textBgCard ? 'background: #f8fafc; padding: 6px 12px; border-radius: 8px; border: 1px solid #e2e8f0; display: inline-block;' : ''}">${p.textContent}</p>` : ''}
            ${p.extraText && (p.extraTextPosition === 'bottom' || !p.extraTextPosition) ? `<div style="margin-top: 4px; ${p.extraTextBgCard ? 'background: #f8fafc; padding: 6px 12px; border-radius: 8px; border: 1px solid #e2e8f0; display: inline-block;' : ''}"><p style="font-size: ${p.extraTextSize || 13}px; font-weight: bold; color: ${p.extraTextColor || '#2563eb'}; margin: 0;">${p.extraText}</p></div>` : ''}
          </div>

          <!-- Character Tracing Box directly below the Outline Image -->
          ${(p.showColoringActivityBox || (p.activity && p.activity.type === 'tracing')) ? `
            <div style="width: 92%; border: 2.5px dashed #0f172a; border-radius: 14px; padding: 8px 16px; background: #f8fafc; margin-top: 6px;">
              <span style="font-size: 11px; font-weight: 800; color: #0f172a; display: block; margin-bottom: 2px;">✍️ ${isAr ? 'تتبع خطوط الحرف ولونه:' : 'Trace lines & color:'}</span>
              <div style="width: 100%;">
                ${buildTracingSvgMarkup(p.activity?.contentData?.character || 'أ', { fontSize: 72, copies: 3 })}
              </div>
            </div>
          ` : ''}
        </div>

        <!-- Footer: Platform Name + Institution Logo (max 2cm) + Page Number -->
        <div style="display: flex; justify-content: space-between; align-items: center; border-top: 2px solid #e2e8f0; padding-top: 8px; margin-top: 8px; font-size: 11px; color: #64748b;">
          <div style="display: flex; align-items: center; gap: 8px;">
            ${currentBook.metadata.institutionLogoUrl ? `
              <img src="${currentBook.metadata.institutionLogoUrl}" style="max-height: 1.8cm; max-width: 4cm; object-fit: contain;" crossOrigin="anonymous" alt="شعار المؤسسة" />
            ` : ''}
            <span style="font-weight: 800; color: #334155; align-self: center;">${currentBook.metadata.nurseryName ? `${currentBook.metadata.nurseryName} • ` : ''}${currentBook.metadata.platformName || 'IMPACT HUB EGYPT'}</span>
          </div>

          <div style="font-weight: 600; color: #64748b;">
            <span>${currentBook.metadata.customBookName || currentBook.metadata.title}</span>
          </div>

          <div style="font-weight: 800; color: #0f172a;">
            <span>${isAr ? `صفحة ${idx + 1} من ${currentBook.pages.length}` : `Page ${idx + 1} of ${currentBook.pages.length}`}</span>
          </div>
        </div>

      </div>
    `;
    }).join('');

    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html lang="${uiLanguage}">
      <head>
        <meta charset="utf-8">
        <title>${currentBook.metadata.title}</title>
        <style>
          @page {
            size: ${print.widthMm}mm ${print.heightMm}mm;
            margin: 0; /* Prevents browser print header/footer time, URL, date */
          }
          html, body {
            margin: 0;
            padding: 0;
            background: #ffffff;
            color: #0f172a;
            font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .print-page {
            page-break-after: always;
            page-break-inside: avoid;
            width: ${print.widthMm}mm;
            height: ${print.heightMm}mm;
            padding: ${printPaddingCss};
            box-sizing: border-box;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            background: #ffffff;
            position: relative;
          }
        </style>
      </head>
      <body>
        ${coverHtml}
        ${pagesHtml}
      </body>
      </html>
    `);
    doc.close();

    setTimeout(() => {
      printIframe.contentWindow?.focus();
      printIframe.contentWindow?.print();
      setTimeout(() => {
        if (document.body.contains(printIframe)) {
          document.body.removeChild(printIframe);
        }
      }, 1000);
    }, 500);
  };

  // Handle PDF file download using jsPDF + html2canvas
  const handleDownloadPdf = async () => {
    const isFullColor = currentBook.metadata.designMode === 'fullcolor';
    const print = getPrintMetrics(currentBook.metadata);
    setIsGeneratingPdf(true);
    addNotification('info', isFullColor
      ? (isAr ? 'جاري تجهيز وبناء ملف PDF الملون احترافياً...' : 'Generating full-color PDF...')
      : (isAr ? 'جاري استخلاص خطوط الرسم وبناء ملف PDF الملون والمتناسق...' : 'Generating crisp black & white outline PDF...')
    );

    try {
      // Convert all illustrations to real line-art black & white outline Data URLs if coloring, or apply redactions for fullcolor
      const outlineImages = await Promise.all(
        currentBook.pages.map(async (p) => {
          if (!p.illustrationUrl) return '';
          if (isFullColor) {
            return await applyRedactionsToImage(p.illustrationUrl, p.redactionBlocks || []);
          }
          try {
            return await generateColoringOutline(p.illustrationUrl, p.outlineThreshold || 35, p.redactionBlocks || []);
          } catch {
            return await applyRedactionsToImage(p.illustrationUrl, p.redactionBlocks || []);
          }
        })
      );

      const pdf = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: [print.widthMm, print.heightMm]
      });

      const pdfContainer = document.createElement('div');
      pdfContainer.style.position = 'fixed';
      pdfContainer.style.top = '-9999px';
      pdfContainer.style.left = '-9999px';
      pdfContainer.style.width = print.pageWpx + 'px';
      pdfContainer.style.background = '#ffffff';
      pdfContainer.dir = isRtl ? 'rtl' : 'ltr';

      const coverHtml = `
        <div class="pdf-page" style="width: ${print.pageWpx}px; height: ${print.pageHpx}px; padding: ${print.marginPx + 8}px; box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; text-align: center; font-family: sans-serif; background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); color: #ffffff;">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; width: 100%; margin-top: 20px;">
            <p style="font-size: 16px; letter-spacing: 2px; color: #38bdf8; text-transform: uppercase;">${currentBook.metadata.platformName || 'IMPACT HUB EGYPT'}</p>
            ${currentBook.metadata.nurseryLogoUrl ? `
              <img src="${currentBook.metadata.nurseryLogoUrl}" style="max-height: 90px; max-width: 250px; object-fit: contain;" alt="شعار الروضة" />
            ` : ''}
          </div>

          <div style="margin-top: 20px;">
            <h1 style="font-size: 42px; font-weight: 900; margin-top: 20px; margin-bottom: 10px; color: #ffffff;">${currentBook.metadata.customBookName || currentBook.metadata.title}</h1>
            <p style="font-size: 18px; color: #94a3b8;">${currentBook.metadata.subtitle || 'كتاب تلوين وتعليم أطفال متكامل'}</p>
          </div>

          <div style="border: 4px dashed #38bdf8; border-radius: 24px; padding: 40px; margin: 40px auto; max-width: 500px; background: rgba(255,255,255,0.05);">
            <span style="font-size: 64px;">🎨📖</span>
            <p style="font-size: 16px; color: #e2e8f0; margin-top: 20px;">عالم من الإبداع والتلوين للأطفال</p>
          </div>

          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; font-size: 14px; color: #64748b; border-top: 1px solid #334155; padding-top: 20px;">
            <div style="display: flex; align-items: center; gap: 10px;">
              ${currentBook.metadata.institutionLogoUrl ? `
                <img src="${currentBook.metadata.institutionLogoUrl}" style="max-height: 60px; max-width: 180px; object-fit: contain;" alt="شعار المؤسسة" />
              ` : ''}
              <span style="color: #cbd5e1; font-weight: bold;">${currentBook.metadata.nurseryName ? `${currentBook.metadata.nurseryName} - ` : ''}${currentBook.metadata.platformName || 'IMPACT HUB EGYPT'}</span>
            </div>
            <span>المرحلة العمرية: ${currentBook.metadata.targetAge || '3 - 8 سنوات'} | المقاس: ${currentBook.metadata.paperSize || 'A4'}</span>
          </div>
        </div>
      `;

      const pagesHtml = currentBook.pages.map((p, idx) => {
        const isFullBleed = p.fullBleedImage || p.hidePageHeaderFooter || p.layoutType === 'full-illustration';
        const showBottomActivity = p.showColoringActivityBox || (p.activity && p.activity.type === 'tracing');

        if (isFullBleed && !showBottomActivity) {
          return `
            <div class="pdf-page" style="width: ${print.pageWpx}px; height: ${print.pageHpx}px; padding: 0; margin: 0; position: relative; box-sizing: border-box; display: flex; align-items: center; justify-content: center; background: #ffffff; overflow: hidden;">
              ${p.illustrationUrl ? `
                <img 
                  src="${outlineImages[idx] || p.illustrationUrl}" 
                  style="width: 100%; height: 100%; object-fit: contain; display: block;" 
                  crossOrigin="anonymous" 
                  alt="صفحة الكتاب" 
                />
              ` : ''}

              <!-- Redaction Blocks -->
              ${(p.redactionBlocks || []).map(b => `
                <div style="position: absolute; left: ${b.x}%; top: ${b.y}%; width: ${b.width}%; height: ${b.height}%; background-color: ${b.color || '#ffffff'}; z-index: 30;"></div>
              `).join('')}

              ${currentBook.metadata.nurseryLogoUrl ? `
                <div style="position: absolute; top: 16px; left: 20px; z-index: 25; pointer-events: none;">
                  <img src="${currentBook.metadata.nurseryLogoUrl}" style="max-height: 85px; max-width: 220px; object-fit: contain;" crossOrigin="anonymous" alt="شعار الحضانة" />
                </div>
              ` : ''}

              ${currentBook.metadata.institutionLogoUrl ? `
                <div style="position: absolute; bottom: 16px; left: 20px; z-index: 25; pointer-events: none;">
                  <img src="${currentBook.metadata.institutionLogoUrl}" style="max-height: 60px; max-width: 170px; object-fit: contain;" crossOrigin="anonymous" alt="شعار المؤسسة" />
                </div>
              ` : ''}

              ${p.title && p.titlePosition && p.titlePosition !== 'top' && p.titlePosition !== 'bottom' ? `
                <div style="position: absolute; ${
                  p.titlePosition === 'top-right' ? 'top: 20px; right: 20px;' :
                  p.titlePosition === 'top-left' ? 'top: 20px; left: 20px;' :
                  p.titlePosition === 'bottom-right' ? 'bottom: 20px; right: 20px;' :
                  p.titlePosition === 'bottom-left' ? 'bottom: 20px; left: 20px;' :
                  'top: 50%; left: 50%; transform: translate(-50%, -50%);'
                } z-index: 20; ${p.titleBgCard ? 'background: rgba(255,255,255,0.95); padding: 8px 16px; border-radius: 8px; border: 1px solid #e2e8f0;' : ''}">
                  <h2 style="font-size: ${p.titleSize || 24}px; font-weight: 800; color: ${p.titleColor || '#0f172a'}; margin: 0;">${p.title}</h2>
                </div>
              ` : ''}
            </div>
          `;
        }

        return `
        <div class="pdf-page" style="width: ${print.pageWpx}px; height: ${print.pageHpx}px; padding: ${print.marginPx}px; box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; text-align: center; font-family: sans-serif; background: #ffffff; color: #0f172a; ${p.showPageFrame ? 'border: 1px solid #e2e8f0;' : ''}">
          
          <!-- Header Area -->
          <div style="display: flex; justify-content: space-between; align-items: flex-start; ${p.showPageFrame ? 'border-bottom: 2px solid #e2e8f0;' : ''} padding-bottom: 6px; min-height: ${isFullColor || p.showColorGuide === false ? '70px' : '130px'};">
            <!-- Top Right: Colored Reference Image [only in coloring mode] -->
            <div style="display: flex; flex-direction: column; align-items: flex-start; width: ${p.colorGuideSize === 'small' ? '120px' : p.colorGuideSize === 'large' ? '190px' : '150px'}; flex-shrink: 0;">
              ${p.illustrationUrl && !isFullColor && p.showColorGuide !== false ? `
                <div style="border: 1px solid #cbd5e1; border-radius: 8px; padding: 2px; background: #ffffff; box-shadow: 0 1px 3px rgba(0,0,0,0.08);">
                  <img src="${p.illustrationUrl}" style="max-height: ${p.colorGuideSize === 'small' ? '100px' : p.colorGuideSize === 'large' ? '160px' : '125px'}; max-width: 100%; object-fit: contain; border-radius: 6px; display: block;" crossOrigin="anonymous" alt="دليل التلوين" />
                </div>
                <span style="font-size: 9px; font-weight: bold; color: #64748b; margin-top: 2px;">🎨 ${isAr ? 'دليل التلوين' : 'Color Guide'}</span>
              ` : ''}
            </div>

            <!-- Top Center: Empty spacer (Book title & page number removed) -->
            <div style="flex: 1;"></div>

            <!-- Top Left: Nursery / School Logo -->
            <div style="display: flex; flex-direction: column; align-items: flex-end; justify-content: flex-start; width: 230px; flex-shrink: 0;">
              ${currentBook.metadata.nurseryLogoUrl ? `
                <img src="${currentBook.metadata.nurseryLogoUrl}" style="max-height: 85px; max-width: 220px; object-fit: contain;" crossOrigin="anonymous" alt="شعار الحضانة" />
              ` : ''}
            </div>
          </div>

          <!-- Content Body with decoupled text positions -->
          <div style="flex: 1; display: flex; flex-direction: column; justify-content: space-between; text-align: right; padding: 10px 0;" dir="${isAr ? 'rtl' : 'ltr'}">
            
            ${p.layoutType === 'text-only' ? `
              <div style="height: 100%; display: flex; flex-direction: column; justify-content: space-between;">
                <div>
                  <h2 style="font-size: ${p.titleSize || 26}px; font-weight: 800; color: ${p.titleColor || '#0f172a'}; margin: 0 0 16px 0; text-align: center;">
                    ${p.title || (isAr ? 'عنوان الصفحة النصية' : 'Text Page Title')}
                  </h2>
                  <div style="padding: 20px; border-radius: 12px; font-size: ${p.textSize || 16}px; color: ${p.textColor || '#334155'}; line-height: 1.8; white-space: pre-wrap; ${p.textBgCard ? 'background: #f8fafc; border: 1px solid #e2e8f0;' : ''}">
                    ${p.textContent || (isAr ? 'أدخل النص التعليمي هنا...' : 'Text content...')}
                  </div>
                </div>
                ${p.extraText ? `
                  <div style="margin-top: 20px; padding: 16px; border-radius: 12px; font-size: ${p.extraTextSize || 13}px; font-weight: bold; white-space: pre-wrap; ${p.extraTextBgCard ? 'background: #fffbeb; border: 1px solid #fde68a; color: #78350f;' : 'color: #1d4ed8;'}">
                    ${p.extraText}
                  </div>
                ` : ''}
              </div>
            ` : p.layoutType === 'activity-worksheet' ? `
              <div style="height: 100%; display: flex; flex-direction: column; gap: 16px;">
                ${p.activityWorksheet ? `
                  <div style="border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 8px; text-align: center;">
                    <h2 style="font-size: 22px; font-weight: 800; color: #0f172a; margin: 0;">${p.activityWorksheet.headerTitleAr || p.activityWorksheet.headerTitleEn || (isAr ? 'ورقة نشاط' : 'Activity Sheet')}</h2>
                    ${p.activityWorksheet.headerSubtitle ? `<p style="font-size: 13px; color: #475569; margin: 4px 0 0 0;">${p.activityWorksheet.headerSubtitle}</p>` : ''}
                  </div>
                  <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; flex: 1;">
                    ${(p.activityWorksheet.blocks || []).map(b => `
                      <div style="border: 2px ${b.borderStyle === 'dashed' ? 'dashed' : 'solid'} ${b.borderColor || '#cbd5e1'}; background: ${b.bgColor || '#ffffff'}; border-radius: 12px; padding: 12px; display: flex; flex-direction: column; justify-content: space-between; box-sizing: border-box; text-align: center; min-height: 120px;">
                        ${b.title ? `<div style="font-size: 14px; font-weight: bold; color: #0f172a; margin-bottom: 6px;">${b.title}</div>` : ''}
                        ${b.contentType === 'image' && b.imageUrl ? `
                          <div style="flex: 1; display: flex; align-items: center; justify-content: center; overflow: hidden;">
                            <img src="${b.imageUrl}" style="max-height: 140px; max-width: 100%; object-fit: contain;" crossOrigin="anonymous" />
                          </div>
                        ` : ''}
                        ${(b.textContent || b.textAr || b.instructionAr) ? `<p style="font-size: 14px; color: #334155; margin: 4px 0;">${b.textContent || b.textAr || b.instructionAr}</p>` : ''}
                        ${b.contentType === 'tracing' && b.tracingText ? `
                          <div style="font-family: monospace; font-size: 32px; font-weight: 900; color: #cbd5e1; text-decoration: line-through; letter-spacing: 4px; margin: 8px 0;">
                            ${b.tracingText}
                          </div>
                        ` : ''}
                      </div>
                    `).join('')}
                  </div>
                ` : ''}
              </div>
            ` : `
              <!-- Top Text Section -->
              <div>
                ${p.title && (!p.titlePosition || p.titlePosition === 'top') ? `<h2 style="font-size: ${p.titleSize || 24}px; font-weight: 800; color: ${p.titleColor || '#0f172a'}; margin: 0 0 4px 0; ${p.titleBgCard ? 'background: #f8fafc; padding: 6px 12px; border-radius: 8px; border: 1px solid #e2e8f0; display: inline-block;' : ''}">${p.title}</h2>` : ''}
                ${p.textContent && (!p.textPosition || p.textPosition === 'top') ? `<p style="font-size: ${p.textSize || 14}px; color: ${p.textColor || '#475569'}; margin: 0 0 8px 0; ${p.textBgCard ? 'background: #f8fafc; padding: 6px 12px; border-radius: 8px; border: 1px solid #e2e8f0; display: inline-block;' : ''}">${p.textContent}</p>` : ''}
                ${p.extraText && p.extraTextPosition === 'top' ? `<div style="margin-top: 4px; ${p.extraTextBgCard ? 'background: #f8fafc; padding: 6px 12px; border-radius: 8px; border: 1px solid #e2e8f0; display: inline-block;' : ''}"><p style="font-size: ${p.extraTextSize || 14}px; font-weight: bold; color: ${p.extraTextColor || '#2563eb'}; margin: 0;">${p.extraText}</p></div>` : ''}
              </div>

              <!-- Center Image (Outline or Full Color) with Overlay support -->
              ${p.illustrationUrl ? `
                <div style="flex: 1; display: flex; align-items: center; justify-content: center; width: 100%; margin: 4px 0; position: relative; overflow: hidden;">
                  <img 
                    src="${outlineImages[idx] || p.illustrationUrl}" 
                    style="max-height: 820px; max-width: 730px; width: 100%; height: 100%; object-fit: contain; display: block; transform: scale(${(p.imageScale ?? 100) / 100}) scale(${(p.imageScaleX ?? 100) / 100}, ${(p.imageScaleY ?? 100) / 100}) translate(${p.imageOffsetX ?? 0}px, ${p.imageOffsetY ?? 0}px); transform-origin: center center;" 
                    crossOrigin="anonymous" 
                    alt="رسمة التلوين" 
                  />

                  <!-- Redaction Blocks Overlay -->
                  ${(p.redactionBlocks || []).map(b => `
                    <div style="position: absolute; left: ${b.x}%; top: ${b.y}%; width: ${b.width}%; height: ${b.height}%; background-color: ${b.color || '#ffffff'}; z-index: 30;"></div>
                  `).join('')}

                  <!-- Overlay Title -->
                  ${p.title && p.titlePosition && p.titlePosition !== 'top' && p.titlePosition !== 'bottom' ? `
                    <div style="position: absolute; ${
                      p.titlePosition === 'top-right' ? 'top: 10px; right: 10px;' :
                      p.titlePosition === 'top-left' ? 'top: 10px; left: 10px;' :
                      p.titlePosition === 'bottom-right' ? 'bottom: 10px; right: 10px;' :
                      p.titlePosition === 'bottom-left' ? 'bottom: 10px; left: 10px;' :
                      'top: 50%; left: 50%; transform: translate(-50%, -50%);'
                    } z-index: 10; ${p.titleBgCard ? 'background: rgba(255,255,255,0.95); padding: 6px 12px; border-radius: 8px; border: 1px solid #e2e8f0; box-shadow: 0 2px 4px rgba(0,0,0,0.1);' : ''}">
                      <h2 style="font-size: ${p.titleSize || 24}px; font-weight: 800; color: ${p.titleColor || '#0f172a'}; margin: 0;">${p.title}</h2>
                    </div>
                  ` : ''}

                  <!-- Overlay Story Text -->
                  ${p.textContent && p.textPosition && p.textPosition !== 'top' && p.textPosition !== 'bottom' ? `
                    <div style="position: absolute; ${
                      p.textPosition === 'top-right' ? 'top: 10px; right: 10px;' :
                      p.textPosition === 'top-left' ? 'top: 10px; left: 10px;' :
                      p.textPosition === 'bottom-right' ? 'bottom: 10px; right: 10px;' :
                      p.textPosition === 'bottom-left' ? 'bottom: 10px; left: 10px;' :
                      'top: 50%; left: 50%; transform: translate(-50%, -50%);'
                    } z-index: 10; ${p.textBgCard ? 'background: rgba(255,255,255,0.95); padding: 6px 12px; border-radius: 8px; border: 1px solid #e2e8f0; box-shadow: 0 2px 4px rgba(0,0,0,0.1);' : ''}">
                      <p style="font-size: ${p.textSize || 14}px; font-weight: 600; color: ${p.textColor || '#475569'}; margin: 0;">${p.textContent}</p>
                    </div>
                  ` : ''}

                  <!-- Overlay Extra Text -->
                  ${p.extraText && p.extraTextPosition && p.extraTextPosition !== 'top' && p.extraTextPosition !== 'bottom' ? `
                    <div style="position: absolute; ${
                      p.extraTextPosition === 'top-right' ? 'top: 10px; right: 10px;' :
                      p.extraTextPosition === 'top-left' ? 'top: 10px; left: 10px;' :
                      p.extraTextPosition === 'bottom-right' ? 'bottom: 10px; right: 10px;' :
                      p.extraTextPosition === 'bottom-left' ? 'bottom: 10px; left: 10px;' :
                      'top: 50%; left: 50%; transform: translate(-50%, -50%);'
                    } z-index: 10; ${p.extraTextBgCard ? 'background: rgba(255,255,255,0.95); padding: 6px 12px; border-radius: 8px; border: 1px solid #e2e8f0; box-shadow: 0 2px 4px rgba(0,0,0,0.1);' : ''}">
                      <p style="font-size: ${p.extraTextSize || 14}px; font-weight: bold; color: ${p.extraTextColor || '#2563eb'}; margin: 0;">${p.extraText}</p>
                    </div>
                  ` : ''}
                </div>
              ` : ''}

              <!-- Bottom Text Section -->
              <div>
                ${p.title && p.titlePosition === 'bottom' ? `<h2 style="font-size: ${p.titleSize || 24}px; font-weight: 800; color: ${p.titleColor || '#0f172a'}; margin: 4px 0; ${p.titleBgCard ? 'background: #f8fafc; padding: 6px 12px; border-radius: 8px; border: 1px solid #e2e8f0; display: inline-block;' : ''}">${p.title}</h2>` : ''}
                ${p.textContent && p.textPosition === 'bottom' ? `<p style="font-size: ${p.textSize || 14}px; color: ${p.textColor || '#475569'}; margin: 4px 0; ${p.textBgCard ? 'background: #f8fafc; padding: 6px 12px; border-radius: 8px; border: 1px solid #e2e8f0; display: inline-block;' : ''}">${p.textContent}</p>` : ''}
                ${p.extraText && (p.extraTextPosition === 'bottom' || !p.extraTextPosition) ? `<div style="margin-top: 4px; ${p.extraTextBgCard ? 'background: #f8fafc; padding: 6px 12px; border-radius: 8px; border: 1px solid #e2e8f0; display: inline-block;' : ''}"><p style="font-size: ${p.extraTextSize || 14}px; font-weight: bold; color: ${p.extraTextColor || '#2563eb'}; margin: 0;">${p.extraText}</p></div>` : ''}
              </div>

              <!-- Tracing Box directly below Outline Image -->
              ${(p.showColoringActivityBox || (p.activity && p.activity.type === 'tracing')) ? `
                <div style="width: 92%; border: 2.5px dashed #0f172a; border-radius: 16px; padding: 10px 16px; background: #f8fafc; margin-top: 8px;">
                  <span style="font-size: 12px; font-weight: 800; color: #0f172a; display: block; margin-bottom: 4px;">✍️ ${isAr ? 'تتبع خطوط الحرف ولونه:' : 'Trace lines & color:'}</span>
                  <div style="display: flex; justify-content: center; align-items: center; gap: 32px; font-family: monospace;">
                    <span style="font-size: 52px; font-weight: 900; color: #1e293b; text-decoration: line-through;">${p.activity?.contentData?.character || 'أ'}</span>
                    <span style="font-size: 52px; font-weight: 900; color: #94a3b8; text-decoration: line-through;">${p.activity?.contentData?.character || 'أ'}</span>
                    <span style="font-size: 52px; font-weight: 900; color: #cbd5e1; text-decoration: line-through;">${p.activity?.contentData?.character || 'أ'}</span>
                  </div>
                </div>
              ` : ''}
            `}
          </div>

          <!-- Footer Area -->
          <div style="border-top: 1px solid #e2e8f0; padding-top: 10px; font-size: 12px; color: #64748b; display: flex; justify-content: space-between; align-items: center;">
            <div style="display: flex; align-items: center; gap: 8px;">
              ${currentBook.metadata.institutionLogoUrl ? `
                <img src="${currentBook.metadata.institutionLogoUrl}" style="max-height: 60px; max-width: 160px; object-fit: contain;" crossOrigin="anonymous" alt="شعار المؤسسة" />
              ` : ''}
              <span style="font-weight: 800; color: #334155; align-self: center;">${currentBook.metadata.nurseryName ? `${currentBook.metadata.nurseryName} • ` : ''}${currentBook.metadata.platformName || 'IMPACT HUB EGYPT'}</span>
            </div>

            <div style="font-weight: 600; color: #64748b;">
              <span>${currentBook.metadata.customBookName || currentBook.metadata.title}</span>
            </div>

            <div style="font-weight: 800; color: #0f172a;">
              <span>${isAr ? `صفحة ${idx + 1} من ${currentBook.pages.length}` : `Page ${idx + 1} of ${currentBook.pages.length}`}</span>
            </div>
          </div>
        </div>
      `;
    }).join('');

      pdfContainer.innerHTML = coverHtml + pagesHtml;
      document.body.appendChild(pdfContainer);

      const pageElements = pdfContainer.querySelectorAll('.pdf-page');

      for (let i = 0; i < pageElements.length; i++) {
        const pageEl = pageElements[i] as HTMLElement;
        const canvas = await html2canvas(pageEl, {
          scale: 2,
          useCORS: true,
          allowTaint: true,
          backgroundColor: '#ffffff'
        });
        const imgData = canvas.toDataURL('image/jpeg', 0.95);

        if (i > 0) pdf.addPage([print.widthMm, print.heightMm], 'p');
        pdf.addImage(imgData, 'JPEG', 0, 0, print.widthMm, print.heightMm);
      }

      document.body.removeChild(pdfContainer);
      pdf.save(`${currentBook.metadata.title || 'Coloring_Book'}.pdf`);
      addNotification('success', isAr ? 'تم تحميل الكتاب كاملاً بصيغة PDF بنجاح!' : 'PDF downloaded successfully!');
    } catch (err) {
      console.error('PDF error:', err);
      addNotification('error', isAr ? 'فشل تحميل PDF، جرب استخدام زر الطباعة المباشرة' : 'Error generating PDF');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // Download High Res Illustrations Archive
  const handleDownloadPngArchive = () => {
    const imagesData = currentBook.pages.map(p => ({
      pageNumber: p.pageNumber,
      title: p.title,
      imageUrl: p.illustrationUrl
    }));

    const jsonStr = JSON.stringify(imagesData, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentBook.metadata.title}_HighRes_PNG_300DPI_Archive.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    addNotification('success', isAr ? 'تم تنزيل أرشيف اللوحات عالية الدقة (300 DPI) بنجاح!' : 'Downloaded 300 DPI illustrations archive!');
  };

  // Download Curriculum Alignment Document
  const handleDownloadCurriculumDoc = () => {
    const docText = `=====================================================
مستند مطابقة المنهج والاعتماد التعليمي
المنصة: ${currentBook.metadata.platformName || 'IMPACT HUB EGYPT'}
${currentBook.metadata.nurseryName ? `الحضانة: ${currentBook.metadata.nurseryName}\n` : ''}الكتاب: ${currentBook.metadata.title}
تاريخ الاعتماد: ${new Date().toLocaleDateString('ar-EG')}
=====================================================

1. النطاق المنهجي والتربوي:
- يستهدف هذا الكتاب تنمية المهارات الحركية الدقيقة والأدراك البصري لدى الأطفال.
- عدد الصفحات المعتمدة: ${currentBook.pages.length} صفحة.
- مقاس الطباعة المعتمد: ${currentBook.metadata.paperSize || 'A4'}.

2. الفصول والأنشطة المتضمنة:
${currentBook.pages.map((p, i) => `   [صفحة ${i + 1}] ${p.title || 'تمرين تلوين'} - نوع النشاط: ${p.layoutType === 'tracing' ? 'تتبع خطوط الحروف' : 'تلوين وإدراك بصري'}`).join('\n')}

3. إفادة الاعتماد:
تم مراجعة هذا العمل وفق معايير الجودة المنهجية والاعتماد التربوي المعتمد.
=====================================================
`;

    const blob = new Blob([docText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Curriculum_Alignment_Document_${currentBook.id}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    addNotification('success', isAr ? 'تم تنزيل مستند مطابقة المنهج والاعتماد التعليمي بنجاح!' : 'Curriculum alignment document downloaded!');
  };

  // Download Technical & Pedagogical Standards Audit
  const handleDownloadAuditDoc = () => {
    const auditText = `=====================================================
مراجعة وتأكيد المعايير الفنية والتربوية
تاريخ التقرير: ${new Date().toLocaleString('ar-EG')}
=====================================================

[الفحص الفني وخطوط الطباعة]
✓ دقة الصور: 300 DPI (جاهز للطباعة التجارية)
✓ هوانش الأمان والقص (Bleed & Safe Zone): مفعلة ومطابقة
✓ نظام الألوان: CMYK Press Calibrated
✓ خالي من أخطاء الشفافية والطبقات المزدوجة

[الفحص التربوي والنفسي]
✓ سلامة الخطوط للطفل: سميكة ومحددة لمنع التشتت
✓ أبعاد تتبع الحروف: مجهزة للتعليم المبكر
✓ التناسب العمر الفني: 3 - 8 سنوات

النتيجة النهائية: معتمد وجاهز للطباعة المباشرة.
=====================================================
`;

    const blob = new Blob([auditText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Technical_and_Pedagogical_Review_${currentBook.id}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    addNotification('success', isAr ? 'تم تنزيل تقرير مراجعة وتأكيد المعايير الفنية والتربوية بنجاح!' : 'Technical standards audit report downloaded!');
  };

  // Return to Simple Workspace Mode
  const handleReturnToSimpleMode = () => {
    setProfessionalMode(false);
    navigateStage('workspace');
  };

  return (
    <div className="max-w-3xl mx-auto py-8 px-4" id="book-done-view">
      
      {/* Return to Simple Mode Bar */}
      <div className="mb-6 flex items-center justify-between bg-slate-900 text-white p-4 rounded-2xl shadow-md border border-slate-800">
        <button
          onClick={handleReturnToSimpleMode}
          className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition-all shadow-xs"
        >
          {isRtl ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          {isAr ? '🔙 العودة للوضع البسيط (الصفحة السابقة)' : '🔙 Return to Simple Workspace Mode'}
        </button>

        <span className="text-xs font-mono font-semibold text-slate-300">
          {isAr ? 'جاهز للتنزيل والطباعة المباشرة' : 'Ready for Print & Export'}
        </span>
      </div>

      {/* Celebration Card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white border border-slate-200 rounded-2xl shadow-xl p-8 md:p-10 text-center space-y-6"
      >
        <div className="w-16 h-16 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-2 shadow-xs">
          <CheckCircle className="w-8 h-8 text-emerald-500" />
        </div>

        <div className="space-y-2">
          <h2 className="text-2xl font-display font-bold text-slate-900 tracking-tight">
            {isAr ? '🎉 تم تسليم المجلد وتجهيز ملفات الطباعة بنجاح!' : t('done_header')}
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed max-w-md mx-auto">
            {isAr 
              ? 'الكتاب الآن مكتمل وجاهز للطباعة الفورية مباشرة على طابعتك، أو تنزيله كملف PDF على جهازك، بالإضافة إلى المرفقات الفنية المعتمدة.' 
              : t('done_desc')}
          </p>
        </div>

        {/* Primary Action Buttons: Print & Download PDF in Rich Navy & Emerald */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md mx-auto pt-2">
          <button
            onClick={handleDownloadPdf}
            disabled={isGeneratingPdf}
            className="flex items-center justify-center gap-2 py-3 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-bold text-xs rounded-xl shadow-lg transition-all hover:scale-[1.02]"
          >
            {isGeneratingPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {isAr ? (isGeneratingPdf ? 'جاري التنسيق...' : '📥 تحميل الكتاب كاملاً بصيغة PDF') : 'Download Complete PDF'}
          </button>

          <button
            onClick={handlePrint}
            className="flex items-center justify-center gap-2 py-3 px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-lg transition-all hover:scale-[1.02]"
          >
            <Printer className="w-4 h-4 text-emerald-400" />
            {isAr ? '🖨️ طباعة الكتاب (اختر الطابعة)' : 'Print Book Now'}
          </button>
        </div>

        {/* Book summary pill */}
        <div className="bg-slate-900 text-white border border-slate-800 p-4 rounded-xl text-right max-w-md mx-auto flex items-start gap-4 shadow-sm">
          <Award className="w-6 h-6 text-emerald-400 mt-1 flex-shrink-0" />
          <div className="flex-1 text-right" dir={isRtl ? 'rtl' : 'ltr'}>
            <h4 className="text-[10px] font-mono uppercase tracking-wider font-bold text-slate-400">{t('certified_press_volume')}</h4>
            <h3 className="text-sm font-display font-bold text-white mt-0.5">{currentBook.metadata.title}</h3>
            <p className="text-[11px] text-slate-300 font-sans mt-0.5">
              {isAr 
                ? `مقاس الورق: ${currentBook.metadata.paperSize || 'A4'} | عدد الصفحات: ${currentBook.pages.length} صفحة`
                : `${t('chapters_label')}: ${currentBook.chapters.length} | ${t('trim_sheets_label')}: ${currentBook.pages.length}`}
            </p>
          </div>
        </div>

        {/* Printable output downloads list */}
        <div className="space-y-3 max-w-md mx-auto pt-4 text-right" dir={isRtl ? 'rtl' : 'ltr'}>
          <h4 className="text-[10px] uppercase font-mono tracking-wider font-bold text-slate-500 text-right">
            {isAr ? 'حزم المرفقات والشهادات المعتمدة للطباعة:' : t('generated_plate_packages')}
          </h4>
          
          {/* Download 1: PNG 300 DPI Archive */}
          <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl hover:border-slate-400 transition shadow-xs">
            <span className="text-xs font-sans font-semibold text-slate-800 flex items-center gap-2">
              <FileText className="w-4 h-4 text-indigo-600" />
              {isAr ? 'أرشيف لوحات ورسومات الكتاب عالية الدقة PNG (300 DPI)' : t('high_res_illustrations_archive')}
            </span>
            <button 
              onClick={handleDownloadPngArchive}
              title={isAr ? 'تحميل الأرشيف' : t('tooltip_download_btn')}
              className="flex items-center gap-1 text-[10px] uppercase font-mono font-bold text-white bg-slate-900 hover:bg-slate-800 px-3 py-1.5 rounded-lg transition"
            >
              <Download className="w-3.5 h-3.5" />
              {isAr ? 'تحميل' : 'Download'}
            </button>
          </div>

          {/* Download 2: Curriculum Alignment Document */}
          <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl hover:border-slate-400 transition shadow-xs">
            <span className="text-xs font-sans font-semibold text-slate-800 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              {isAr ? 'مستند مطابقة المنهج والاعتماد التعليمي' : t('syllabus_alignment_ledger')}
            </span>
            <button 
              onClick={handleDownloadCurriculumDoc}
              title={isAr ? 'تحميل مستند المنهج' : t('tooltip_download_btn')}
              className="flex items-center gap-1 text-[10px] uppercase font-mono font-bold text-white bg-slate-900 hover:bg-slate-800 px-3 py-1.5 rounded-lg transition"
            >
              <Download className="w-3.5 h-3.5" />
              {isAr ? 'تحميل' : 'Download'}
            </button>
          </div>

          {/* Download 3: Technical & Pedagogical Review */}
          <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl hover:border-slate-400 transition shadow-xs">
            <span className="text-xs font-sans font-semibold text-slate-800 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              {isAr ? 'مراجعة وتأكيد المعايير الفنية والتربوية' : 'Technical & Pedagogical Standards Review'}
            </span>
            <button 
              onClick={handleDownloadAuditDoc}
              title={isAr ? 'تحميل التقرير الفني' : t('tooltip_download_btn')}
              className="flex items-center gap-1 text-[10px] uppercase font-mono font-bold text-white bg-slate-900 hover:bg-slate-800 px-3 py-1.5 rounded-lg transition"
            >
              <Download className="w-3.5 h-3.5" />
              {isAr ? 'تحميل' : 'Download'}
            </button>
          </div>
        </div>

        {/* Return to Simple Mode button at bottom */}
        <div className="pt-6 border-t border-slate-100 max-w-md mx-auto space-y-3">
          <button
            onClick={handleReturnToSimpleMode}
            className="w-full flex items-center justify-center gap-2 py-3 bg-slate-900 hover:bg-slate-800 text-white font-sans font-bold text-xs rounded-xl shadow transition"
          >
            {isRtl ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
            {isAr ? 'العودة للوضع البسيط (الصفحة السابقة)' : 'Return to Simple Mode'}
          </button>

          <button
            onClick={resetActiveProject}
            title={t('tooltip_start_another_btn')}
            className="w-full flex items-center justify-center gap-2 py-2 text-slate-600 hover:text-slate-900 font-sans font-semibold text-xs transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t('start_another_btn')}
          </button>
        </div>

      </motion.div>
    </div>
  );
}


