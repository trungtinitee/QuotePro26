import React, { useRef, useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { useResponsiveViewMode } from '../../hooks/useResponsiveViewMode';
import { AutoResizeTextarea } from '../common/AutoResizeTextarea';
import { DecimalInput } from '../common/DecimalInput';
import {
  Building2,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  FolderPlus,
  Trash2,
  Image,
  GripVertical,
  Settings,
  ChevronDown,
  ChevronUp,
  History,
  Copy,
  Table,
  LayoutGrid,
  ArrowUp,
  ArrowDown,
  Save,
  Pencil,
  CornerDownLeft,
} from 'lucide-react';
import {
  money,
  formatMoneyInput,
  parseMoneyInput,
  formatDecimalInput,
  numberToVietnameseWords,
  formatMoneyLive,
} from '../../utils/currency';
import { formatDetailMultiline } from '../../utils/specFormat';

export const QuoteTab: React.FC = () => {
  const {
    company,
    updateCompany,
    currentQuote,
    updateCurrentQuote,
    updateQuoteRow,
    addQuoteRow,
    addQuoteHeading,
    addQuoteSubheading,
    addQuoteGroupTotal,
    removeQuoteRow,
    reorderQuoteRows,
    savedQuotes,
    loadSavedQuote,
    deleteSavedQuote,
    duplicateSavedQuote,
    newQuote,
    saveQuote,
    openPricePicker,
    openQuickEdit,
    syncAllQuoteItemsFromCatalog,
    updatePricesFromCurrent,
    updatePriceFromCurrentForRow,
    addAllMissingPricesFromQuote,
    findCatalogPrice,
    showToast,
  } = useApp();

  // Collapsed by default into a compact summary bar when company info already exists
  const [companyExpanded, setCompanyExpanded] = useState<boolean>(() => !company.name?.trim());
  const logoInputRef = useRef<HTMLInputElement>(null);

  // Auto-switch between Table (>= 768px) and Cards (< 768px) on resize/rotate with manual override
  const [rowViewMode, setRowViewMode] = useResponsiveViewMode();

  // Logo upload handler with canvas resize/compression (max 320px) to prevent localStorage overflow
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      showToast('Vui lòng chọn ảnh định dạng PNG, JPG hoặc WebP.', 'error');
      e.target.value = '';
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      try {
        const MAX_DIM = 320;
        const srcW = img.naturalWidth || img.width;
        const srcH = img.naturalHeight || img.height;
        if (!srcW || !srcH) {
          throw new Error('Kích thước ảnh không hợp lệ.');
        }

        const scale = Math.min(1, MAX_DIM / Math.max(srcW, srcH));
        const targetW = Math.max(1, Math.round(srcW * scale));
        const targetH = Math.max(1, Math.round(srcH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Không khởi tạo được bộ xử lý ảnh.');
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.clearRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        // Prefer compact WebP (supports transparency & converted to PNG on Word export), fallback to PNG
        const webpDataUrl = canvas.toDataURL('image/webp', 0.85);
        const pngDataUrl = canvas.toDataURL('image/png');
        const compressedDataUrl =
          webpDataUrl.startsWith('data:image/webp') && webpDataUrl.length < pngDataUrl.length
            ? webpDataUrl
            : pngDataUrl;

        updateCompany({ logo: compressedDataUrl });
        showToast('Đã nén và cập nhật logo công ty.');
      } catch (err: any) {
        console.error('Logo compression error:', err);
        showToast('Không thể xử lý ảnh logo: ' + (err?.message || err), 'error');
      } finally {
        URL.revokeObjectURL(objectUrl);
        e.target.value = '';
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      e.target.value = '';
      showToast('Không thể đọc tệp ảnh logo đã chọn.', 'error');
    };
    img.src = objectUrl;
  };

  // Calculations
  const subtotal = useMemo(() => {
    return (currentQuote.rows || [])
      .filter((r) => r.type === 'item')
      .reduce((sum, r) => sum + (Number(r.price) || 0) * (Number(r.qty) || 0), 0);
  }, [currentQuote.rows]);

  const discountAmount = useMemo(() => {
    if (!currentQuote.discountEnabled) return 0;
    if (currentQuote.discountType === 'amount') {
      return Math.min(subtotal, Math.max(0, Number(currentQuote.discountValue) || 0));
    }
    return Math.min(subtotal, Math.max(0, (subtotal * (Number(currentQuote.discountValue) || 0)) / 100));
  }, [currentQuote.discountEnabled, currentQuote.discountType, currentQuote.discountValue, subtotal]);

  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const vatAmount = (taxableAmount * (Number(currentQuote.vat) || 0)) / 100;
  const grandTotal = taxableAmount + vatAmount;

  const itemCount = useMemo(
    () => (currentQuote.rows || []).filter((r) => r.type === 'item').length,
    [currentQuote.rows]
  );

  // Subtotal for a group row
  const getSubtotalForRow = (rowId: string) => {
    const rows = currentQuote.rows || [];
    const idx = rows.findIndex((r) => r.id === rowId && r.type === 'subtotal');
    if (idx < 0) return 0;
    let start = 0;
    for (let i = idx - 1; i >= 0; i--) {
      if (rows[i]?.type === 'subtotal') {
        start = i + 1;
        break;
      }
    }
    return rows
      .slice(start, idx)
      .filter((r) => r?.type === 'item')
      .reduce((sum, r) => sum + (Number(r.price) || 0) * (Number(r.qty) || 0), 0);
  };

  // Drag and drop reordering
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIdx(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIdx === null || draggedIdx === index) return;
    const newRows = [...currentQuote.rows];
    const item = newRows.splice(draggedIdx, 1)[0];
    newRows.splice(index, 0, item);
    setDraggedIdx(index);
    reorderQuoteRows(newRows);
  };

  const handleDragEnd = () => {
    setDraggedIdx(null);
  };

  // Touch & Mobile row reordering
  const moveRow = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= currentQuote.rows.length) return;
    const newRows = [...currentQuote.rows];
    const item = newRows.splice(index, 1)[0];
    newRows.splice(targetIndex, 0, item);
    reorderQuoteRows(newRows);
  };

  const inputBase =
    'w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:border-[#0B5D45] dark:focus:border-emerald-500 focus:ring-2 focus:ring-emerald-700/10 dark:focus:ring-emerald-500/20 outline-none text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-400 min-h-[40px] transition';

  let itemCounter = 0;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. Compact Collapsible Company Information Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {company.logo ? (
              <img
                src={company.logo}
                alt="Logo công ty"
                className="w-9 h-9 object-contain rounded-lg border border-slate-200 dark:border-slate-700 bg-white p-0.5 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/60 text-[#0B5D45] dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Building2 className="w-4.5 h-4.5" />
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100 truncate max-w-[220px] sm:max-w-md">
                  {company.name?.trim() || 'Chưa thiết lập tên đơn vị báo giá'}
                </span>
                {company.tax?.trim() && (
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 px-2 py-0.5 rounded-md tabular-nums whitespace-nowrap">
                    MST: {company.tax}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate hidden sm:block">
                {[company.address, company.phone].filter(Boolean).join(' · ') ||
                  'Thông tin đơn vị phát hành hiển thị trên báo giá & hồ sơ kinh tế'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCompanyExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition shrink-0 whitespace-nowrap"
          >
            <Pencil className="w-3.5 h-3.5 text-[#0B5D45] dark:text-emerald-400" />
            <span>{companyExpanded ? 'Thu gọn' : 'Chỉnh sửa'}</span>
            {companyExpanded ? (
              <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>
        </div>

        {companyExpanded && (
          <div className="p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/60 space-y-4 animate-in fade-in duration-150">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                  Tên công ty
                </label>
                <input
                  type="text"
                  value={company.name}
                  onChange={(e) => updateCompany({ name: e.target.value })}
                  placeholder="CÔNG TY TNHH..."
                  className={`${inputBase} font-semibold`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                  Mã số thuế (MST)
                </label>
                <input
                  type="text"
                  value={company.tax}
                  onChange={(e) => updateCompany({ tax: e.target.value })}
                  placeholder="0123456789"
                  className={`${inputBase} tabular-nums`}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                  Địa chỉ trụ sở
                </label>
                <input
                  type="text"
                  value={company.address}
                  onChange={(e) => updateCompany({ address: e.target.value })}
                  placeholder="Địa chỉ công ty..."
                  className={inputBase}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                  Số điện thoại
                </label>
                <input
                  type="text"
                  value={company.phone}
                  onChange={(e) => updateCompany({ phone: e.target.value })}
                  placeholder="0912..."
                  className={`${inputBase} tabular-nums`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                  Email liên hệ
                </label>
                <input
                  type="email"
                  value={company.email}
                  onChange={(e) => updateCompany({ email: e.target.value })}
                  placeholder="contact@..."
                  className={inputBase}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                  Thông tin tài khoản ngân hàng
                </label>
                <input
                  type="text"
                  value={company.bank}
                  onChange={(e) => updateCompany({ bank: e.target.value })}
                  placeholder="Tên ngân hàng, số TK, chủ TK..."
                  className={inputBase}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                  Website
                </label>
                <input
                  type="text"
                  value={company.website}
                  onChange={(e) => updateCompany({ website: e.target.value })}
                  placeholder="www.congty.com"
                  className={inputBase}
                />
              </div>

              {/* Logo Upload Section */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                  Logo công ty
                </label>
                <div className="flex items-center gap-2">
                  {company.logo ? (
                    <div className="relative group shrink-0">
                      <img
                        src={company.logo}
                        alt="Logo"
                        className="w-10 h-10 object-contain rounded-lg border border-slate-200 dark:border-slate-700 bg-white p-1"
                      />
                      <button
                        type="button"
                        onClick={() => updateCompany({ logo: '' })}
                        className="absolute -top-1.5 -right-1.5 bg-rose-500 text-white rounded-full p-1 shadow hover:bg-rose-600 transition"
                        title="Xóa logo"
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="flex-1 min-h-[40px] flex items-center justify-center gap-1.5 px-3 py-2 bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 transition"
                  >
                    <Image className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                    <span>{company.logo ? 'Thay logo' : 'Tải logo lên'}</span>
                  </button>
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={handleLogoUpload}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2. Quote General Details & Customer Card */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/60 text-[#0B5D45] dark:text-emerald-400 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100">
                Thông tin báo giá &amp; Khách hàng
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Số báo giá, dự án, thông tin đối tác và điều kiện thuế / chiết khấu
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={newQuote}
            className="min-h-[40px] text-xs font-semibold text-[#0B5D45] dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/70 px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tạo mới</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Số báo giá
            </label>
            <input
              type="text"
              value={currentQuote.no}
              onChange={(e) => updateCurrentQuote({ no: e.target.value })}
              className={`${inputBase} font-bold tabular-nums`}
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Tên dự án / Công trình
            </label>
            <input
              type="text"
              value={currentQuote.project}
              onChange={(e) => updateCurrentQuote({ project: e.target.value })}
              placeholder="VD: Cung cấp & lắp đặt hệ thống..."
              className={inputBase}
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Ngày báo giá
            </label>
            <input
              type="date"
              value={currentQuote.date}
              onChange={(e) => updateCurrentQuote({ date: e.target.value })}
              className={`${inputBase} tabular-nums`}
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Thời hạn báo giá
            </label>
            <input
              type="text"
              value={currentQuote.validity}
              onChange={(e) => updateCurrentQuote({ validity: e.target.value })}
              placeholder="30 ngày..."
              className={inputBase}
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Người lập báo giá
            </label>
            <input
              type="text"
              value={currentQuote.creator}
              onChange={(e) => updateCurrentQuote({ creator: e.target.value })}
              placeholder="Họ tên người lập..."
              className={`${inputBase} font-medium`}
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Người nhận / Khách hàng
            </label>
            <input
              type="text"
              value={currentQuote.customer}
              onChange={(e) => updateCurrentQuote({ customer: e.target.value })}
              placeholder="Ông / Bà..."
              className={inputBase}
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Đơn vị / Công ty khách hàng
            </label>
            <input
              type="text"
              value={currentQuote.company}
              onChange={(e) => updateCurrentQuote({ company: e.target.value })}
              placeholder="Tên doanh nghiệp đối tác..."
              className={`${inputBase} font-semibold`}
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Số điện thoại khách hàng
            </label>
            <input
              type="text"
              value={currentQuote.phone}
              onChange={(e) => updateCurrentQuote({ phone: e.target.value })}
              placeholder="09..."
              className={`${inputBase} tabular-nums`}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Địa chỉ khách hàng / Công trình
            </label>
            <input
              type="text"
              value={currentQuote.address}
              onChange={(e) => updateCurrentQuote({ address: e.target.value })}
              placeholder="Địa chỉ nhận hàng hoặc thi công..."
              className={inputBase}
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Thuế VAT (%)
            </label>
            <div className="relative">
              <DecimalInput
                value={currentQuote.vat}
                onChange={(val) => updateCurrentQuote({ vat: val })}
                className={`${inputBase} pr-7 tabular-nums text-right font-semibold`}
                placeholder="10"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-semibold">
                %
              </span>
            </div>
          </div>

          {/* Discount Settings */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Giảm giá / Chiết khấu
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center cursor-pointer min-h-[40px]">
                <input
                  type="checkbox"
                  checked={currentQuote.discountEnabled}
                  onChange={(e) =>
                    updateCurrentQuote({ discountEnabled: e.target.checked })
                  }
                  className="sr-only peer"
                />
                <div className="relative w-9 h-5 bg-slate-200 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#0B5D45] dark:peer-checked:bg-emerald-600"></div>
                <span className="ms-2 text-xs text-slate-700 dark:text-slate-300 font-medium">Áp dụng</span>
              </label>

              {currentQuote.discountEnabled && (
                <div className="flex items-center gap-1.5 flex-1 min-w-[140px] animate-in fade-in duration-100">
                  <select
                    value={currentQuote.discountType}
                    onChange={(e) =>
                      updateCurrentQuote({
                        discountType: e.target.value as 'percent' | 'amount',
                      })
                    }
                    className="px-2 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none font-semibold text-slate-700 dark:text-slate-200 min-h-[40px]"
                  >
                    <option value="percent">%</option>
                    <option value="amount">VNĐ</option>
                  </select>

                  {currentQuote.discountType === 'percent' ? (
                    <DecimalInput
                      value={currentQuote.discountValue}
                      onChange={(val) => updateCurrentQuote({ discountValue: val })}
                      placeholder="0"
                      className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:border-[#0B5D45] dark:focus:border-emerald-500 outline-none tabular-nums text-right font-semibold text-slate-900 dark:text-slate-100 min-h-[40px]"
                    />
                  ) : (
                    <input
                      type="text"
                      inputMode="decimal"
                      value={formatMoneyInput(currentQuote.discountValue)}
                      onInput={(e) => formatMoneyLive(e.currentTarget)}
                      onChange={(e) =>
                        updateCurrentQuote({ discountValue: parseMoneyInput(e.target.value) })
                      }
                      placeholder="0"
                      className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:border-[#0B5D45] dark:focus:border-emerald-500 outline-none tabular-nums text-right font-semibold text-slate-900 dark:text-slate-100 min-h-[40px]"
                    />
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Quotation Items Table / Cards */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
        {/* Table Toolbar */}
        <div className="p-3.5 sm:p-4 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Primary Action Buttons */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <button
              type="button"
              onClick={addQuoteRow}
              className="inline-flex items-center gap-1.5 bg-[#0B5D45] hover:bg-[#094a37] dark:bg-emerald-600 dark:hover:bg-emerald-500 active:scale-[0.98] text-white min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold shadow-xs transition whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm hạng mục</span>
            </button>

            <button
              type="button"
              onClick={addQuoteHeading}
              className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 active:scale-[0.98] text-slate-700 dark:text-slate-200 min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 transition whitespace-nowrap"
              title="Thêm phân mục chính A, B, C..."
            >
              <FolderPlus className="w-3.5 h-3.5 text-[#0B5D45] dark:text-emerald-400" />
              <span>Đề mục A/B/C</span>
            </button>

            <button
              type="button"
              onClick={addQuoteSubheading}
              className="inline-flex items-center gap-1 bg-white hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 active:scale-[0.98] text-slate-700 dark:text-slate-200 min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 transition whitespace-nowrap"
              title="Thêm tiêu đề phụ in nghiêng"
            >
              <span>Tiêu đề phụ</span>
            </button>

            <button
              type="button"
              onClick={addQuoteGroupTotal}
              className="inline-flex items-center gap-1 bg-white hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 active:scale-[0.98] text-slate-700 dark:text-slate-200 min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 transition whitespace-nowrap"
              title="Thêm dòng tính tổng cho nhóm trước đó"
            >
              <span>Tổng nhóm</span>
            </button>
          </div>

          {/* Sync & View Mode Toggle */}
          <div className="flex items-center justify-between md:justify-end gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={syncAllQuoteItemsFromCatalog}
                className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 transition whitespace-nowrap"
                title="Đồng bộ lại tên, mô tả và ĐVT của tất cả hạng mục theo danh mục giá"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#0B5D45] dark:text-emerald-400" />
                <span className="hidden sm:inline">Đồng bộ</span>
              </button>

              <button
                type="button"
                onClick={updatePricesFromCurrent}
                className="inline-flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-[#0B5D45] dark:text-emerald-300 min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold border border-emerald-200/80 dark:border-emerald-800/70 transition whitespace-nowrap"
                title="Lấy giá bán mới nhất từ danh mục giá cho các hạng mục đã đổi giá"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Cập nhật giá</span>
              </button>

              <button
                type="button"
                onClick={addAllMissingPricesFromQuote}
                className="hidden lg:inline-flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 dark:hover:bg-amber-900/50 text-amber-900 dark:text-amber-300 min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold border border-amber-200/80 dark:border-amber-800/70 transition whitespace-nowrap"
                title="Thêm các hạng mục tự gõ trong báo giá vào danh mục giá (nháp)"
              >
                <Plus className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                <span>Lưu vào bảng giá</span>
              </button>
            </div>

            {/* View Mode Switcher */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700 shrink-0">
              <button
                type="button"
                onClick={() => setRowViewMode('cards')}
                className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap ${
                  rowViewMode === 'cards'
                    ? 'bg-[#0B5D45] dark:bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Xem dạng thẻ (tối ưu thao tác trên điện thoại)"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Thẻ</span>
              </button>

              <button
                type="button"
                onClick={() => setRowViewMode('table')}
                className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap ${
                  rowViewMode === 'table'
                    ? 'bg-[#0B5D45] dark:bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Xem dạng bảng chi tiết"
              >
                <Table className="w-3.5 h-3.5" />
                <span>Bảng</span>
              </button>
            </div>
          </div>
        </div>

        {/* Empty State */}
        {currentQuote.rows.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-slate-500 dark:text-slate-400 text-sm">
              Chưa có hạng mục nào trong báo giá hiện tại.
            </p>
            <button
              type="button"
              onClick={addQuoteRow}
              className="inline-flex items-center gap-1.5 bg-[#0B5D45] hover:bg-[#094a37] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm hạng mục đầu tiên</span>
            </button>
          </div>
        ) : rowViewMode === 'cards' ? (
          /* Card View (Mobile & Touch Optimized) */
          <div className="p-3 sm:p-4 space-y-3 bg-slate-50/60 dark:bg-slate-950/60">
            {currentQuote.rows.map((row, index) => {
              if (row.type === 'heading') {
                return (
                  <div
                    key={row.id}
                    className="p-3 bg-emerald-50/70 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-900/70 rounded-xl flex items-center justify-between gap-2 shadow-2xs"
                  >
                    <div className="flex items-center gap-2 flex-1">
                      <div className="flex flex-col gap-0.5">
                        <button
                          type="button"
                          onClick={() => moveRow(index, 'up')}
                          disabled={index === 0}
                          className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-[#0B5D45] dark:hover:text-emerald-400 disabled:opacity-20 rounded"
                          title="Di chuyển lên"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveRow(index, 'down')}
                          disabled={index === currentQuote.rows.length - 1}
                          className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-[#0B5D45] dark:hover:text-emerald-400 disabled:opacity-20 rounded"
                          title="Di chuyển xuống"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={row.title || ''}
                        onChange={(e) => updateQuoteRow(row.id, { title: e.target.value })}
                        placeholder="Nhập tiêu đề đề mục (VD: A. THIẾT BỊ CHÍNH)..."
                        className="w-full min-h-[40px] bg-white dark:bg-slate-900/80 px-3 py-2 border border-emerald-200 dark:border-emerald-800/70 rounded-lg font-semibold text-sm text-emerald-900 dark:text-emerald-300 outline-none focus:border-[#0B5D45] dark:focus:border-emerald-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeQuoteRow(row.id)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                      title="Xóa đề mục"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              }

              if (row.type === 'subheading') {
                return (
                  <div
                    key={row.id}
                    className="p-2.5 bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 flex-1">
                      <div className="flex flex-col gap-0.5">
                        <button
                          type="button"
                          onClick={() => moveRow(index, 'up')}
                          disabled={index === 0}
                          className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-20 rounded"
                          title="Di chuyển lên"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveRow(index, 'down')}
                          disabled={index === currentQuote.rows.length - 1}
                          className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-20 rounded"
                          title="Di chuyển xuống"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={row.title || ''}
                        onChange={(e) => updateQuoteRow(row.id, { title: e.target.value })}
                        placeholder="Nhập tiêu đề phụ in nghiêng..."
                        className="w-full min-h-[40px] bg-white dark:bg-slate-900/80 px-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg font-medium italic text-xs text-slate-700 dark:text-slate-200 outline-none focus:border-[#0B5D45] dark:focus:border-emerald-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeQuoteRow(row.id)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                      title="Xóa tiêu đề phụ"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              }

              if (row.type === 'subtotal') {
                const rowSubtotal = getSubtotalForRow(row.id);
                return (
                  <div
                    key={row.id}
                    className="p-3 bg-emerald-50/40 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/70 rounded-xl flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2">
                      <div className="flex flex-col gap-0.5">
                        <button
                          type="button"
                          onClick={() => moveRow(index, 'up')}
                          disabled={index === 0}
                          className="p-1 text-slate-400 hover:text-[#0B5D45] dark:hover:text-emerald-400 disabled:opacity-20 rounded"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveRow(index, 'down')}
                          disabled={index === currentQuote.rows.length - 1}
                          className="p-1 text-slate-400 hover:text-[#0B5D45] dark:hover:text-emerald-400 disabled:opacity-20 rounded"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="font-semibold text-xs uppercase tracking-wider text-emerald-950 dark:text-emerald-300">
                        Tổng nhóm
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums font-bold text-sm sm:text-base text-[#0B5D45] dark:text-emerald-400">
                        {money(rowSubtotal)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeQuoteRow(row.id)}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                        title="Xóa dòng tổng nhóm"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              }

              // Item Card
              itemCounter++;
              const catItem = findCatalogPrice(row);
              const isPriceDifferent = catItem && Number(row.price) !== Number(catItem.price);
              const lineTotal = (Number(row.price) || 0) * (Number(row.qty) || 0);
              const canSplitSpec = Boolean(row.name && /(?:^|\s)\+\s+/.test(row.name));

              return (
                <div
                  key={row.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 shadow-xs space-y-3"
                >
                  {/* Card Header */}
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="w-6 h-6 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/60 text-[#0B5D45] dark:text-emerald-400 tabular-nums font-bold text-xs flex items-center justify-center shrink-0">
                        {itemCounter}
                      </span>

                      {!catItem ? (
                        <span className="text-[11px] font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 rounded-md border border-amber-200/80 dark:border-amber-800/70">
                          Chưa có trong bảng giá
                        </span>
                      ) : isPriceDifferent ? (
                        <span className="text-[11px] font-medium text-blue-800 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 px-2 py-0.5 rounded-md border border-blue-200/80 dark:border-blue-800/70">
                          Giá khác bảng giá
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-[#0B5D45] dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-md border border-emerald-200/80 dark:border-emerald-800/70">
                          Đã đồng bộ
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveRow(index, 'up')}
                        disabled={index === 0}
                        className="min-h-[40px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-[#0B5D45] dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg disabled:opacity-20 transition"
                        title="Di chuyển lên"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => moveRow(index, 'down')}
                        disabled={index === currentQuote.rows.length - 1}
                        className="min-h-[40px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-[#0B5D45] dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg disabled:opacity-20 transition"
                        title="Di chuyển xuống"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>

                      {isPriceDifferent && (
                        <button
                          type="button"
                          onClick={() => updatePriceFromCurrentForRow(row.id)}
                          className="min-h-[40px] min-w-[36px] flex items-center justify-center text-[#0B5D45] dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded-lg transition"
                          title="Cập nhật đơn giá mới từ bảng giá"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openQuickEdit(row.id)}
                        className="min-h-[40px] min-w-[36px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-amber-700 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg transition"
                        title="Điều chỉnh nhanh thông số & bảng giá"
                      >
                        <Settings className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => removeQuoteRow(row.id)}
                        className="min-h-[40px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition"
                        title="Xóa hạng mục"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Item Name Picker Button */}
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                      Tên hạng mục áp giá
                    </label>
                    <button
                      type="button"
                      onClick={() => openPricePicker(row.id)}
                      className="w-full text-left min-h-[42px] px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 hover:bg-emerald-50/50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-emerald-600 font-semibold text-xs sm:text-sm text-slate-900 dark:text-slate-100 hover:text-[#0B5D45] dark:hover:text-emerald-300 transition flex items-center justify-between gap-2"
                    >
                      <span className="truncate">{row.itemName || 'Chọn hạng mục áp giá...'}</span>
                      <span className="text-[11px] font-semibold text-[#0B5D45] dark:text-emerald-300 bg-white dark:bg-slate-900 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 shrink-0">
                        Chọn giá
                      </span>
                    </button>
                  </div>

                  {/* Specification / Description */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        Quy cách chi tiết
                      </label>
                      {canSplitSpec && (
                        <button
                          type="button"
                          onClick={() =>
                            updateQuoteRow(row.id, {
                              name: formatDetailMultiline(row.name),
                              detailIsCustom: true,
                            })
                          }
                          className="inline-flex items-center gap-1 text-[11px] text-[#0B5D45] dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200/80 dark:border-emerald-800/70 px-2 py-1 rounded-md font-semibold transition min-h-[28px]"
                          title="Tự động tách các mục dấu '+' thành từng dòng riêng"
                        >
                          <CornerDownLeft className="w-3 h-3" />
                          <span>Tách dòng (+)</span>
                        </button>
                      )}
                    </div>
                    <AutoResizeTextarea
                      value={row.name || ''}
                      onChange={(e) =>
                        updateQuoteRow(row.id, {
                          name: e.target.value,
                          detailIsCustom: true,
                        })
                      }
                      placeholder="Mô tả kỹ thuật riêng cho báo giá này..."
                      className="w-full p-2.5 text-xs text-slate-700 dark:text-slate-200 bg-slate-50/70 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:bg-white dark:focus:bg-slate-800 focus:border-[#0B5D45] dark:focus:border-emerald-500 outline-none transition leading-relaxed auto-grow item-detail-textarea"
                      minHeight={38}
                    />
                  </div>

                  {/* Input Grid: Unit, Qty, Price */}
                  <div className="grid grid-cols-3 gap-2.5 pt-1">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 text-center">
                        ĐVT
                      </label>
                      <input
                        type="text"
                        value={row.unit || ''}
                        onChange={(e) => updateQuoteRow(row.id, { unit: e.target.value })}
                        placeholder="cái..."
                        className="w-full min-h-[40px] text-center p-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:bg-white dark:focus:bg-slate-800 focus:border-[#0B5D45] dark:focus:border-emerald-500 outline-none font-medium text-slate-700 dark:text-slate-100"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 text-center">
                        Số lượng
                      </label>
                      <DecimalInput
                        value={row.qty}
                        onChange={(val) => updateQuoteRow(row.id, { qty: val })}
                        className="w-full min-h-[40px] text-center p-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:bg-white dark:focus:bg-slate-800 focus:border-[#0B5D45] dark:focus:border-emerald-500 outline-none tabular-nums font-semibold text-slate-900 dark:text-slate-100"
                        placeholder="1"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 text-right">
                        Đơn giá (đ)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={formatMoneyInput(row.price)}
                        onInput={(e) => formatMoneyLive(e.currentTarget)}
                        onChange={(e) =>
                          updateQuoteRow(row.id, { price: parseMoneyInput(e.target.value) })
                        }
                        className="w-full min-h-[40px] text-right p-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:bg-white dark:focus:bg-slate-800 focus:border-[#0B5D45] dark:focus:border-emerald-500 outline-none tabular-nums font-semibold text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>

                  {/* Line Total Footer */}
                  <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Thành tiền</span>
                    <span className="tabular-nums font-bold text-sm sm:text-base text-[#0B5D45] dark:text-emerald-400">
                      {money(lineTotal)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Desktop Table View with Sticky Header */
          <div className="overflow-auto max-h-[70vh] scrollbar-thin">
            <table className="w-full border-collapse text-left text-xs min-w-[740px]">
              <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-slate-800/95 backdrop-blur-xs shadow-[0_1px_0_0_#e2e8f0] dark:shadow-[0_1px_0_0_#1e293b]">
                <tr className="text-slate-600 dark:text-slate-200 font-bold uppercase text-[10px] tracking-wider">
                  <th className="p-3 w-16 text-center">STT</th>
                  <th className="p-3 min-w-[290px]">Hạng mục / Quy cách chi tiết</th>
                  <th className="p-3 w-20 text-center">ĐVT</th>
                  <th className="p-3 w-24 text-right">Số lượng</th>
                  <th className="p-3 w-32 text-right">Đơn giá</th>
                  <th className="p-3 w-36 text-right">Thành tiền</th>
                  <th className="p-3 w-28 text-center">Thao tác</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {currentQuote.rows.map((row, index) => {
                  if (row.type === 'heading') {
                    return (
                      <tr
                        key={row.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, index)}
                        onDragOver={(e) => handleDragOver(e, index)}
                        onDragEnd={handleDragEnd}
                        className={`bg-emerald-50/70 dark:bg-emerald-950/50 font-semibold text-emerald-900 dark:text-emerald-300 border-y border-emerald-200/70 dark:border-emerald-900/60 group ${
                          draggedIdx === index ? 'opacity-40' : ''
                        }`}
                      >
                        <td className="p-2.5 text-center text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300">
                          <div className="flex items-center justify-center gap-0.5">
                            <span className="cursor-grab active:cursor-grabbing">
                              <GripVertical className="w-3.5 h-3.5" />
                            </span>
                            <div className="flex flex-col">
                              <button
                                type="button"
                                onClick={() => moveRow(index, 'up')}
                                disabled={index === 0}
                                className="text-slate-400 hover:text-[#0B5D45] dark:hover:text-emerald-400 disabled:opacity-20"
                              >
                                <ArrowUp className="w-2.5 h-2.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveRow(index, 'down')}
                                disabled={index === currentQuote.rows.length - 1}
                                className="text-slate-400 hover:text-[#0B5D45] dark:hover:text-emerald-400 disabled:opacity-20"
                              >
                                <ArrowDown className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          </div>
                        </td>
                        <td colSpan={5} className="p-2.5">
                          <input
                            type="text"
                            value={row.title || ''}
                            onChange={(e) => updateQuoteRow(row.id, { title: e.target.value })}
                            placeholder="Nhập tiêu đề đề mục (VD: A. THIẾT BỊ CHÍNH)..."
                            className="w-full bg-transparent font-semibold text-sm text-emerald-900 dark:text-emerald-300 outline-none placeholder:text-emerald-700/40 dark:placeholder:text-emerald-400/50"
                          />
                        </td>
                        <td className="p-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => removeQuoteRow(row.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition"
                            title="Xóa đề mục"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  }

                  if (row.type === 'subheading') {
                    return (
                      <tr
                        key={row.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, index)}
                        onDragOver={(e) => handleDragOver(e, index)}
                        onDragEnd={handleDragEnd}
                        className={`bg-slate-50 dark:bg-slate-800/50 italic text-slate-700 dark:text-slate-300 border-y border-slate-200/60 dark:border-slate-800 group ${
                          draggedIdx === index ? 'opacity-40' : ''
                        }`}
                      >
                        <td className="p-2.5 text-center text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300">
                          <div className="flex items-center justify-center gap-0.5">
                            <span className="cursor-grab active:cursor-grabbing">
                              <GripVertical className="w-3.5 h-3.5" />
                            </span>
                            <div className="flex flex-col">
                              <button
                                type="button"
                                onClick={() => moveRow(index, 'up')}
                                disabled={index === 0}
                                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-20"
                              >
                                <ArrowUp className="w-2.5 h-2.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveRow(index, 'down')}
                                disabled={index === currentQuote.rows.length - 1}
                                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-20"
                              >
                                <ArrowDown className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          </div>
                        </td>
                        <td colSpan={5} className="p-2.5">
                          <input
                            type="text"
                            value={row.title || ''}
                            onChange={(e) => updateQuoteRow(row.id, { title: e.target.value })}
                            placeholder="Nhập tiêu đề phụ in nghiêng..."
                            className="w-full bg-transparent font-semibold italic text-xs text-slate-700 dark:text-slate-300 outline-none dark:placeholder-slate-500"
                          />
                        </td>
                        <td className="p-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => removeQuoteRow(row.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition"
                            title="Xóa tiêu đề phụ"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  }

                  if (row.type === 'subtotal') {
                    const rowSubtotal = getSubtotalForRow(row.id);
                    return (
                      <tr
                        key={row.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, index)}
                        onDragOver={(e) => handleDragOver(e, index)}
                        onDragEnd={handleDragEnd}
                        className={`bg-emerald-50/40 dark:bg-emerald-950/30 font-semibold text-emerald-950 dark:text-emerald-300 border-t-2 border-emerald-200/90 dark:border-emerald-900/70 group ${
                          draggedIdx === index ? 'opacity-40' : ''
                        }`}
                      >
                        <td className="p-2.5 text-center text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300">
                          <div className="flex items-center justify-center gap-0.5">
                            <span className="cursor-grab active:cursor-grabbing">
                              <GripVertical className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </td>
                        <td colSpan={4} className="p-2.5 text-right uppercase tracking-wider text-[11px] text-emerald-900 dark:text-emerald-300">
                          Tổng nhóm
                        </td>
                        <td className="p-2.5 text-right tabular-nums font-bold text-[#0B5D45] dark:text-emerald-400">
                          {money(rowSubtotal)}
                        </td>
                        <td className="p-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => removeQuoteRow(row.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition"
                            title="Xóa dòng tổng nhóm"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  }

                  // Normal Item Row
                  itemCounter++;
                  const catItem = findCatalogPrice(row);
                  const isPriceDifferent =
                    catItem && Number(row.price) !== Number(catItem.price);
                  const lineTotal = (Number(row.price) || 0) * (Number(row.qty) || 0);
                  const canSplitSpec = Boolean(row.name && /(?:^|\s)\+\s+/.test(row.name));

                  return (
                    <tr
                      key={row.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, index)}
                      onDragOver={(e) => handleDragOver(e, index)}
                      onDragEnd={handleDragEnd}
                      className={`bg-white dark:bg-slate-900 hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors group ${
                        draggedIdx === index ? 'opacity-40 bg-slate-100 dark:bg-slate-800' : ''
                      }`}
                    >
                      {/* Drag & STT */}
                      <td className="p-2.5 text-center align-top">
                        <div className="flex items-center justify-center gap-1 pt-1">
                          <span className="cursor-grab active:cursor-grabbing text-slate-300 dark:text-slate-600 group-hover:text-slate-500 dark:group-hover:text-slate-400 transition">
                            <GripVertical className="w-3 h-3" />
                          </span>
                          <div className="flex flex-col">
                            <button
                              type="button"
                              onClick={() => moveRow(index, 'up')}
                              disabled={index === 0}
                              className="text-slate-300 dark:text-slate-600 hover:text-[#0B5D45] dark:hover:text-emerald-400 disabled:opacity-20"
                            >
                              <ArrowUp className="w-2.5 h-2.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveRow(index, 'down')}
                              disabled={index === currentQuote.rows.length - 1}
                              className="text-slate-300 dark:text-slate-600 hover:text-[#0B5D45] dark:hover:text-emerald-400 disabled:opacity-20"
                            >
                              <ArrowDown className="w-2.5 h-2.5" />
                            </button>
                          </div>
                          <span className="tabular-nums font-semibold text-slate-600 dark:text-slate-400 text-xs">
                            {itemCounter}
                          </span>
                        </div>
                      </td>

                      {/* Name & Details */}
                      <td className="p-2.5 align-top">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={() => openPricePicker(row.id)}
                              className="text-left font-semibold text-slate-900 dark:text-slate-100 hover:text-[#0B5D45] dark:hover:text-emerald-400 transition max-w-full text-xs sm:text-[13px]"
                            >
                              {row.itemName || 'Chọn hạng mục áp giá...'}
                            </button>

                            {!catItem ? (
                              <span className="text-[10px] font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 px-1.5 py-0.5 rounded border border-amber-200/80 dark:border-amber-800/70">
                                Chưa có trong bảng giá
                              </span>
                            ) : isPriceDifferent ? (
                              <span className="text-[10px] font-medium text-blue-800 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 px-1.5 py-0.5 rounded border border-blue-200/80 dark:border-blue-800/70">
                                Giá khác bảng giá
                              </span>
                            ) : (
                              <span className="text-[10px] font-medium text-[#0B5D45] dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded border border-emerald-200/80 dark:border-emerald-800/70">
                                Đã đồng bộ
                              </span>
                            )}
                          </div>

                          <div className="space-y-1">
                            <AutoResizeTextarea
                              value={row.name || ''}
                              onChange={(e) =>
                                updateQuoteRow(row.id, {
                                  name: e.target.value,
                                  detailIsCustom: true,
                                })
                              }
                              placeholder="Mô tả quy cách kỹ thuật riêng cho báo giá này..."
                              className="w-full p-1.5 text-xs text-slate-600 dark:text-slate-300 bg-transparent hover:bg-white dark:hover:bg-slate-800/80 focus:bg-white dark:focus:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-[#0B5D45] dark:focus:border-emerald-500 rounded-lg outline-none transition leading-relaxed auto-grow item-detail-textarea"
                              minHeight={30}
                            />
                            {canSplitSpec && (
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateQuoteRow(row.id, {
                                      name: formatDetailMultiline(row.name),
                                      detailIsCustom: true,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 text-[10px] text-[#0B5D45] dark:text-emerald-300 bg-emerald-50/90 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200/80 dark:border-emerald-800/70 px-2 py-0.5 rounded-md font-semibold transition"
                                  title="Tự động tách các mục dấu '+' thành từng dòng riêng"
                                >
                                  <CornerDownLeft className="w-2.5 h-2.5" />
                                  <span>Tách dòng (+)</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* ĐVT */}
                      <td className="p-2.5 text-center align-top">
                        <input
                          type="text"
                          value={row.unit || ''}
                          onChange={(e) => updateQuoteRow(row.id, { unit: e.target.value })}
                          placeholder="cái..."
                          className="w-full text-center p-1.5 text-xs bg-transparent hover:bg-white dark:hover:bg-slate-800/80 focus:bg-white dark:focus:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-[#0B5D45] dark:focus:border-emerald-500 rounded-lg outline-none font-medium text-slate-700 dark:text-slate-200 min-h-[36px]"
                        />
                      </td>

                      {/* Số lượng */}
                      <td className="p-2.5 text-right align-top">
                        <DecimalInput
                          value={row.qty}
                          onChange={(val) => updateQuoteRow(row.id, { qty: val })}
                          className="w-full text-right p-1.5 text-xs bg-transparent hover:bg-white dark:hover:bg-slate-800/80 focus:bg-white dark:focus:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-[#0B5D45] dark:focus:border-emerald-500 rounded-lg outline-none tabular-nums font-semibold text-slate-800 dark:text-slate-100 min-h-[36px]"
                          placeholder="1"
                        />
                      </td>

                      {/* Đơn giá */}
                      <td className="p-2.5 text-right align-top">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={formatMoneyInput(row.price)}
                          onInput={(e) => formatMoneyLive(e.currentTarget)}
                          onChange={(e) =>
                            updateQuoteRow(row.id, { price: parseMoneyInput(e.target.value) })
                          }
                          className="w-full text-right p-1.5 text-xs bg-transparent hover:bg-white dark:hover:bg-slate-800/80 focus:bg-white dark:focus:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-[#0B5D45] dark:focus:border-emerald-500 rounded-lg outline-none tabular-nums font-semibold text-slate-900 dark:text-slate-100 min-h-[36px]"
                        />
                      </td>

                      {/* Thành tiền */}
                      <td className="p-2.5 text-right align-top">
                        <div className="pt-2 tabular-nums font-bold text-slate-900 dark:text-slate-100 text-xs sm:text-[13px]">
                          {money(lineTotal)}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="p-2.5 text-center align-top">
                        <div className="flex items-center justify-center gap-1 pt-1">
                          {isPriceDifferent && (
                            <button
                              type="button"
                              onClick={() => updatePriceFromCurrentForRow(row.id)}
                              className="p-1.5 text-[#0B5D45] dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded-lg transition"
                              title="Cập nhật đơn giá bán mới từ bảng giá cho riêng hạng mục này"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => openQuickEdit(row.id)}
                            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-amber-700 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg transition"
                            title="Điều chỉnh nhanh thông số & bảng giá"
                          >
                            <Settings className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => removeQuoteRow(row.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition"
                            title="Xóa hạng mục"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Totals & Notes Section */}
        <div className="p-4 sm:p-5 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Notes & Terms */}
            <div className="lg:col-span-7 space-y-1.5">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                Ghi chú / Điều khoản báo giá
              </label>
              <textarea
                rows={5}
                value={currentQuote.notes}
                onChange={(e) => updateCurrentQuote({ notes: e.target.value })}
                placeholder="Điều khoản thanh toán, thời gian giao hàng, bảo hành..."
                className="w-full p-3 text-xs bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:border-[#0B5D45] dark:focus:border-emerald-500 focus:ring-2 focus:ring-emerald-700/10 dark:focus:ring-emerald-500/20 outline-none leading-relaxed text-slate-800 dark:text-slate-100 placeholder-slate-400 transition"
              />
            </div>

            {/* Calculations Box */}
            <div className="lg:col-span-5 bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                <span>Tạm tính ({itemCount} hạng mục)</span>
                <span className="tabular-nums font-semibold text-slate-900 dark:text-slate-100">{money(subtotal)}</span>
              </div>

              {currentQuote.discountEnabled && (
                <div className="flex items-center justify-between text-xs text-amber-800 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/40 px-2.5 py-1.5 rounded-lg border border-amber-200/70 dark:border-amber-800/60">
                  <span>
                    Giảm giá{' '}
                    {currentQuote.discountType === 'percent'
                      ? `(${formatDecimalInput(currentQuote.discountValue)}%)`
                      : ''}
                  </span>
                  <span className="tabular-nums font-semibold">- {money(discountAmount)}</span>
                </div>
              )}

              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                <span>Thuế VAT ({formatDecimalInput(currentQuote.vat)}%)</span>
                <span className="tabular-nums font-semibold text-slate-900 dark:text-slate-100">{money(vatAmount)}</span>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-3 flex items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100 uppercase tracking-tight block">
                    Tổng thanh toán
                  </span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500">Đã bao gồm thuế VAT</span>
                </div>
                <div className="text-right">
                  <span className="font-extrabold text-lg sm:text-xl text-[#0B5D45] dark:text-emerald-400 tabular-nums">
                    {money(grandTotal)}
                  </span>
                </div>
              </div>

              <div className="border-t border-dashed border-slate-200 dark:border-slate-800 pt-2.5 text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Bằng chữ: </span>
                <span className="italic">{numberToVietnameseWords(grandTotal)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Saved Quotes Card */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
              Danh sách báo giá đã lưu{' '}
              <span className="tabular-nums text-slate-500 dark:text-slate-400 font-semibold">({savedQuotes.length})</span>
            </h3>
          </div>
        </div>

        {savedQuotes.length === 0 ? (
          <p className="text-xs text-slate-400 dark:text-slate-500 py-3">
            Chưa có báo giá nào được lưu. Nhấn <strong>Lưu</strong> để lưu báo giá hiện tại.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto scrollbar-thin">
            {savedQuotes.map((q) => {
              const qSub = (q.rows || [])
                .filter((r) => r.type === 'item')
                .reduce((s, r) => s + (Number(r.price) || 0) * (Number(r.qty) || 0), 0);
              const qDisc = q.discountEnabled
                ? q.discountType === 'amount'
                  ? Math.min(qSub, Math.max(0, Number(q.discountValue) || 0))
                  : Math.min(qSub, Math.max(0, (qSub * (Number(q.discountValue) || 0)) / 100))
                : 0;
              const qTaxable = Math.max(0, qSub - qDisc);
              const qGrand = qTaxable + (qTaxable * (Number(q.vat) || 0)) / 100;
              const isCurrent = q.id === currentQuote.id;

              return (
                <div
                  key={q.id}
                  className={`py-2.5 px-3 rounded-lg flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition ${
                    isCurrent
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/60'
                      : ''
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold tabular-nums text-[#0B5D45] dark:text-emerald-400 text-xs">{q.no}</span>
                      <span className="text-slate-300 dark:text-slate-600">·</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-100 text-xs truncate max-w-xs">
                        {q.customer || 'Khách hàng'}
                      </span>
                      {q.company && (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:inline truncate max-w-xs">
                          ({q.company})
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                      <span className="tabular-nums">Ngày: {q.date}</span>
                      {q.project && <span className="truncate max-w-sm">· {q.project}</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="hidden sm:inline text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-300 mr-1">
                      {money(qGrand)}
                    </span>
                    <button
                      type="button"
                      onClick={() => loadSavedQuote(q.id)}
                      className="min-h-[36px] px-3 py-1 text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-[#0B5D45] dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/70 rounded-lg transition"
                    >
                      Mở
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateSavedQuote(q.id)}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
                      title="Nhân đôi báo giá"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSavedQuote(q.id)}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition"
                      title="Xóa báo giá"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. Sticky Desktop Summary Bar */}
      <div className="hidden md:flex sticky bottom-3 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 shadow-lg rounded-xl px-5 py-3 items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-5 lg:gap-7 flex-wrap text-xs">
          <div>
            <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 dark:text-slate-500 block">
              Tạm tính
            </span>
            <span className="tabular-nums font-bold text-slate-800 dark:text-slate-100 text-sm">
              {money(subtotal)}
            </span>
          </div>

          {currentQuote.discountEnabled && discountAmount > 0 && (
            <div className="pl-5 border-l border-slate-200 dark:border-slate-800">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-amber-600 dark:text-amber-400 block">
                Chiết khấu
              </span>
              <span className="tabular-nums font-bold text-amber-700 dark:text-amber-400 text-sm">
                - {money(discountAmount)}
              </span>
            </div>
          )}

          <div className="pl-5 border-l border-slate-200 dark:border-slate-800">
            <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 dark:text-slate-500 block">
              VAT ({formatDecimalInput(currentQuote.vat)}%)
            </span>
            <span className="tabular-nums font-bold text-slate-800 dark:text-slate-100 text-sm">
              {money(vatAmount)}
            </span>
          </div>

          <div className="pl-5 border-l border-slate-200 dark:border-slate-800">
            <span className="text-[10px] uppercase tracking-wider font-semibold text-emerald-700 dark:text-emerald-400 block">
              Tổng thanh toán
            </span>
            <span className="tabular-nums font-extrabold text-[#0B5D45] dark:text-emerald-400 text-base lg:text-lg">
              {money(grandTotal)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={addQuoteRow}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm mục</span>
          </button>
          <button
            type="button"
            onClick={saveQuote}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg bg-[#0B5D45] hover:bg-[#094a37] dark:bg-emerald-600 dark:hover:bg-emerald-500 active:scale-[0.98] text-white text-xs font-semibold shadow-xs transition whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Lưu báo giá</span>
          </button>
        </div>
      </div>

      {/* Mobile Floating Summary Bar (positioned cleanly above Bottom Nav) */}
      <div className="md:hidden fixed bottom-[76px] left-3 right-3 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 shadow-lg px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-2 text-xs print:hidden">
        <div className="min-w-0">
          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium truncate tabular-nums">
            Tạm tính: {money(subtotal)} · VAT {formatDecimalInput(currentQuote.vat)}%
          </div>
          <div className="tabular-nums font-extrabold text-sm text-[#0B5D45] dark:text-emerald-400 truncate">
            {money(grandTotal)}
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={addQuoteRow}
            className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 active:scale-95 text-slate-800 dark:text-slate-100 font-semibold text-xs flex items-center gap-1 transition whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Mục</span>
          </button>
          <button
            type="button"
            onClick={saveQuote}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#0B5D45] hover:bg-[#094a37] dark:bg-emerald-600 dark:hover:bg-emerald-500 active:scale-95 text-white font-semibold text-xs flex items-center gap-1 transition shadow-xs whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Lưu</span>
          </button>
        </div>
      </div>
    </div>
  );
};
