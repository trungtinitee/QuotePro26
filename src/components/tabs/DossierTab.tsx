import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import {
  FolderArchive,
  RefreshCw,
  Printer,
  FileDown,
  Save,
  CheckCircle2,
  FileText,
  RotateCcw,
  Sparkles,
  Building,
  ChevronDown,
  Edit3,
  Eye,
  SlidersHorizontal,
  Check,
  ZoomIn,
  ZoomOut,
  Maximize2,
} from 'lucide-react';
import {
  money,
  moneyPlain,
  formatDecimalInput,
  numberToVietnameseWords,
  dossierDateVN,
  formatDateVN,
} from '../../utils/currency';
import { exportDossierDocToWord } from '../../utils/exportDossierWord';
import { DossierCommon, DossierDocData, DossierState } from '../../types';

export const DOSSIER_TYPES = [
  { id: 'contract', name: 'Hợp đồng kinh tế', short: 'Hợp đồng', code: 'HĐKT' },
  { id: 'deliveryReceipt', name: 'Biên bản giao nhận thiết bị', short: 'Giao nhận', code: 'BBGN' },
  { id: 'handover', name: 'Biên bản bàn giao thiết bị & hồ sơ', short: 'Bàn giao', code: 'BBBG' },
  { id: 'installAcceptance', name: 'Biên bản nghiệm thu lắp đặt', short: 'NT lắp đặt', code: 'NTLĐ' },
  { id: 'completionAcceptance', name: 'Biên bản nghiệm thu hoàn thành', short: 'NT hoàn thành', code: 'NTHT' },
  { id: 'liquidation', name: 'Biên bản thanh lý hợp đồng', short: 'Thanh lý', code: 'BBTL' },
  { id: 'paymentRequest', name: 'Giấy đề nghị thanh toán', short: 'Đề nghị TT', code: 'GĐNTT' },
];

const EditableA4Block: React.FC<{
  blockKey: string;
  defaultText: string;
  isEditing: boolean;
  className?: string;
  tag?: 'div' | 'p' | 'span';
  onSave: (key: string, text: string) => void;
  savedText?: string;
}> = ({
  blockKey,
  defaultText,
  isEditing,
  className = '',
  tag: Tag = 'div',
  onSave,
  savedText,
}) => {
  const content = savedText !== undefined && savedText !== null ? savedText : defaultText;
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ref.current && document.activeElement !== ref.current) {
      ref.current.innerText = content;
    }
  }, [content, blockKey]);

  return (
    <Tag
      ref={ref as any}
      contentEditable={isEditing}
      suppressContentEditableWarning
      onBlur={(e) => {
        const text = e.currentTarget.innerText;
        if (text !== content) {
          onSave(blockKey, text);
        }
      }}
      className={`${className} ${
        isEditing
          ? 'outline-dashed outline-1 outline-amber-500 hover:outline-amber-600 bg-amber-50/40 hover:bg-amber-50/70 p-1.5 rounded cursor-text transition whitespace-pre-wrap'
          : 'whitespace-pre-wrap'
      }`}
      title={isEditing ? 'Nhấp chuột để sửa nội dung văn bản trực tiếp trên trang A4' : undefined}
    >
      {content}
    </Tag>
  );
};

export const DossierTab: React.FC = () => {
  const { currentQuote, updateCurrentQuote, company, showToast, showNotice, saveQuote, printDossier } = useApp();
  const [activeType, setActiveType] = useState<string>('contract');
  const [viewMode, setViewMode] = useState<'preview' | 'form'>('preview');
  const [isInlineEditing, setIsInlineEditing] = useState<boolean>(false);
  const [commonExpanded, setCommonExpanded] = useState<boolean>(false);
  const [zoomScale, setZoomScale] = useState<number>(100);
  const [sheetSize, setSheetSize] = useState<{ width: number; height: number }>({
    width: 794,
    height: 0,
  });
  const previewViewportRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  const calculateFitZoom = React.useCallback(() => {
    const viewport = previewViewportRef.current;
    if (!viewport) return 100;
    const pad = window.innerWidth < 640 ? 20 : 48;
    const available = Math.max(240, viewport.clientWidth - pad);
    const naturalW = previewRef.current?.offsetWidth || 794;
    return Math.max(35, Math.min(100, Math.floor((available / naturalW) * 100)));
  }, []);

  // Measure rendered A4 sheet height & width dynamically so scaled wrapper eliminates blank scroll space
  useEffect(() => {
    const el = previewRef.current;
    if (!el) return;

    const updateSize = () => {
      setSheetSize({
        width: el.offsetWidth || 794,
        height: el.offsetHeight || 0,
      });
    };

    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => updateSize());
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, [activeType, viewMode, currentQuote]);

  // Auto-fit on mount / resize when viewport is narrower than A4
  useEffect(() => {
    const applyAutoFit = () => {
      const fit = calculateFitZoom();
      setZoomScale((prev) => (window.innerWidth < 900 ? fit : prev < fit ? fit : prev));
    };
    const raf = requestAnimationFrame(() => {
      setZoomScale(calculateFitZoom());
    });
    window.addEventListener('resize', applyAutoFit);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', applyAutoFit);
    };
  }, [calculateFitZoom]);

  // Financial calculations
  const subtotal = useMemo(() => {
    return (currentQuote.rows || [])
      .filter((r) => r.type === 'item')
      .reduce((s, r) => s + (Number(r.price) || 0) * (Number(r.qty) || 0), 0);
  }, [currentQuote.rows]);

  const discountAmount = useMemo(() => {
    if (!currentQuote.discountEnabled) return 0;
    if (currentQuote.discountType === 'amount') {
      return Math.min(subtotal, Math.max(0, Number(currentQuote.discountValue) || 0));
    }
    return Math.min(subtotal, Math.max(0, (subtotal * (Number(currentQuote.discountValue) || 0)) / 100));
  }, [currentQuote.discountEnabled, currentQuote.discountType, currentQuote.discountValue, subtotal]);

  const taxable = Math.max(0, subtotal - discountAmount);
  const vatAmount = (taxable * (Number(currentQuote.vat) || 0)) / 100;
  const grandTotal = taxable + vatAmount;

  // Initialize dossier defaults (immutable — never mutate existing.docs inside useMemo)
  const dossier: DossierState = useMemo(() => {
    const existing = currentQuote.dossier;
    const roundedGrandTotal = Math.round(grandTotal);
    const defaultAdvanceRate = 30; // 30% default advance

    const common: DossierCommon = {
      contractNo: existing?.common?.contractNo || currentQuote.no || 'HĐ-2026/D-V-N',
      contractDate: existing?.common?.contractDate || currentQuote.date || new Date().toISOString().split('T')[0],
      project: existing?.common?.project || currentQuote.project || 'Cung cấp và lắp đặt thiết bị xử lý nước',
      workTitle: existing?.common?.workTitle || currentQuote.project || 'Cung cấp, lắp đặt và hoàn thiện hệ thống thiết bị',
      location: existing?.common?.location || 'Đồng Tháp',
      executionPeriod: existing?.common?.executionPeriod || '15 ngày kể từ ngày ký hợp đồng và nhận tạm ứng',
      warranty: existing?.common?.warranty || currentQuote.validity || '12 tháng kể từ ngày ký biên bản nghiệm thu đưa vào sử dụng',
      partyA: {
        name: existing?.common?.partyA?.name || currentQuote.company || currentQuote.customer || 'CÔNG TY TNHH KHÁCH HÀNG',
        rep: existing?.common?.partyA?.rep || currentQuote.customer || 'Nguyễn Văn A',
        title: existing?.common?.partyA?.title || 'Giám đốc',
        address: existing?.common?.partyA?.address || currentQuote.address || '',
        phone: existing?.common?.partyA?.phone || currentQuote.phone || '',
        tax: existing?.common?.partyA?.tax || '',
        bank: existing?.common?.partyA?.bank || '',
      },
      partyB: {
        name: existing?.common?.partyB?.name || company.name || '',
        rep: existing?.common?.partyB?.rep || currentQuote.creator || '',
        title: existing?.common?.partyB?.title || 'Giám đốc',
        address: existing?.common?.partyB?.address || company.address || '',
        phone: existing?.common?.partyB?.phone || company.phone || '',
        tax: existing?.common?.partyB?.tax || company.tax || '',
        bank: existing?.common?.partyB?.bank || company.bank || '',
      },
      copiesA: existing?.common?.copiesA || '02',
      copiesB: existing?.common?.copiesB || '02',
    };

    const existingDocs = existing?.docs || {};
    const existingActiveDoc = existingDocs[activeType];
    const contractAdvanceRate = existingDocs.contract?.advanceRate;
    const effectiveAdvanceRate =
      existingActiveDoc?.advanceRate ?? contractAdvanceRate ?? defaultAdvanceRate;

    const autoAdvanceAmount = Math.round((roundedGrandTotal * effectiveAdvanceRate) / 100);
    const resolvedAdvanceAmount =
      existingActiveDoc?.advanceAmountManual && existingActiveDoc.advanceAmount !== undefined
        ? existingActiveDoc.advanceAmount
        : autoAdvanceAmount;
    const resolvedRemainingAmount =
      existingActiveDoc?.remainingAmountManual && existingActiveDoc.remainingAmount !== undefined
        ? existingActiveDoc.remainingAmount
        : Math.max(0, roundedGrandTotal - resolvedAdvanceAmount);

    const activeDocWithDefaults: DossierDocData = {
      no: existingActiveDoc?.no || `${activeType.toUpperCase().slice(0, 4)}-${common.contractNo}`,
      date: existingActiveDoc?.date || common.contractDate,
      location: existingActiveDoc?.location || common.location,
      paymentDays: existingActiveDoc?.paymentDays || '05',
      invoiceNo: existingActiveDoc?.invoiceNo || '0000123',
      invoiceDate: existingActiveDoc?.invoiceDate || common.contractDate,
      handoverTime: existingActiveDoc?.handoverTime || '09 giờ 00 phút',
      acceptanceTime: existingActiveDoc?.acceptanceTime || '14 giờ 30 phút',
      signA: existingActiveDoc?.signA || common.partyA.rep,
      signATitle: existingActiveDoc?.signATitle || common.partyA.title,
      signB: existingActiveDoc?.signB || common.partyB.rep,
      signBTitle: existingActiveDoc?.signBTitle || common.partyB.title,
      senderName: existingActiveDoc?.senderName || common.partyB.rep,
      receiverName: existingActiveDoc?.receiverName || common.partyA.rep,
      accountantName: existingActiveDoc?.accountantName || '',
      conclusion:
        existingActiveDoc?.conclusion ||
        'Đạt yêu cầu kỹ thuật theo hồ sơ thiết kế, thiết bị vận hành ổn định và an toàn.',
      ...(existingActiveDoc || {}),
      advanceRate: effectiveAdvanceRate,
      advanceAmount: resolvedAdvanceAmount,
      remainingAmount: resolvedRemainingAmount,
    };

    const docs: Record<string, DossierDocData> = {
      ...existingDocs,
      [activeType]: activeDocWithDefaults,
    };

    return {
      common,
      docs,
      content: existing?.content || {},
      customTexts: existing?.customTexts || {},
    };
  }, [currentQuote, company, activeType, grandTotal]);

  const currentDocData = dossier.docs[activeType] || {};

  // Update dossier state
  const updateDossier = (patch: Partial<DossierState>) => {
    const updated = {
      ...dossier,
      ...patch,
    };
    updateCurrentQuote({ dossier: updated });
  };

  const updateCommonField = (field: keyof DossierCommon, value: any) => {
    updateDossier({
      common: {
        ...dossier.common,
        [field]: value,
      },
    });
  };

  const updatePartyA = (patch: Partial<DossierCommon['partyA']>) => {
    updateDossier({
      common: {
        ...dossier.common,
        partyA: { ...dossier.common.partyA, ...patch },
      },
    });
  };

  const updatePartyB = (patch: Partial<DossierCommon['partyB']>) => {
    updateDossier({
      common: {
        ...dossier.common,
        partyB: { ...dossier.common.partyB, ...patch },
      },
    });
  };

  const updateDocFields = (patch: Partial<DossierDocData>) => {
    updateDossier({
      docs: {
        ...dossier.docs,
        [activeType]: {
          ...(dossier.docs[activeType] || {}),
          ...patch,
        },
      },
    });
  };

  const updateDocField = (field: keyof DossierDocData, value: any) => {
    updateDocFields({ [field]: value });
  };

  // Direct custom text modification
  const handleCustomTextChange = (key: string, text: string) => {
    updateDossier({
      customTexts: {
        ...(dossier.customTexts || {}),
        [`${activeType}_${key}`]: text,
      },
    });
  };

  const getCustomText = (key: string, defaultText: string) => {
    return dossier.customTexts?.[`${activeType}_${key}`] ?? defaultText;
  };

  // Save dossier to quote officially
  const handleSaveToQuote = () => {
    updateCurrentQuote({ dossier });
    saveQuote();
    showToast(`Đã lưu thành công bộ hồ sơ kinh tế vào báo giá số ${currentQuote.no || ''}!`);
  };

  // Sync from quote
  const syncFromQuote = () => {
    updateDossier({
      common: {
        ...dossier.common,
        contractNo: currentQuote.no || dossier.common.contractNo,
        contractDate: currentQuote.date || dossier.common.contractDate,
        project: currentQuote.project || dossier.common.project,
        workTitle: currentQuote.project || dossier.common.workTitle,
        partyA: {
          ...dossier.common.partyA,
          name: currentQuote.company || currentQuote.customer || dossier.common.partyA.name,
          rep: currentQuote.customer || dossier.common.partyA.rep,
          address: currentQuote.address || dossier.common.partyA.address,
          phone: currentQuote.phone || dossier.common.partyA.phone,
        },
        partyB: {
          ...dossier.common.partyB,
          name: company.name || dossier.common.partyB.name,
          rep: currentQuote.creator || dossier.common.partyB.rep,
          address: company.address || dossier.common.partyB.address,
          phone: company.phone || dossier.common.partyB.phone,
          tax: company.tax || dossier.common.partyB.tax,
          bank: company.bank || dossier.common.partyB.bank,
        },
      },
    });
    showToast('Đã đồng bộ lại thông tin dự án từ báo giá.');
  };

  // Reset custom texts to system defaults
  const handleResetDocument = async () => {
    const ok = await showNotice({
      title: 'Khôi phục nội dung văn bản mẫu chuẩn?',
      message:
        'Bạn có chắc chắn muốn khôi phục nội dung văn bản này về mẫu quy chuẩn ban đầu? Các đoạn văn bản bạn đã sửa trực tiếp trên A4 sẽ được đặt lại.',
      buttons: [
        { label: 'Hủy', value: false, variant: 'secondary' },
        { label: 'Khôi phục mẫu chuẩn', value: true, variant: 'danger' },
      ],
    });
    if (!ok) return;

    const nextCustom = { ...(dossier.customTexts || {}) };
    Object.keys(nextCustom).forEach((k) => {
      if (k.startsWith(`${activeType}_`)) delete nextCustom[k];
    });
    updateDossier({ customTexts: nextCustom });
    showToast('Đã khôi phục nội dung văn bản về mẫu chuẩn.');
  };

  // High quality print
  const handlePrint = () => {
    printDossier();
  };

  // Export Word single dossier document
  const handleExportWord = async () => {
    try {
      const currentDoc = DOSSIER_TYPES.find((d) => d.id === activeType)?.name || 'Hồ sơ';
      const filename = `${DOSSIER_TYPES.find((d) => d.id === activeType)?.code || 'HS'}_${dossier.common.contractNo || 'QuotePro'}`.replace(
        /[^\w\-]+/g,
        '_'
      );
      await exportDossierDocToWord(
        activeType,
        dossier,
        currentQuote,
        company,
        grandTotal,
        filename
      );
      showToast(`Đã xuất thành công ${currentDoc} sang file Word (.docx) chuẩn thể thức.`);
    } catch (e: any) {
      console.error(e);
      showToast('Lỗi xuất Word: ' + (e?.message || e), 'error');
    }
  };

  // Render items table
  const renderDocumentTable = () => {
    const isContract = activeType === 'contract';
    const isDelivery = activeType === 'deliveryReceipt';

    let itemNum = 0;
    return (
      <div className="overflow-x-auto my-3">
        <table className="dossier-table w-full min-w-[580px] border-collapse text-[10pt] font-['Times_New_Roman',serif] border border-black leading-snug">
          <thead>
            <tr className="bg-slate-100 font-bold text-center">
              <th className="border border-black p-1.5 w-10">STT</th>
              <th className="border border-black p-1.5 text-left">Tên hàng hóa, quy cách kỹ thuật chi tiết</th>
              <th className="border border-black p-1.5 w-16">ĐVT</th>
              <th className="border border-black p-1.5 w-16">SL</th>
              {isContract && (
                <>
                  <th className="border border-black p-1.5 w-28 text-right">Đơn giá (đ)</th>
                  <th className="border border-black p-1.5 w-32 text-right">Thành tiền (đ)</th>
                </>
              )}
              {isDelivery && <th className="border border-black p-1.5 w-32">Tình trạng thực tế</th>}
              {!isContract && !isDelivery && (
                <>
                  <th className="border border-black p-1.5 w-28">Kết luận</th>
                  <th className="border border-black p-1.5 w-28">Ghi chú</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {(currentQuote.rows || []).map((r) => {
              if (r.type === 'heading') {
                return (
                  <tr key={r.id} className="font-bold bg-slate-50 break-inside-avoid">
                    <td colSpan={isContract ? 6 : isDelivery ? 5 : 6} className="border border-black p-1.5 uppercase">
                      {r.title}
                    </td>
                  </tr>
                );
              }
              if (r.type === 'subheading') {
                return (
                  <tr key={r.id} className="font-bold italic break-inside-avoid">
                    <td colSpan={isContract ? 6 : isDelivery ? 5 : 6} className="border border-black p-1.5">
                      {r.title}
                    </td>
                  </tr>
                );
              }
              if (r.type === 'subtotal') {
                return null;
              }

              itemNum++;
              const total = (Number(r.price) || 0) * (Number(r.qty) || 0);

              return (
                <tr key={r.id} className="break-inside-avoid">
                  <td className="border border-black p-1.5 text-center">{itemNum}</td>
                  <td className="border border-black p-1.5 align-top">
                    <div className="font-bold">{r.itemName || r.name}</div>
                    {r.itemName && r.name && r.name !== r.itemName && (
                      <div className="text-[9pt] text-slate-700 mt-0.5 whitespace-pre-wrap leading-relaxed">
                        {r.name}
                      </div>
                    )}
                  </td>
                  <td className="border border-black p-1.5 text-center align-top">{r.unit || 'cái'}</td>
                  <td className="border border-black p-1.5 text-center align-top">{formatDecimalInput(r.qty)}</td>
                  {isContract && (
                    <>
                      <td className="border border-black p-1.5 text-right align-top">{moneyPlain(r.price)}</td>
                      <td className="border border-black p-1.5 text-right align-top font-bold">{moneyPlain(total)}</td>
                    </>
                  )}
                  {isDelivery && (
                    <td className="border border-black p-1.5 text-center align-top text-[9pt]">
                      Mới 100%, nguyên đai nguyên kiện, kèm CO/CQ
                    </td>
                  )}
                  {!isContract && !isDelivery && (
                    <>
                      <td className="border border-black p-1.5 text-center align-top font-semibold text-emerald-800">
                        Đạt yêu cầu kỹ thuật
                      </td>
                      <td className="border border-black p-1.5 text-center align-top text-[9pt]">
                        Mới 100%, đồng bộ
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  const activeDocMeta = DOSSIER_TYPES.find((d) => d.id === activeType) || DOSSIER_TYPES[0];

  const scaleFactor = zoomScale / 100;
  const scaledSheetWidth = Math.round((sheetSize.width || 794) * scaleFactor);
  const scaledSheetHeight = sheetSize.height > 0 ? Math.round(sheetSize.height * scaleFactor) : undefined;

  return (
    <div className="space-y-4 sm:space-y-5 pb-12 print:p-0 print:m-0 print:space-y-0 print:pb-0">
      {/* 1. Header Toolbar (Responsive PC/Tablet/Phone) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 sm:p-5 print:hidden transition-colors">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/70 text-[#0B5D45] dark:text-emerald-400 flex items-center justify-center shrink-0">
              <FolderArchive className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-bold text-base sm:text-lg text-slate-900 dark:text-slate-100">
                  Bộ hồ sơ kinh tế &amp; Nghiệm thu thanh lý
                </h2>
                <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold px-2 py-0.5 rounded-md whitespace-nowrap">
                  Nghị định 30/2020/NĐ-CP
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Đầy đủ 7 loại văn bản chuẩn pháp lý: Hợp đồng, Giao nhận, Bàn giao, Nghiệm thu, Thanh lý &amp; Đề nghị TT.
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleSaveToQuote}
              className="px-3.5 py-2 rounded-lg bg-[#0B5D45] hover:bg-[#094a37] dark:bg-emerald-600 dark:hover:bg-emerald-500 active:scale-[0.98] text-white text-xs font-semibold flex items-center gap-1.5 transition shadow-xs min-h-[40px] whitespace-nowrap"
              title="Lưu toàn bộ chỉnh sửa hồ sơ này cùng với báo giá hiện tại"
            >
              <Save className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Lưu hồ sơ</span>
              <span className="sm:hidden">Lưu</span>
            </button>

            <button
              type="button"
              onClick={syncFromQuote}
              className="px-3 py-2 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 active:scale-[0.98] text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition border border-slate-200 dark:border-slate-700 min-h-[40px] whitespace-nowrap"
              title="Đồng bộ lại thông tin dự án, đơn giá và đối tác từ báo giá"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#0B5D45] dark:text-emerald-400" />
              <span className="hidden sm:inline">Đồng bộ</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-2 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 active:scale-[0.98] text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition border border-slate-200 dark:border-slate-700 min-h-[40px] whitespace-nowrap"
              title="In trực tiếp hồ sơ đang chọn ra giấy hoặc xuất file PDF chuẩn A4"
            >
              <Printer className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
              <span>In A4</span>
            </button>

            <button
              type="button"
              onClick={handleExportWord}
              className="px-3 py-2 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 active:scale-[0.98] text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition border border-slate-200 dark:border-slate-700 min-h-[40px] whitespace-nowrap"
              title="Xuất hồ sơ này ra file Word (.docx) chuẩn thể thức"
            >
              <FileDown className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span className="hidden sm:inline">Xuất Word</span>
              <span className="sm:hidden">Word</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Document Selection Tabs (Responsive horizontal slider on phone) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-2 sm:p-2.5 print:hidden transition-colors">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
          {DOSSIER_TYPES.map((d, index) => {
            const isActive = activeType === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setActiveType(d.id)}
                className={`px-3 sm:px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition flex items-center gap-2 shrink-0 min-h-[40px] ${
                  isActive
                    ? 'bg-[#0B5D45] dark:bg-emerald-600 text-white shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700/80'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full text-[10px] flex items-center justify-center font-bold tabular-nums ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {index + 1}
                </span>
                <span className="hidden sm:inline">{d.name}</span>
                <span className="sm:hidden">{d.short}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Common Project Data Card (Collapsible) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden print:hidden transition-colors">
        <button
          type="button"
          onClick={() => setCommonExpanded(!commonExpanded)}
          className="w-full min-h-[48px] px-4 sm:px-5 py-3 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Building className="w-4 h-4 text-[#0B5D45] dark:text-emerald-400 shrink-0" />
            <h3 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100 truncate">
              Dữ liệu pháp nhân &amp; Dự án (Bên A, Bên B, Địa điểm, Hợp đồng)
            </h3>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 font-semibold shrink-0 ml-2 whitespace-nowrap">
            <span>{commonExpanded ? 'Thu gọn' : 'Chỉnh sửa'}</span>
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${
                commonExpanded ? 'rotate-180' : ''
              }`}
            />
          </div>
        </button>

        {commonExpanded && (
          <div className="p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 space-y-4 animate-in fade-in duration-150">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                  Số hợp đồng
                </label>
                <input
                  type="text"
                  value={dossier.common.contractNo}
                  onChange={(e) => updateCommonField('contractNo', e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:border-emerald-600 dark:focus:border-emerald-500 font-bold text-slate-800 dark:text-slate-100 dark:placeholder-slate-400 transition"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                  Ngày hợp đồng
                </label>
                <input
                  type="date"
                  value={dossier.common.contractDate}
                  onChange={(e) => updateCommonField('contractDate', e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:border-emerald-600 dark:focus:border-emerald-500 text-slate-800 dark:text-slate-100 transition"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                  Tên công trình / Hạng mục thực hiện
                </label>
                <input
                  type="text"
                  value={dossier.common.workTitle}
                  onChange={(e) => updateCommonField('workTitle', e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:border-emerald-600 dark:focus:border-emerald-500 font-medium text-slate-800 dark:text-slate-100 dark:placeholder-slate-400 transition"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                  Địa điểm thực hiện
                </label>
                <input
                  type="text"
                  value={dossier.common.location}
                  onChange={(e) => updateCommonField('location', e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:border-emerald-600 dark:focus:border-emerald-500 text-slate-800 dark:text-slate-100 dark:placeholder-slate-400 transition"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                  Thời gian thực hiện
                </label>
                <input
                  type="text"
                  value={dossier.common.executionPeriod}
                  onChange={(e) => updateCommonField('executionPeriod', e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:border-emerald-600 dark:focus:border-emerald-500 text-slate-800 dark:text-slate-100 dark:placeholder-slate-400 transition"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                  Thời hạn bảo hành
                </label>
                <input
                  type="text"
                  value={dossier.common.warranty}
                  onChange={(e) => updateCommonField('warranty', e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:border-emerald-600 dark:focus:border-emerald-500 text-slate-800 dark:text-slate-100 dark:placeholder-slate-400 transition"
                />
              </div>
            </div>

            {/* Parties info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
              {/* Party A */}
              <div className="bg-white dark:bg-slate-900 p-3.5 sm:p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="font-bold text-xs text-blue-900 dark:text-blue-400 uppercase flex items-center justify-between">
                  <span>Bên A – Bên giao thầu (Chủ đầu tư / Khách hàng)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="sm:col-span-2">
                    <label className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold block mb-0.5">Tên đơn vị</label>
                    <input
                      type="text"
                      value={dossier.common.partyA.name}
                      onChange={(e) => updatePartyA({ name: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg font-semibold text-slate-800 dark:text-slate-100 focus:border-emerald-600 dark:focus:border-emerald-500 outline-none transition"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold block mb-0.5">Người đại diện</label>
                    <input
                      type="text"
                      value={dossier.common.partyA.rep}
                      onChange={(e) => updatePartyA({ rep: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:border-emerald-600 dark:focus:border-emerald-500 outline-none font-medium transition"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold block mb-0.5">Chức vụ</label>
                    <input
                      type="text"
                      value={dossier.common.partyA.title}
                      onChange={(e) => updatePartyA({ title: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:border-emerald-600 dark:focus:border-emerald-500 outline-none transition"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold block mb-0.5">Địa chỉ trụ sở</label>
                    <input
                      type="text"
                      value={dossier.common.partyA.address}
                      onChange={(e) => updatePartyA({ address: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:border-emerald-600 dark:focus:border-emerald-500 outline-none transition"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold block mb-0.5">Số điện thoại</label>
                    <input
                      type="text"
                      value={dossier.common.partyA.phone}
                      onChange={(e) => updatePartyA({ phone: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:border-emerald-600 dark:focus:border-emerald-500 outline-none transition"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold block mb-0.5">Mã số thuế</label>
                    <input
                      type="text"
                      value={dossier.common.partyA.tax}
                      onChange={(e) => updatePartyA({ tax: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:border-emerald-600 dark:focus:border-emerald-500 outline-none transition"
                    />
                  </div>
                </div>
              </div>

              {/* Party B */}
              <div className="bg-white dark:bg-slate-900 p-3.5 sm:p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="font-bold text-xs text-emerald-900 dark:text-emerald-400 uppercase flex items-center justify-between">
                  <span>Bên B – Bên nhận thầu (Nhà thầu / Đơn vị lập)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="sm:col-span-2">
                    <label className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold block mb-0.5">Tên đơn vị</label>
                    <input
                      type="text"
                      value={dossier.common.partyB.name}
                      onChange={(e) => updatePartyB({ name: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg font-semibold text-slate-800 dark:text-slate-100 focus:border-emerald-600 dark:focus:border-emerald-500 outline-none transition"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold block mb-0.5">Người đại diện</label>
                    <input
                      type="text"
                      value={dossier.common.partyB.rep}
                      onChange={(e) => updatePartyB({ rep: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:border-emerald-600 dark:focus:border-emerald-500 outline-none font-medium transition"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold block mb-0.5">Chức vụ</label>
                    <input
                      type="text"
                      value={dossier.common.partyB.title}
                      onChange={(e) => updatePartyB({ title: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:border-emerald-600 dark:focus:border-emerald-500 outline-none transition"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold block mb-0.5">Địa chỉ trụ sở</label>
                    <input
                      type="text"
                      value={dossier.common.partyB.address}
                      onChange={(e) => updatePartyB({ address: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:border-emerald-600 dark:focus:border-emerald-500 outline-none transition"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold block mb-0.5">Mã số thuế</label>
                    <input
                      type="text"
                      value={dossier.common.partyB.tax}
                      onChange={(e) => updatePartyB({ tax: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:border-emerald-600 dark:focus:border-emerald-500 outline-none transition"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold block mb-0.5">Tài khoản ngân hàng</label>
                    <input
                      type="text"
                      value={dossier.common.partyB.bank}
                      onChange={(e) => updatePartyB({ bank: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:border-emerald-600 dark:focus:border-emerald-500 outline-none transition"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 4. Action bar with Mode Switch, Zoom Controls (with Fit) & Inline Edit Toggle */}
      <div className="bg-white dark:bg-slate-900 p-2.5 sm:p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-wrap items-center justify-between gap-2.5 print:hidden transition-colors">
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setViewMode('preview')}
            className={`min-h-[34px] px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap ${
              viewMode === 'preview'
                ? 'bg-[#0B5D45] dark:bg-emerald-600 text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Xem văn bản A4</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('form')}
            className={`min-h-[34px] px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap ${
              viewMode === 'form'
                ? 'bg-[#0B5D45] dark:bg-emerald-600 text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Thông số ({activeDocMeta.short})</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          {viewMode === 'preview' && (
            <>
              {/* Zoom Controls with Fit button */}
              <div className="flex items-center bg-slate-100 dark:bg-slate-800/80 rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 text-xs text-slate-700 dark:text-slate-200">
                <button
                  type="button"
                  onClick={() => setZoomScale((prev) => Math.max(35, prev - 10))}
                  className="min-h-[34px] min-w-[32px] flex items-center justify-center hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 rounded-md transition"
                  title="Thu nhỏ"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomScale(100)}
                  className="min-h-[34px] px-2 tabular-nums text-[11px] font-bold hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 rounded-md transition"
                  title="Về tỷ lệ chuẩn 100%"
                >
                  {zoomScale}%
                </button>
                <button
                  type="button"
                  onClick={() => setZoomScale((prev) => Math.min(150, prev + 10))}
                  className="min-h-[34px] min-w-[32px] flex items-center justify-center hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 rounded-md transition"
                  title="Phóng to"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomScale(calculateFitZoom())}
                  className="min-h-[34px] px-2 flex items-center gap-1 hover:text-[#0B5D45] dark:hover:text-emerald-400 hover:bg-white dark:hover:bg-slate-700 rounded-md text-[11px] font-semibold transition border-l border-slate-200/80 dark:border-slate-700 ml-0.5 whitespace-nowrap"
                  title="Thu phóng vừa chiều ngang màn hình"
                >
                  <Maximize2 className="w-3 h-3" />
                  <span className="hidden sm:inline">Vừa màn hình</span>
                  <span className="sm:hidden">Fit</span>
                </button>
              </div>

              {/* Inline Edit Toggle */}
              <button
                type="button"
                onClick={() => setIsInlineEditing(!isInlineEditing)}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition border whitespace-nowrap ${
                  isInlineEditing
                    ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-950 dark:text-amber-200 border-amber-300 dark:border-amber-700 ring-2 ring-amber-400/30'
                    : 'bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
                title="Cho phép nhấp chuột sửa trực tiếp câu từ ngay trên trang A4"
              >
                <Edit3 className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                <span className="hidden sm:inline">{isInlineEditing ? 'Đang sửa trực tiếp' : 'Sửa trực tiếp trên A4'}</span>
                <span className="sm:hidden">{isInlineEditing ? 'Đang sửa' : 'Sửa A4'}</span>
              </button>

              {/* Reset text */}
              <button
                type="button"
                onClick={handleResetDocument}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium border border-slate-200 dark:border-slate-700 transition"
                title="Khôi phục câu từ về mẫu chuẩn"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* 5. Document Specific Form Mode */}
      {viewMode === 'form' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-4 sm:p-6 space-y-4 animate-in fade-in duration-150 print:hidden">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="font-bold text-sm sm:text-base text-slate-800 dark:text-slate-100">
              Tùy chỉnh thông số văn bản: {activeDocMeta.name}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Các thông số tại đây sẽ tự động liên kết và điền vào các vị trí tương ứng trong biểu mẫu A4.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 text-xs">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                Số văn bản / Số biên bản
              </label>
              <input
                type="text"
                value={currentDocData.no || ''}
                onChange={(e) => updateDocField('no', e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:border-emerald-600 dark:focus:border-emerald-500 font-bold text-slate-800 dark:text-slate-100 transition"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                Ngày lập văn bản
              </label>
              <input
                type="date"
                value={currentDocData.date || dossier.common.contractDate}
                onChange={(e) => updateDocField('date', e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:border-emerald-600 dark:focus:border-emerald-500 text-slate-800 dark:text-slate-100 transition"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                Địa điểm lập
              </label>
              <input
                type="text"
                value={currentDocData.location || dossier.common.location}
                onChange={(e) => updateDocField('location', e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:border-emerald-600 dark:focus:border-emerald-500 text-slate-800 dark:text-slate-100 transition"
              />
            </div>

            {activeType === 'contract' && (
              <>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                    Tỷ lệ tạm ứng đợt 1 (%)
                  </label>
                  <input
                    type="number"
                    value={currentDocData.advanceRate ?? 30}
                    onChange={(e) => {
                      const rate = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                      const roundedTotal = Math.round(grandTotal);
                      const adv = Math.round((roundedTotal * rate) / 100);
                      updateDocFields({
                        advanceRate: rate,
                        advanceAmount: adv,
                        remainingAmount: Math.max(0, roundedTotal - adv),
                        advanceAmountManual: false,
                        remainingAmountManual: false,
                      });
                    }}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:border-emerald-600 dark:focus:border-emerald-500 font-bold text-slate-800 dark:text-slate-100 tabular-nums transition"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                    Thời hạn thanh toán sau nghiệm thu (ngày)
                  </label>
                  <input
                    type="text"
                    value={currentDocData.paymentDays || '05'}
                    onChange={(e) => updateDocField('paymentDays', e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:border-emerald-600 dark:focus:border-emerald-500 font-bold text-slate-800 dark:text-slate-100 tabular-nums transition"
                  />
                </div>
              </>
            )}

            {(activeType === 'liquidation' || activeType === 'paymentRequest') && (
              <>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                    Số tiền Bên A đã tạm ứng (đ)
                  </label>
                  <input
                    type="number"
                    value={currentDocData.advanceAmount ?? Math.round((Math.round(grandTotal) * (currentDocData.advanceRate ?? 30)) / 100)}
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      const roundedTotal = Math.round(grandTotal);
                      if (raw === '') {
                        const autoAdv = Math.round((roundedTotal * (currentDocData.advanceRate ?? 30)) / 100);
                        updateDocFields({
                          advanceAmount: autoAdv,
                          advanceAmountManual: false,
                          remainingAmount: Math.max(0, roundedTotal - autoAdv),
                          remainingAmountManual: false,
                        });
                        return;
                      }
                      const val = Math.max(0, Number(raw) || 0);
                      updateDocFields({
                        advanceAmount: val,
                        advanceAmountManual: true,
                        remainingAmount: Math.max(0, roundedTotal - val),
                        remainingAmountManual: false,
                      });
                    }}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:border-emerald-600 dark:focus:border-emerald-500 font-bold text-slate-800 dark:text-slate-100 tabular-nums transition"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                    Số tiền còn lại phải thanh toán (đ)
                  </label>
                  <input
                    type="number"
                    value={currentDocData.remainingAmount ?? Math.max(0, Math.round(grandTotal) - (currentDocData.advanceAmount ?? 0))}
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      const roundedTotal = Math.round(grandTotal);
                      if (raw === '') {
                        updateDocFields({
                          remainingAmount: Math.max(0, roundedTotal - (currentDocData.advanceAmount ?? 0)),
                          remainingAmountManual: false,
                        });
                        return;
                      }
                      updateDocFields({
                        remainingAmount: Math.max(0, Number(raw) || 0),
                        remainingAmountManual: true,
                      });
                    }}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:border-emerald-600 dark:focus:border-emerald-500 font-bold text-emerald-800 dark:text-emerald-400 tabular-nums transition"
                  />
                </div>

                {activeType === 'paymentRequest' && (
                  <>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                        Số Hóa đơn GTGT
                      </label>
                      <input
                        type="text"
                        value={currentDocData.invoiceNo || '0000123'}
                        onChange={(e) => updateDocField('invoiceNo', e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:border-emerald-600 dark:focus:border-emerald-500 font-bold text-slate-800 dark:text-slate-100 transition"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                        Ngày hóa đơn GTGT
                      </label>
                      <input
                        type="date"
                        value={currentDocData.invoiceDate || dossier.common.contractDate}
                        onChange={(e) => updateDocField('invoiceDate', e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:border-emerald-600 dark:focus:border-emerald-500 text-slate-800 dark:text-slate-100 transition"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                        Họ tên Kế toán trưởng (tùy chọn)
                      </label>
                      <input
                        type="text"
                        value={currentDocData.accountantName || ''}
                        onChange={(e) => updateDocField('accountantName', e.target.value)}
                        placeholder="Để trống nếu ký tay..."
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:border-emerald-600 dark:focus:border-emerald-500 text-slate-800 dark:text-slate-100 dark:placeholder-slate-400 font-medium transition"
                      />
                    </div>
                  </>
                )}
              </>
            )}

            {(activeType === 'deliveryReceipt' || activeType === 'handover' || activeType === 'installAcceptance' || activeType === 'completionAcceptance') && (
              <>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                    Người giao hàng / Kỹ thuật Bên B
                  </label>
                  <input
                    type="text"
                    value={currentDocData.senderName || dossier.common.partyB.rep}
                    onChange={(e) => updateDocField('senderName', e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:border-emerald-600 dark:focus:border-emerald-500 text-slate-800 dark:text-slate-100 font-medium transition"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                    Người nhận hàng / Kỹ thuật Bên A
                  </label>
                  <input
                    type="text"
                    value={currentDocData.receiverName || dossier.common.partyA.rep}
                    onChange={(e) => updateDocField('receiverName', e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:border-emerald-600 dark:focus:border-emerald-500 text-slate-800 dark:text-slate-100 font-medium transition"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                    Đánh giá &amp; Kết luận nghiệm thu
                  </label>
                  <input
                    type="text"
                    value={currentDocData.conclusion || 'Đạt yêu cầu kỹ thuật theo hồ sơ thiết kế, thiết bị vận hành ổn định và an toàn.'}
                    onChange={(e) => updateDocField('conclusion', e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:border-emerald-600 dark:focus:border-emerald-500 text-slate-800 dark:text-slate-100 font-medium transition"
                  />
                </div>
              </>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
            <button
              type="button"
              onClick={() => {
                setViewMode('preview');
                showToast('Đã áp dụng các thông số vào biểu mẫu A4.');
              }}
              className="px-4 py-2 rounded-xl bg-[#0B5D45] hover:bg-[#094a37] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold transition flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>Áp dụng và xem văn bản A4</span>
            </button>
          </div>
        </div>
      )}

      {/* 6. Live Administrative Document Preview (Realistic A4 Paper on Subtle Desk) */}
      <div
        ref={previewViewportRef}
        className="w-full overflow-auto py-4 sm:py-6 px-2.5 sm:px-6 bg-slate-200/70 dark:bg-slate-950/80 rounded-xl border border-slate-300/60 dark:border-slate-800 print:p-0 print:m-0 print:bg-transparent print:border-none print:rounded-none print:overflow-visible print:block print:w-full transition-colors"
      >
        {isInlineEditing && (
          <div className="w-full max-w-[210mm] mx-auto bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800/80 text-amber-950 dark:text-amber-200 rounded-xl px-4 py-3 mb-4 flex flex-col sm:flex-row sm:items-center justify-between text-xs shadow-xs animate-in fade-in gap-2.5 shrink-0 print:hidden">
            <div className="flex items-start sm:items-center gap-2">
              <Edit3 className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
              <span>
                <strong>Chế độ sửa trực tiếp trên A4 đang bật:</strong> Nhấp vào bất kỳ đoạn văn bản có viền nét đứt màu vàng để chỉnh sửa trực tiếp, sau đó nhấn <strong>Lưu hồ sơ</strong>.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
              <button
                type="button"
                onClick={handleSaveToQuote}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0B5D45] hover:bg-[#094a37] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-semibold transition shadow-xs whitespace-nowrap"
              >
                Lưu hồ sơ
              </button>
              <button
                type="button"
                onClick={() => setIsInlineEditing(false)}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-slate-700 text-amber-950 dark:text-amber-200 font-semibold transition whitespace-nowrap"
              >
                Xong
              </button>
            </div>
          </div>
        )}

        <div className="min-w-full flex justify-center print:block print:w-full">
          <div
            className="a4-scale-wrapper relative shrink-0 print:w-full print:h-auto"
            style={
              zoomScale === 100
                ? { width: '210mm' }
                : {
                    width: `${scaledSheetWidth}px`,
                    height: scaledSheetHeight ? `${scaledSheetHeight}px` : undefined,
                  }
            }
          >
            <div
              ref={previewRef}
              id="dossier-print-root"
              style={{
                width: '210mm',
                transform: zoomScale === 100 ? 'none' : `scale(${scaleFactor})`,
                transformOrigin: 'top left',
                transition: 'transform 0.15s ease-out',
              }}
              className="bg-white text-black shadow-lg dark:shadow-2xl p-6 sm:p-12 md:p-14 rounded-[2px] border border-slate-300/70 dark:border-slate-700/80 font-['Times_New_Roman',serif] text-[13pt] leading-[1.4] print:p-0 print:m-0 print:border-none print:shadow-none print:w-full print:min-w-0 print:rounded-none print:my-0"
            >
          {/* Header Quốc hiệu - Tiêu ngữ & Đơn vị theo chuẩn Nghị định 30/2020/NĐ-CP */}
          <div className="grid grid-cols-2 gap-4 items-start mb-6 text-center">
            <div>
              <div
                contentEditable={isInlineEditing}
                suppressContentEditableWarning
                onBlur={(e) => handleCustomTextChange('partyB_name', e.currentTarget.innerText)}
                className={`font-bold text-[11.5pt] uppercase tracking-tight ${isInlineEditing ? 'outline-dashed outline-amber-400 p-0.5' : ''}`}
              >
                {getCustomText('partyB_name', dossier.common.partyB.name || company.name || '')}
              </div>
              <div className="w-24 h-[1px] bg-black mx-auto my-1.5" />
              <div className="text-[11pt]">
                Số: {currentDocData.no || `${activeDocMeta.code}/${dossier.common.contractNo}`}
              </div>
            </div>

            <div>
              <div className="font-bold text-[11.5pt] uppercase whitespace-nowrap">
                CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
              </div>
              <div className="font-bold text-[12.5pt]">Độc lập - Tự do - Hạnh phúc</div>
              <div className="w-32 h-[1px] bg-black mx-auto my-1.5" />
              <div className="italic text-[11.5pt] mt-1">
                {dossier.common.location && `${dossier.common.location}, `}
                {dossierDateVN(currentDocData.date || dossier.common.contractDate)}
              </div>
            </div>
          </div>

          {/* DOCUMENT 1: HỢP ĐỒNG KINH TẾ */}
          {activeType === 'contract' && (
            <div>
              <div className="text-center my-6">
                <h1 className="dossier-doc-title text-[16pt] font-bold uppercase tracking-tight">
                  HỢP ĐỒNG KINH TẾ
                </h1>
                <div className="dossier-doc-subtitle text-[13pt] font-bold italic mt-1 border-b border-black pb-1.5 inline-block">
                  V/v: {dossier.common.workTitle || dossier.common.project}
                </div>
              </div>

              <div className="space-y-2 text-justify">
                <EditableA4Block
                  blockKey="basis"
                  defaultText={`- Căn cứ Bộ Luật Dân sự số 91/2015/QH13 ngày 24 tháng 11 năm 2015 của Quốc hội nước Cộng hòa xã hội chủ nghĩa Việt Nam;
- Căn cứ Luật Thương mại số 36/2005/QH11 ngày 14 tháng 06 năm 2005 của Quốc hội nước Cộng hòa xã hội chủ nghĩa Việt Nam;
- Căn cứ vào Bảng báo giá đã được Bên A phê duyệt và chấp thuận ký hợp đồng;
- Căn cứ vào nhu cầu thực tế của Bên A và năng lực đáp ứng của Bên B.`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_basis`]}
                  className="space-y-1"
                />

                <EditableA4Block
                  blockKey="intro"
                  defaultText={`Hôm nay, ${dossierDateVN(dossier.common.contractDate)}, tại ${dossier.common.location}, hai bên chúng tôi gồm có:`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_intro`]}
                  className="pt-2"
                  tag="p"
                />

                {/* Parties */}
                <div className="dossier-party space-y-1.5 my-3">
                  <div className="font-bold uppercase">1. ĐẠI DIỆN BÊN GIAO THẦU (BÊN A):</div>
                  <div>- Tên đơn vị: <strong>{dossier.common.partyA.name}</strong></div>
                  <div>- Người đại diện: <strong>{dossier.common.partyA.rep}</strong> &nbsp;&nbsp;&nbsp;&nbsp; Chức vụ: {dossier.common.partyA.title}</div>
                  <div>- Địa chỉ trụ sở: {dossier.common.partyA.address}</div>
                  <div>- Số điện thoại: {dossier.common.partyA.phone || '—'} &nbsp;&nbsp;&nbsp;&nbsp; Mã số thuế: {dossier.common.partyA.tax || '—'}</div>
                </div>

                <div className="dossier-party space-y-1.5 my-3">
                  <div className="font-bold uppercase">2. ĐẠI DIỆN BÊN NHẬN THẦU (BÊN B):</div>
                  <div>- Tên đơn vị: <strong>{dossier.common.partyB.name}</strong></div>
                  <div>- Người đại diện: <strong>{dossier.common.partyB.rep}</strong> &nbsp;&nbsp;&nbsp;&nbsp; Chức vụ: {dossier.common.partyB.title}</div>
                  <div>- Địa chỉ trụ sở: {dossier.common.partyB.address}</div>
                  <div>- Số điện thoại: {dossier.common.partyB.phone} &nbsp;&nbsp;&nbsp;&nbsp; Mã số thuế: {dossier.common.partyB.tax}</div>
                  <div>- Tài khoản ngân hàng: {dossier.common.partyB.bank}</div>
                </div>

                <p className="pt-2">
                  Hai bên cùng nhau bàn bạc và thống nhất ký kết hợp đồng kinh tế với các điều khoản cụ thể sau đây:
                </p>

                {/* Article 1 */}
                <div className="font-bold pt-2">Điều 1. Nội dung công việc và danh mục thiết bị</div>
                <EditableA4Block
                  blockKey="article1"
                  defaultText={`Bên B nhận thực hiện công việc ${dossier.common.workTitle || dossier.common.project} cho Bên A theo chi tiết khối lượng, quy cách và đơn giá như sau:`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_article1`]}
                  tag="p"
                />

                {renderDocumentTable()}

                <div className="font-bold my-2 text-right">
                  Tổng giá trị thanh toán: {money(grandTotal)} (Đã bao gồm thuế GTGT {formatDecimalInput(currentQuote.vat)}%)
                </div>
                <div className="italic mb-3">
                  (Bằng chữ: {numberToVietnameseWords(grandTotal)})
                </div>

                {/* Article 2 */}
                <div className="font-bold pt-2">Điều 2. Giá trị hợp đồng và Phương thức thanh toán</div>
                <EditableA4Block
                  blockKey="article2"
                  defaultText={`- Tổng giá trị hợp đồng trọn gói là: ${moneyPlain(grandTotal)} đồng (Bằng chữ: ${numberToVietnameseWords(grandTotal)}). Giá trên đã bao gồm thuế GTGT, chi phí vận chuyển, lắp đặt, bảo hành và các chi phí liên quan.
- Phương thức thanh toán: Chuyển khoản vào tài khoản ngân hàng của Bên B.
- Tiến độ thanh toán:
+ Đợt 1: Bên A tạm ứng ${currentDocData.advanceRate ?? 30}% giá trị hợp đồng, tương đương ${moneyPlain(currentDocData.advanceAmount ?? Math.round((Math.round(grandTotal) * (currentDocData.advanceRate ?? 30)) / 100))} đồng ngay sau khi ký hợp đồng để Bên B chuẩn bị vật tư thiết bị.
+ Đợt 2: Bên A thanh toán ${100 - (currentDocData.advanceRate ?? 30)}% giá trị còn lại, tương đương ${moneyPlain(currentDocData.remainingAmount ?? Math.max(0, Math.round(grandTotal) - (currentDocData.advanceAmount ?? 0)))} đồng trong vòng ${currentDocData.paymentDays || '05'} ngày làm việc kể từ ngày ký Biên bản nghiệm thu hoàn thành đưa vào sử dụng và nhận đầy đủ hóa đơn GTGT hợp lệ.`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_article2`]}
                />

                {/* Article 3 */}
                <div className="font-bold pt-2">Điều 3. Thời gian, tiến độ và địa điểm thực hiện</div>
                <EditableA4Block
                  blockKey="article3"
                  defaultText={`- Thời gian thi công, thực hiện: ${dossier.common.executionPeriod}.
- Địa điểm bàn giao và lắp đặt: ${dossier.common.location}.
- Thời hạn bảo hành: ${dossier.common.warranty}.`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_article3`]}
                />

                {/* Article 4 */}
                <div className="font-bold pt-2">Điều 4. Tiêu chuẩn kỹ thuật và nghiệm thu bàn giao</div>
                <EditableA4Block
                  blockKey="article4"
                  defaultText={`- Hàng hóa, thiết bị cung cấp mới 100%, đúng nhãn hiệu, chủng loại và các thông số kỹ thuật đã cam kết, có đầy đủ chứng chỉ chất lượng xuất xưởng CO/CQ (nếu có).
- Sau khi hoàn thành lắp đặt, hai bên sẽ tiến hành chạy thử liên động và ký Biên bản nghiệm thu hoàn thành đưa vào sử dụng chính thức.`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_article4`]}
                />

                {/* Article 5 */}
                <div className="font-bold pt-2">Điều 5. Quyền và nghĩa vụ của các bên</div>
                <EditableA4Block
                  blockKey="article5"
                  defaultText={`- Quyền và nghĩa vụ của Bên A: Bàn giao mặt bằng thi công, cung cấp nguồn điện nước phục vụ thi công chạy thử; cử cán bộ giám sát và nghiệm thu; thực hiện thanh toán đúng tiến độ đã thỏa thuận.
- Quyền và nghĩa vụ của Bên B: Cung cấp thiết bị, vật tư đúng chủng loại và tiến độ; thi công đảm bảo an toàn lao động và vệ sinh môi trường; xuất hóa đơn tài chính hợp lệ cho Bên A; chịu trách nhiệm bảo hành thiết bị theo đúng cam kết.`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_article5`]}
                />

                {/* Article 6 */}
                <div className="font-bold pt-2">Điều 6. Điều khoản thi hành</div>
                <EditableA4Block
                  blockKey="article6"
                  defaultText={`- Hai bên cam kết thực hiện nghiêm túc mọi điều khoản đã thỏa thuận trong hợp đồng. Mọi sửa đổi, bổ sung phải được lập thành văn bản hoặc phụ lục hợp đồng.
- Hợp đồng này có hiệu lực kể từ ngày ký và được lập thành ${Number(dossier.common.copiesA || 2) + Number(dossier.common.copiesB || 2)} bản, Bên A giữ ${dossier.common.copiesA || '02'} bản, Bên B giữ ${dossier.common.copiesB || '02'} bản có giá trị pháp lý như nhau./.`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_article6`]}
                />
              </div>

              {/* Signatures */}
              <div className="dossier-sign-grid grid grid-cols-2 gap-8 text-center mt-8 pt-4 break-inside-avoid">
                <div className="dossier-sign">
                  <div className="font-bold uppercase">ĐẠI DIỆN BÊN B</div>
                  <div className="italic text-[11pt]">{dossier.common.partyB.title || 'Giám đốc'}</div>
                  <div className="space h-20" />
                  <div className="font-bold">{dossier.common.partyB.rep}</div>
                </div>

                <div className="dossier-sign">
                  <div className="font-bold uppercase">ĐẠI DIỆN BÊN A</div>
                  <div className="italic text-[11pt]">{dossier.common.partyA.title || 'Giám đốc'}</div>
                  <div className="space h-20" />
                  <div className="font-bold">{dossier.common.partyA.rep}</div>
                </div>
              </div>
            </div>
          )}

          {/* DOCUMENT 2: BIÊN BẢN GIAO NHẬN THIẾT BỊ VÀ VẬT TƯ */}
          {activeType === 'deliveryReceipt' && (
            <div>
              <div className="text-center my-6">
                <h1 className="dossier-doc-title text-[16pt] font-bold uppercase tracking-tight">
                  BIÊN BẢN GIAO NHẬN THIẾT BỊ VÀ VẬT TƯ
                </h1>
                <div className="dossier-doc-subtitle text-[12.5pt] font-bold italic mt-1">
                  Căn cứ Hợp đồng kinh tế số: {dossier.common.contractNo} ngày {formatDateVN(dossier.common.contractDate)}
                </div>
              </div>

              <div className="space-y-2 text-justify">
                <EditableA4Block
                  blockKey="intro"
                  defaultText={`Hôm nay, vào lúc ${currentDocData.handoverTime || '09 giờ 00 phút'} ngày ${formatDateVN(currentDocData.date || dossier.common.contractDate)}, tại ${currentDocData.location || dossier.common.location}.
Chúng tôi gồm các đại diện có mặt dưới đây:
1. ĐẠI DIỆN BÊN GIAO (BÊN B): ${dossier.common.partyB.name}
- Ông/Bà: ${currentDocData.senderName || dossier.common.partyB.rep}        Chức vụ: ${dossier.common.partyB.title || 'Kỹ thuật viên'}
2. ĐẠI DIỆN BÊN NHẬN (BÊN A): ${dossier.common.partyA.name}
- Ông/Bà: ${currentDocData.receiverName || dossier.common.partyA.rep}        Chức vụ: ${dossier.common.partyA.title || 'Thủ kho / Phụ trách'}
Hai bên tiến hành kiểm đếm và giao nhận số lượng thiết bị, hàng hóa phục vụ thi công công trình theo bảng kê chi tiết dưới đây:`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_intro`]}
                />

                {renderDocumentTable()}

                <div className="font-bold pt-2">Ý kiến nhận xét &amp; Đánh giá ngoại quan:</div>
                <EditableA4Block
                  blockKey="remarks"
                  defaultText={`- Toàn bộ thiết bị, vật tư được giao nhận đầy đủ về chủng loại và số lượng theo hợp đồng.
- Tình trạng hàng hóa: Mới 100%, nguyên đai nguyên kiện, không bị móp méo, trầy xước hay rách hỏng tem niêm phong.
- Kèm theo: Đầy đủ chứng chỉ CO/CQ và tài liệu hướng dẫn lắp đặt của nhà sản xuất.`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_remarks`]}
                />

                <EditableA4Block
                  blockKey="conclusion"
                  defaultText={`Kể từ thời điểm ký biên bản này, Bên A có trách nhiệm quản lý, bảo quản an toàn hàng hóa tại công trình. Biên bản được lập thành 02 bản, mỗi bên giữ 01 bản làm cơ sở thực hiện các bước tiếp theo./.`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_conclusion`]}
                  tag="p"
                />
              </div>

              <div className="dossier-sign-grid grid grid-cols-2 gap-8 text-center mt-8 pt-4 break-inside-avoid">
                <div className="dossier-sign">
                  <div className="font-bold uppercase">ĐẠI DIỆN BÊN GIAO</div>
                  <div className="italic text-[11pt]">(Ký, ghi rõ họ tên)</div>
                  <div className="space h-20" />
                  <div className="font-bold">{currentDocData.senderName || dossier.common.partyB.rep}</div>
                </div>

                <div className="dossier-sign">
                  <div className="font-bold uppercase">ĐẠI DIỆN BÊN NHẬN</div>
                  <div className="italic text-[11pt]">(Ký, ghi rõ họ tên)</div>
                  <div className="space h-20" />
                  <div className="font-bold">{currentDocData.receiverName || dossier.common.partyA.rep}</div>
                </div>
              </div>
            </div>
          )}

          {/* DOCUMENT 3: BIÊN BẢN BÀN GIAO THIẾT BỊ VÀ TÀI LIỆU KỸ THUẬT */}
          {activeType === 'handover' && (
            <div>
              <div className="text-center my-6">
                <h1 className="dossier-doc-title text-[16pt] font-bold uppercase tracking-tight">
                  BIÊN BẢN BÀN GIAO THIẾT BỊ &amp; HỒ SƠ KỸ THUẬT
                </h1>
                <div className="dossier-doc-subtitle text-[12.5pt] font-bold italic mt-1">
                  Công trình: {dossier.common.workTitle || dossier.common.project}
                </div>
              </div>

              <div className="space-y-2 text-justify">
                <EditableA4Block
                  blockKey="basis"
                  defaultText={`- Căn cứ Hợp đồng kinh tế số: ${dossier.common.contractNo} ngày ${formatDateVN(dossier.common.contractDate)};
- Căn cứ quá trình vận chuyển và tập kết thiết bị tại hiện trường công trình ${dossier.common.location}.`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_basis`]}
                />

                <EditableA4Block
                  blockKey="intro"
                  defaultText={`Hôm nay, ngày ${formatDateVN(currentDocData.date || dossier.common.contractDate)}, các bên gồm có:
1. Bên bàn giao (Bên B): ${dossier.common.partyB.name} - Đại diện: ${dossier.common.partyB.rep} (${dossier.common.partyB.title})
2. Bên tiếp nhận (Bên A): ${dossier.common.partyA.name} - Đại diện: ${dossier.common.partyA.rep} (${dossier.common.partyA.title})`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_intro`]}
                />

                <div className="font-bold pt-2">I. Danh mục thiết bị bàn giao:</div>
                {renderDocumentTable()}

                <div className="font-bold pt-2">II. Hồ sơ và tài liệu kỹ thuật bàn giao kèm theo:</div>
                <EditableA4Block
                  blockKey="documents"
                  defaultText={`1. Bản vẽ sơ đồ công nghệ và hướng dẫn đấu nối thiết bị: 01 bộ.
2. Catalogue kỹ thuật và hướng dẫn vận hành bảo dưỡng: 01 bộ.
3. Phiếu bảo hành chính hãng của nhà sản xuất: Đầy đủ theo thiết bị.
4. Chứng nhận chất lượng xuất xưởng CO, CQ: 01 bản sao y.`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_documents`]}
                />

                <div className="font-bold pt-2">III. Kết luận:</div>
                <EditableA4Block
                  blockKey="conclusion"
                  defaultText={`Hai bên thống nhất bàn giao toàn bộ thiết bị và hồ sơ kỹ thuật nêu trên. Thiết bị được tập kết đồng bộ, an toàn tại mặt bằng công trình, sẵn sàng cho công tác lắp đặt và đấu nối kỹ thuật./.`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_conclusion`]}
                  tag="p"
                />
              </div>

              <div className="dossier-sign-grid grid grid-cols-2 gap-8 text-center mt-8 pt-4 break-inside-avoid">
                <div className="dossier-sign">
                  <div className="font-bold uppercase">ĐẠI DIỆN BÊN B</div>
                  <div className="italic text-[11pt]">(Ký và đóng dấu)</div>
                  <div className="space h-20" />
                  <div className="font-bold">{dossier.common.partyB.rep}</div>
                </div>

                <div className="dossier-sign">
                  <div className="font-bold uppercase">ĐẠI DIỆN BÊN A</div>
                  <div className="italic text-[11pt]">(Ký và đóng dấu)</div>
                  <div className="space h-20" />
                  <div className="font-bold">{dossier.common.partyA.rep}</div>
                </div>
              </div>
            </div>
          )}

          {/* DOCUMENT 4: BIÊN BẢN NGHIỆM THU LẮP ĐẶT VÀ CHẠY THỬ THIẾT BỊ */}
          {activeType === 'installAcceptance' && (
            <div>
              <div className="text-center my-6">
                <h1 className="dossier-doc-title text-[16pt] font-bold uppercase tracking-tight">
                  BIÊN BẢN NGHIỆM THU LẮP ĐẶT &amp; CHẠY THỬ THIẾT BỊ
                </h1>
                <div className="dossier-doc-subtitle text-[12.5pt] font-bold italic mt-1">
                  Hạng mục: {dossier.common.workTitle || dossier.common.project}
                </div>
              </div>

              <div className="space-y-2 text-justify">
                <EditableA4Block
                  blockKey="basis"
                  defaultText={`- Căn cứ Hợp đồng kinh tế số: ${dossier.common.contractNo} ngày ${formatDateVN(dossier.common.contractDate)};
- Căn cứ hồ sơ thiết kế kỹ thuật và quy chuẩn thi công cơ điện hiện hành;
- Căn cứ kết quả kiểm tra lắp đặt và chạy thử thực tế tại công trình ${dossier.common.location}.`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_basis`]}
                />

                <EditableA4Block
                  blockKey="intro"
                  defaultText={`Thời gian nghiệm thu: Bắt đầu từ ${currentDocData.acceptanceTime || '14 giờ 30 phút'} ngày ${formatDateVN(currentDocData.date || dossier.common.contractDate)}.
1. Đại diện Bên A (Chủ đầu tư / Bên mua): ${dossier.common.partyA.name} - Ông/Bà: ${dossier.common.partyA.rep} (${dossier.common.partyA.title})
2. Đại diện Bên B (Đơn vị cung cấp & thi công): ${dossier.common.partyB.name} - Ông/Bà: ${dossier.common.partyB.rep} (${dossier.common.partyB.title})`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_intro`]}
                />

                <div className="font-bold pt-2">I. Nội dung kiểm tra và nghiệm thu công tác lắp đặt:</div>
                <EditableA4Block
                  blockKey="content"
                  defaultText={`1. Kiểm tra vị trí lắp đặt, kết cấu giá đỡ, bệ máy và liên kết cơ khí: Đúng vị trí thiết kế, chắc chắn.
2. Kiểm tra đấu nối đường ống công nghệ và hệ thống điện động lực/điều khiển: Kín khít, an toàn, có hệ thống tiếp địa chống giật.
3. Chạy thử không tải và chạy thử có tải liên tục: Thiết bị vận hành ổn định, độ ồn và độ rung nằm trong giới hạn tiêu chuẩn cho phép.`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_content`]}
                />

                <div className="font-bold pt-2">II. Danh mục thiết bị được nghiệm thu lắp đặt:</div>
                {renderDocumentTable()}

                <div className="font-bold pt-2">III. Đánh giá chất lượng và Kết luận:</div>
                <EditableA4Block
                  blockKey="conclusion"
                  defaultText={`- Đánh giá: Công tác cung cấp và lắp đặt thiết bị được thực hiện đúng quy trình kỹ thuật, đạt yêu cầu thẩm mỹ và an toàn vận hành.
- Kết luận: ${currentDocData.conclusion || 'Hai bên thống nhất nghiệm thu công tác lắp đặt và chạy thử thiết bị, đồng ý cho phép chuyển sang giai đoạn vận hành liên động thử nghiệm và nghiệm thu hoàn thành đưa vào sử dụng chính thức./.'}`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_conclusion`]}
                />
              </div>

              <div className="dossier-sign-grid grid grid-cols-2 gap-8 text-center mt-8 pt-4 break-inside-avoid">
                <div className="dossier-sign">
                  <div className="font-bold uppercase">ĐẠI DIỆN BÊN B</div>
                  <div className="italic text-[11pt]">(Ký và đóng dấu)</div>
                  <div className="space h-20" />
                  <div className="font-bold">{dossier.common.partyB.rep}</div>
                </div>

                <div className="dossier-sign">
                  <div className="font-bold uppercase">ĐẠI DIỆN BÊN A</div>
                  <div className="italic text-[11pt]">(Ký và đóng dấu)</div>
                  <div className="space h-20" />
                  <div className="font-bold">{dossier.common.partyA.rep}</div>
                </div>
              </div>
            </div>
          )}

          {/* DOCUMENT 5: BIÊN BẢN NGHIỆM THU HOÀN THÀNH ĐƯA VÀO SỬ DỤNG */}
          {activeType === 'completionAcceptance' && (
            <div>
              <div className="text-center my-6">
                <h1 className="dossier-doc-title text-[16pt] font-bold uppercase tracking-tight">
                  BIÊN BẢN NGHIỆM THU HOÀN THÀNH ĐƯA VÀO SỬ DỤNG
                </h1>
                <div className="dossier-doc-subtitle text-[12.5pt] font-bold italic mt-1">
                  Công trình / Dự án: {dossier.common.workTitle || dossier.common.project}
                </div>
              </div>

              <div className="space-y-2 text-justify">
                <EditableA4Block
                  blockKey="basis"
                  defaultText={`- Căn cứ Hợp đồng kinh tế số: ${dossier.common.contractNo} ngày ${formatDateVN(dossier.common.contractDate)};
- Căn cứ Biên bản nghiệm thu lắp đặt và chạy thử thiết bị ngày ${formatDateVN(dossier.common.contractDate)};
- Căn cứ kết quả vận hành ổn định và đạt tiêu chuẩn chất lượng tại công trình ${dossier.common.location}.`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_basis`]}
                />

                <EditableA4Block
                  blockKey="intro"
                  defaultText={`Hôm nay, ngày ${formatDateVN(currentDocData.date || dossier.common.contractDate)}, tại công trình. Chúng tôi gồm có:
1. Đại diện Bên A (Chủ đầu tư): ${dossier.common.partyA.name} - Đại diện: ${dossier.common.partyA.rep} (${dossier.common.partyA.title})
2. Đại diện Bên B (Đơn vị thi công): ${dossier.common.partyB.name} - Đại diện: ${dossier.common.partyB.rep} (${dossier.common.partyB.title})`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_intro`]}
                  className="pt-2"
                />

                <div className="font-bold pt-2">I. Đánh giá công việc hoàn thành:</div>
                <EditableA4Block
                  blockKey="evaluation"
                  defaultText={`1. Về khối lượng: Bên B đã hoàn thành 100% khối lượng công việc, cung cấp và lắp đặt đầy đủ toàn bộ thiết bị theo Hợp đồng số ${dossier.common.contractNo}.
2. Về chất lượng: Toàn bộ hệ thống máy móc thiết bị vận hành êm, đạt đầy đủ các thông số công suất và kỹ thuật cam kết, đảm bảo an toàn lao động và vệ sinh môi trường.
3. Về hồ sơ tài liệu: Bên B đã bàn giao đầy đủ chứng từ xuất xưởng, hướng dẫn vận hành và phiếu bảo hành chính hãng cho Bên A.`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_evaluation`]}
                />

                <div className="font-bold pt-2">II. Chi tiết danh mục thiết bị hoàn thành bàn giao:</div>
                {renderDocumentTable()}

                <div className="font-bold pt-2">III. Kết luận nghiệm thu bàn giao:</div>
                <EditableA4Block
                  blockKey="conclusion"
                  defaultText={`- Hai bên thống nhất nghiệm thu hoàn thành toàn bộ công việc và chính thức bàn giao công trình/thiết bị cho Bên A đưa vào khai thác sử dụng kể từ ngày ký biên bản này.
- Thời hạn bảo hành: ${dossier.common.warranty}, bắt đầu tính từ ngày ký biên bản nghiệm thu hoàn thành này.
- Biên bản này là căn cứ pháp lý để hai bên tiến hành thanh lý hợp đồng và quyết toán tài chính./.`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_conclusion`]}
                />
              </div>

              <div className="dossier-sign-grid grid grid-cols-2 gap-8 text-center mt-8 pt-4 break-inside-avoid">
                <div className="dossier-sign">
                  <div className="font-bold uppercase">ĐẠI DIỆN BÊN B</div>
                  <div className="italic text-[11pt]">(Ký tên và đóng dấu)</div>
                  <div className="space h-20" />
                  <div className="font-bold">{dossier.common.partyB.rep}</div>
                </div>

                <div className="dossier-sign">
                  <div className="font-bold uppercase">ĐẠI DIỆN BÊN A</div>
                  <div className="italic text-[11pt]">(Ký tên và đóng dấu)</div>
                  <div className="space h-20" />
                  <div className="font-bold">{dossier.common.partyA.rep}</div>
                </div>
              </div>
            </div>
          )}

          {/* DOCUMENT 6: BIÊN BẢN THANH LÝ HỢP ĐỒNG KINH TẾ */}
          {activeType === 'liquidation' && (
            <div>
              <div className="text-center my-6">
                <h1 className="dossier-doc-title text-[16pt] font-bold uppercase tracking-tight">
                  BIÊN BẢN THANH LÝ HỢP ĐỒNG KINH TẾ
                </h1>
                <div className="dossier-doc-subtitle text-[12.5pt] font-bold italic mt-1">
                  Hợp đồng số: {dossier.common.contractNo} ký ngày {formatDateVN(dossier.common.contractDate)}
                </div>
              </div>

              <div className="space-y-2 text-justify">
                <EditableA4Block
                  blockKey="basis"
                  defaultText={`- Căn cứ Hợp đồng kinh tế số: ${dossier.common.contractNo} ngày ${formatDateVN(dossier.common.contractDate)};
- Căn cứ Biên bản nghiệm thu hoàn thành đưa vào sử dụng ngày ${formatDateVN(currentDocData.date || dossier.common.contractDate)}.`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_basis`]}
                />

                <EditableA4Block
                  blockKey="intro"
                  defaultText={`Hôm nay, ngày ${formatDateVN(currentDocData.date || dossier.common.contractDate)}, tại ${dossier.common.location}. Hai bên gồm có:
1. Bên A: ${dossier.common.partyA.name} - Đại diện: ${dossier.common.partyA.rep} (${dossier.common.partyA.title})
2. Bên B: ${dossier.common.partyB.name} - Đại diện: ${dossier.common.partyB.rep} (${dossier.common.partyB.title})
Hai bên cùng nhau thống nhất ký biên bản thanh lý hợp đồng kinh tế với các nội dung chi tiết sau:`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_intro`]}
                  className="pt-2"
                />

                <div className="font-bold pt-2">Điều 1. Nội dung công việc thực hiện</div>
                <EditableA4Block
                  blockKey="article1"
                  defaultText={`Bên B đã hoàn thành toàn bộ công tác cung cấp và lắp đặt thiết bị cho Bên A theo đúng nội dung và yêu cầu kỹ thuật quy định trong Hợp đồng số ${dossier.common.contractNo}. Toàn bộ công việc đã được nghiệm thu bàn giao đưa vào sử dụng.`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_article1`]}
                  tag="p"
                />

                <div className="font-bold pt-2">Điều 2. Quyết toán giá trị hợp đồng</div>
                <div className="pl-4 space-y-1">
                  <p>- Giá trị hợp đồng ký kết ban đầu: <strong>{moneyPlain(grandTotal)}</strong> đồng.</p>
                  <p>- Giá trị phát sinh tăng / giảm: <strong>0</strong> đồng.</p>
                  <p>- Tổng giá trị nghiệm thu quyết toán: <strong>{moneyPlain(grandTotal)}</strong> đồng (Đã bao gồm thuế GTGT {formatDecimalInput(currentQuote.vat)}%).</p>
                  <p className="italic pl-2">(Bằng chữ: {numberToVietnameseWords(grandTotal)}).</p>
                  <p>- Số tiền Bên A đã thanh toán tạm ứng: <strong>{moneyPlain(currentDocData.advanceAmount ?? 0)}</strong> đồng.</p>
                  <p className="text-emerald-950 font-bold">
                    - Số tiền còn lại Bên A có trách nhiệm thanh toán cho Bên B: <strong>{moneyPlain(currentDocData.remainingAmount ?? 0)}</strong> đồng.
                  </p>
                  <p className="italic pl-2">(Bằng chữ: {numberToVietnameseWords(currentDocData.remainingAmount ?? 0)}).</p>
                </div>

                <div className="font-bold pt-2">Điều 3. Phương thức và thời hạn thanh toán số tiền còn lại</div>
                <EditableA4Block
                  blockKey="article3"
                  defaultText={`Bên A có trách nhiệm thanh toán dứt điểm số tiền còn lại là ${moneyPlain(currentDocData.remainingAmount ?? 0)} đồng bằng hình thức chuyển khoản vào tài khoản ngân hàng của Bên B trong vòng ${currentDocData.paymentDays || '05'} ngày làm việc kể từ ngày ký biên bản thanh lý này và nhận hóa đơn tài chính hợp lệ.`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_article3`]}
                  tag="p"
                />

                <div className="font-bold pt-2">Điều 4. Trách nhiệm bảo hành sau thanh lý</div>
                <EditableA4Block
                  blockKey="article4"
                  defaultText={`Sau khi thanh lý hợp đồng, nghĩa vụ bảo hành của Bên B đối với toàn bộ thiết bị vẫn tiếp tục có hiệu lực theo thời hạn ${dossier.common.warranty} được quy định tại Hợp đồng kinh tế số ${dossier.common.contractNo}.`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_article4`]}
                  tag="p"
                />

                <div className="font-bold pt-2">Điều 5. Hiệu lực thanh lý</div>
                <EditableA4Block
                  blockKey="article5"
                  defaultText={`Hai bên xác nhận không còn bất kỳ tranh chấp, khiếu nại nào liên quan đến Hợp đồng số ${dossier.common.contractNo}. Ngay sau khi Bên A hoàn tất nghĩa vụ thanh toán dứt điểm số tiền nêu tại Điều 2, Hợp đồng kinh tế số ${dossier.common.contractNo} chính thức hết hiệu lực pháp lý./.`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_article5`]}
                  tag="p"
                />
              </div>

              <div className="dossier-sign-grid grid grid-cols-2 gap-8 text-center mt-8 pt-4 break-inside-avoid">
                <div className="dossier-sign">
                  <div className="font-bold uppercase">ĐẠI DIỆN BÊN B</div>
                  <div className="italic text-[11pt]">(Ký tên và đóng dấu)</div>
                  <div className="space h-20" />
                  <div className="font-bold">{dossier.common.partyB.rep}</div>
                </div>

                <div className="dossier-sign">
                  <div className="font-bold uppercase">ĐẠI DIỆN BÊN A</div>
                  <div className="italic text-[11pt]">(Ký tên và đóng dấu)</div>
                  <div className="space h-20" />
                  <div className="font-bold">{dossier.common.partyA.rep}</div>
                </div>
              </div>
            </div>
          )}

          {/* DOCUMENT 7: GIẤY ĐỀ NGHỊ THANH TOÁN */}
          {activeType === 'paymentRequest' && (
            <div>
              <div className="text-center my-6">
                <h1 className="dossier-doc-title text-[16pt] font-bold uppercase tracking-tight">
                  GIẤY ĐỀ NGHỊ THANH TOÁN
                </h1>
                <div className="dossier-doc-subtitle text-[12.5pt] font-bold italic mt-1">
                  V/v: Quyết toán Hợp đồng kinh tế số {dossier.common.contractNo}
                </div>
              </div>

              <div className="space-y-3 text-justify">
                <EditableA4Block
                  blockKey="recipient"
                  defaultText={`Kính gửi: Ban Giám đốc và Bộ phận Kế toán – Tài chính của ${dossier.common.partyA.name}`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_recipient`]}
                  tag="p"
                  className="font-bold"
                />

                <EditableA4Block
                  blockKey="basis"
                  defaultText={`- Căn cứ Hợp đồng kinh tế số: ${dossier.common.contractNo} ký ngày ${formatDateVN(dossier.common.contractDate)};
- Căn cứ Biên bản nghiệm thu hoàn thành đưa vào sử dụng ngày ${formatDateVN(currentDocData.date || dossier.common.contractDate)};
- Căn cứ Biên bản thanh lý hợp đồng ngày ${formatDateVN(currentDocData.date || dossier.common.contractDate)};
- Căn cứ Hóa đơn GTGT số ${currentDocData.invoiceNo || '0000123'} ngày ${formatDateVN(currentDocData.invoiceDate || dossier.common.contractDate)} do ${dossier.common.partyB.name} phát hành.`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_basis`]}
                />

                <EditableA4Block
                  blockKey="intro"
                  defaultText={`Đến nay, Công ty chúng tôi (${dossier.common.partyB.name}) đã hoàn thành toàn bộ khối lượng công tác cung cấp, lắp đặt và bàn giao hệ thống thuộc dự án ${dossier.common.workTitle || dossier.common.project}.
Kính đề nghị Quý Công ty xem xét và giải ngân thanh toán số tiền quyết toán còn lại của hợp đồng cho chúng tôi theo bảng kê chi tiết sau:`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_intro`]}
                  className="pt-1"
                />

                <div className="pl-4 space-y-1 my-2">
                  <p>1. Tổng giá trị nghiệm thu quyết toán hợp đồng: <strong>{moneyPlain(grandTotal)}</strong> đồng.</p>
                  <p>2. Số tiền Quý Công ty đã thanh toán tạm ứng đợt 1: <strong>{moneyPlain(currentDocData.advanceAmount ?? 0)}</strong> đồng.</p>
                  <p className="font-bold text-emerald-950 text-[14pt]">
                    3. Số tiền đề nghị thanh toán đợt này: {moneyPlain(currentDocData.remainingAmount ?? 0)} đồng.
                  </p>
                  <p className="italic pl-2 text-[12pt]">
                    (Bằng chữ: {numberToVietnameseWords(currentDocData.remainingAmount ?? 0)}).
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-300">
                  <p className="font-bold">Thông tin tài khoản thụ hưởng thanh toán:</p>
                  <div className="pl-4 space-y-0.5">
                    <p>- Tên đơn vị thụ hưởng: <strong>{dossier.common.partyB.name}</strong></p>
                    <p>- Tài khoản số / Ngân hàng: <strong>{dossier.common.partyB.bank}</strong></p>
                    <p>- Mã số thuế: <strong>{dossier.common.partyB.tax}</strong></p>
                  </div>
                </div>

                <EditableA4Block
                  blockKey="conclusion"
                  defaultText={`Hồ sơ gửi kèm: 01 bản chính Biên bản nghiệm thu hoàn thành, 01 bản chính Biên bản thanh lý hợp đồng và 01 bản sao Hóa đơn GTGT.
Kính mong Quý Công ty sớm xem xét và thanh toán đúng hạn. Trân trọng cảm ơn!./.`}
                  isEditing={isInlineEditing}
                  onSave={handleCustomTextChange}
                  savedText={dossier.customTexts?.[`${activeType}_conclusion`]}
                  className="pt-1 italic"
                />
              </div>

              {/* 3 signatures for payment request according to accounting standards */}
              <div className="grid grid-cols-3 gap-4 text-center mt-8 pt-4 break-inside-avoid">
                <div>
                  <div className="font-bold uppercase text-[11pt]">NGƯỜI ĐỀ NGHỊ</div>
                  <div className="italic text-[10pt]">(Ký, họ tên)</div>
                  <div className="h-20" />
                  <div className="font-bold text-[11.5pt]">{currentDocData.senderName || dossier.common.partyB.rep}</div>
                </div>

                <div>
                  <div className="font-bold uppercase text-[11pt]">KẾ TOÁN TRƯỞNG</div>
                  <div className="italic text-[10pt]">(Ký, họ tên)</div>
                  <div className="h-20" />
                  <div className="font-bold text-[11.5pt]">{currentDocData.accountantName || ''}</div>
                </div>

                <div>
                  <div className="font-bold uppercase text-[11pt]">GIÁM ĐỐC</div>
                  <div className="italic text-[10pt]">(Ký tên và đóng dấu)</div>
                  <div className="h-20" />
                  <div className="font-bold text-[11.5pt]">{dossier.common.partyB.rep}</div>
                </div>
              </div>
            </div>
          )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
