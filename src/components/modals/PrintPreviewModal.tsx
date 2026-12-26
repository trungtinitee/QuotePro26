import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import { PrintQuoteView } from '../PrintQuoteView';
import { Printer, FileDown, X, Eye, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';

const A4_WIDTH_PX = 794; // 210mm at 96dpi

export const PrintPreviewModal: React.FC = () => {
  const {
    isPrintPreviewOpen,
    closePrintPreview,
    directPrint,
    exportQuoteWord,
    currentQuote,
  } = useApp();

  const viewportRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<number>(100);
  const [sheetSize, setSheetSize] = useState<{ width: number; height: number }>({
    width: A4_WIDTH_PX,
    height: 0,
  });

  const calculateFitZoom = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) return 100;
    const pad = window.innerWidth < 640 ? 24 : 56;
    const available = Math.max(240, viewport.clientWidth - pad);
    const naturalW = sheetRef.current?.offsetWidth || A4_WIDTH_PX;
    return Math.max(35, Math.min(100, Math.floor((available / naturalW) * 100)));
  }, []);

  // Measure actual A4 sheet size via ResizeObserver so scaled wrapper height matches exactly
  useEffect(() => {
    if (!isPrintPreviewOpen) return;
    const el = sheetRef.current;
    if (!el) return;

    const updateSize = () => {
      setSheetSize({
        width: el.offsetWidth || A4_WIDTH_PX,
        height: el.offsetHeight || 0,
      });
    };

    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => updateSize());
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, [isPrintPreviewOpen, currentQuote]);

  // Auto-fit when opening modal on smaller screens
  useEffect(() => {
    if (!isPrintPreviewOpen) return;
    const raf = requestAnimationFrame(() => {
      setZoom(calculateFitZoom());
    });
    return () => cancelAnimationFrame(raf);
  }, [isPrintPreviewOpen, calculateFitZoom]);

  // Close on Escape
  useEffect(() => {
    if (!isPrintPreviewOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePrintPreview();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isPrintPreviewOpen, closePrintPreview]);

  if (!isPrintPreviewOpen) return null;

  const handlePrint = () => {
    directPrint();
  };

  const handleZoomIn = () => setZoom((prev) => Math.min(150, prev + 10));
  const handleZoomOut = () => setZoom((prev) => Math.max(35, prev - 10));
  const handleFitScreen = () => setZoom(calculateFitZoom());
  const handleResetZoom = () => setZoom(100);

  const scale = zoom / 100;
  const scaledW = Math.round((sheetSize.width || A4_WIDTH_PX) * scale);
  const scaledH = sheetSize.height > 0 ? Math.round(sheetSize.height * scale) : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs overflow-hidden animate-in fade-in duration-150 print:hidden"
      onClick={closePrintPreview}
    >
      {/* Top Control Bar */}
      <div
        className="w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-3 sm:px-6 py-2.5 flex items-center justify-between text-slate-800 dark:text-slate-100 shrink-0 z-10 shadow-xs gap-2 transition-colors"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800/70 text-[#0B5D45] dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Eye className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100 truncate">
              Xem trước bản in A4
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Số: <span className="tabular-nums text-[#0B5D45] dark:text-emerald-400 font-semibold">{currentQuote.no || 'Chưa đặt số'}</span>
            </p>
          </div>
        </div>

        {/* Zoom & Action Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap justify-end">
          {/* Zoom Controls */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800/80 rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 text-xs text-slate-700 dark:text-slate-200">
            <button
              type="button"
              onClick={handleZoomOut}
              className="min-h-[34px] min-w-[32px] flex items-center justify-center hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 rounded-md transition"
              title="Thu nhỏ"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleResetZoom}
              className="min-h-[34px] px-2 tabular-nums text-[11px] font-bold hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 rounded-md transition"
              title="Về tỷ lệ chuẩn 100%"
            >
              {zoom}%
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              className="min-h-[34px] min-w-[32px] flex items-center justify-center hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 rounded-md transition"
              title="Phóng to"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleFitScreen}
              className="min-h-[34px] px-2 flex items-center gap-1 hover:text-[#0B5D45] dark:hover:text-emerald-400 hover:bg-white dark:hover:bg-slate-700 rounded-md text-[11px] font-semibold transition border-l border-slate-200/80 dark:border-slate-700 ml-0.5 whitespace-nowrap"
              title="Thu phóng vừa chiều ngang màn hình"
            >
              <Maximize2 className="w-3 h-3" />
              <span className="hidden md:inline">Vừa màn hình</span>
              <span className="md:hidden">Fit</span>
            </button>
          </div>

          {/* Word export button */}
          <button
            type="button"
            onClick={exportQuoteWord}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition active:scale-[0.98] whitespace-nowrap"
            title="Xuất trực tiếp file Word (.docx)"
          >
            <FileDown className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span className="hidden sm:inline">Xuất Word</span>
            <span className="sm:hidden">Word</span>
          </button>

          {/* Print button */}
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg bg-[#0B5D45] hover:bg-[#094a37] dark:bg-emerald-600 dark:hover:bg-emerald-500 active:scale-[0.98] text-white text-xs font-semibold transition shadow-xs whitespace-nowrap"
            title="Mở hộp thoại In hoặc Lưu PDF chuẩn A4"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">In / Lưu PDF</span>
            <span className="sm:hidden">In</span>
          </button>

          {/* Close button */}
          <button
            type="button"
            onClick={closePrintPreview}
            className="min-h-[40px] min-w-[40px] rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition"
            aria-label="Đóng xem trước"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Preview Viewport: Subtle desk backdrop with crisp real-paper A4 sheet */}
      <div
        ref={viewportRef}
        className="flex-1 overflow-auto p-3 sm:p-6 md:p-8 bg-slate-200/70 dark:bg-slate-950/80 transition-colors"
      >
        <div className="min-w-full flex justify-center">
          <div
            className="a4-scale-wrapper relative shrink-0"
            style={
              zoom === 100
                ? { width: '210mm' }
                : {
                    width: `${scaledW}px`,
                    height: scaledH ? `${scaledH}px` : undefined,
                  }
            }
            onClick={(e) => e.stopPropagation()}
          >
            <div
              ref={sheetRef}
              style={{
                width: '210mm',
                transform: zoom === 100 ? 'none' : `scale(${scale})`,
                transformOrigin: 'top left',
                transition: 'transform 0.15s ease-out',
              }}
              className="bg-white text-black shadow-lg dark:shadow-2xl p-6 sm:p-10 md:p-12 rounded-[2px] border border-slate-300/70 dark:border-slate-700/80"
            >
              <PrintQuoteView id="modal-preview-content" isPreview={true} className="p-0" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
