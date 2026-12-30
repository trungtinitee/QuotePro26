import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { useResponsiveViewMode } from '../../hooks/useResponsiveViewMode';
import { AutoResizeTextarea } from '../common/AutoResizeTextarea';
import { DecimalInput } from '../common/DecimalInput';
import {
  Coins,
  Plus,
  Save,
  RotateCcw,
  Key,
  Search,
  Copy,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Table,
  LayoutGrid,
  CornerDownLeft,
  Filter,
  ChevronDown,
  Layers,
} from 'lucide-react';
import {
  money,
  moneyPlain,
  formatMoneyInput,
  parseMoneyInput,
  formatMoneyLive,
} from '../../utils/currency';
import { PriceItem } from '../../types';
import { searchKeywordsMatch } from '../../utils/id';
import { formatDetailMultiline } from '../../utils/specFormat';

export const PriceCatalogTab: React.FC = () => {
  const {
    prices,
    addPriceItem,
    updatePriceItem,
    deletePriceItem,
    duplicatePriceItem,
    clearAllPrices,
    priceDraftDirty,
    savePriceChanges,
    discardPriceDraft,
    setIsGlobalKeyModalOpen,
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('all');
  const [catalogViewMode, setCatalogViewMode] = useResponsiveViewMode();
  const [expandedBreakdownIds, setExpandedBreakdownIds] = useState<Record<string, boolean>>({});

  const toggleBreakdownRow = (id: string) => {
    setExpandedBreakdownIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleDirectCostUpdate = (id: string, value: number) => {
    updatePriceItem(id, {
      cost: value,
      costMaterial: undefined,
      costLabor: undefined,
      costMachine: undefined,
    });
  };

  const handleBreakdownPartUpdate = (
    p: PriceItem,
    field: 'costMaterial' | 'costLabor' | 'costMachine',
    value: number
  ) => {
    const nextMaterial = field === 'costMaterial' ? value : Number(p.costMaterial) || 0;
    const nextLabor = field === 'costLabor' ? value : Number(p.costLabor) || 0;
    const nextMachine = field === 'costMachine' ? value : Number(p.costMachine) || 0;
    const hasAny = nextMaterial > 0 || nextLabor > 0 || nextMachine > 0;
    const nextCost = nextMaterial + nextLabor + nextMachine;

    updatePriceItem(p.id, {
      costMaterial: hasAny ? nextMaterial : undefined,
      costLabor: hasAny ? nextLabor : undefined,
      costMachine: hasAny ? nextMachine : undefined,
      cost: nextCost,
    });
  };

  const formatBreakdownSummary = (p: PriceItem) => {
    const parts: string[] = [];
    if ((Number(p.costMaterial) || 0) > 0) parts.push(`VT: ${moneyPlain(p.costMaterial)}`);
    if ((Number(p.costLabor) || 0) > 0) parts.push(`NC: ${moneyPlain(p.costLabor)}`);
    if ((Number(p.costMachine) || 0) > 0) parts.push(`M: ${moneyPlain(p.costMachine)}`);
    return parts.join(' · ');
  };

  const groups = useMemo(() => {
    const set = new Set<string>();
    prices.forEach((p) => {
      if (p.group?.trim()) set.add(p.group.trim());
    });
    return Array.from(set);
  }, [prices]);

  const filteredPrices = useMemo(() => {
    return prices.filter((p) => {
      if (selectedGroup !== 'all' && p.group?.trim() !== selectedGroup) {
        return false;
      }
      return searchKeywordsMatch(`${p.code} ${p.name} ${p.group} ${p.detail}`, searchTerm);
    });
  }, [prices, searchTerm, selectedGroup]);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. Prominent Unsaved Draft Warning Banner */}
      {priceDraftDirty && (
        <div
          role="status"
          className="bg-amber-50 dark:bg-amber-950/40 border border-amber-300/90 dark:border-amber-800/80 rounded-xl p-3.5 sm:p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-150"
        >
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="font-bold text-xs sm:text-sm text-amber-950 dark:text-amber-200">
                Có thay đổi nháp chưa lưu chính thức
              </h3>
              <p className="text-xs text-amber-800/90 dark:text-amber-300/90 mt-0.5">
                Nhấn <strong>Lưu cập nhật giá</strong> để áp dụng bảng giá mới làm giá nguồn cho toàn hệ thống, hoặc <strong>Hủy nháp</strong> để quay lại bản đã lưu.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <button
              type="button"
              onClick={discardPriceDraft}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg bg-white dark:bg-slate-900 hover:bg-amber-100/70 dark:hover:bg-slate-800 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-800 text-xs font-semibold transition whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Hủy nháp</span>
            </button>
            <button
              type="button"
              onClick={savePriceChanges}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg bg-[#0B5D45] hover:bg-[#094a37] dark:bg-emerald-600 dark:hover:bg-emerald-500 active:scale-[0.98] text-white text-xs font-semibold shadow-xs transition whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Lưu cập nhật giá</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. Page Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 sm:p-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/60 text-[#0B5D45] dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Coins className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base sm:text-lg text-slate-900 dark:text-slate-100">
                Danh mục hạng mục &amp; Đơn giá nguồn
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Giá bán = Giá vốn × Hệ số lợi nhuận. Đơn giá đã lưu là nguồn chuẩn cho báo giá &amp; phân tích lợi nhuận.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {!priceDraftDirty && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-[#0B5D45] dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 text-xs font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Đã lưu chính thức</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => setIsGlobalKeyModalOpen(true)}
              className="min-h-[40px] px-3 py-2 rounded-lg bg-white dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition border border-slate-200 dark:border-slate-700 whitespace-nowrap"
              title="Xem danh sách GlobalKey định danh"
            >
              <Key className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>Xem GlobalKey</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. Sticky Compact Search, Group Filter & Action Bar */}
      <div className="sticky top-[68px] z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-xs p-3 sm:p-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
          {/* Search & Group Filter */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm mã, tên, quy cách (dùng ';' để kết hợp nhiều từ khóa)..."
                className="w-full min-h-[40px] pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50/70 dark:bg-slate-800/80 focus:bg-white dark:focus:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:border-[#0B5D45] dark:focus:border-emerald-500 focus:ring-2 focus:ring-emerald-700/10 dark:focus:ring-emerald-500/20 outline-none text-slate-800 dark:text-slate-100 placeholder-slate-400 transition"
              />
            </div>

            {groups.length > 0 && (
              <div className="relative sm:w-52 shrink-0">
                <Filter className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <select
                  value={selectedGroup}
                  onChange={(e) => setSelectedGroup(e.target.value)}
                  className="w-full min-h-[40px] pl-8 pr-3 py-2 text-xs sm:text-sm bg-slate-50/70 dark:bg-slate-800/80 focus:bg-white dark:focus:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:border-[#0B5D45] dark:focus:border-emerald-500 outline-none text-slate-700 dark:text-slate-100 font-medium"
                >
                  <option value="all">Tất cả nhóm ({prices.length})</option>
                  {groups.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Primary Actions + View Toggle */}
          <div className="flex items-center justify-between lg:justify-end gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => addPriceItem()}
                className="inline-flex items-center gap-1.5 bg-[#0B5D45] hover:bg-[#094a37] dark:bg-emerald-600 dark:hover:bg-emerald-500 active:scale-[0.98] text-white min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold shadow-xs transition whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm hạng mục</span>
              </button>

              {priceDraftDirty && (
                <button
                  type="button"
                  onClick={savePriceChanges}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 dark:bg-amber-600 dark:hover:bg-amber-500 text-white text-xs font-semibold transition whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Lưu giá</span>
                </button>
              )}
            </div>

            {/* View Mode Toggle */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700 shrink-0">
              <button
                type="button"
                onClick={() => setCatalogViewMode('cards')}
                className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap ${
                  catalogViewMode === 'cards'
                    ? 'bg-[#0B5D45] dark:bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Thẻ</span>
              </button>

              <button
                type="button"
                onClick={() => setCatalogViewMode('table')}
                className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap ${
                  catalogViewMode === 'table'
                    ? 'bg-[#0B5D45] dark:bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Table className="w-3.5 h-3.5" />
                <span>Bảng</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Main Catalog Content Card */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
        {filteredPrices.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm">
              {prices.length === 0
                ? 'Chưa có hạng mục nào trong danh mục giá.'
                : 'Không tìm thấy hạng mục nào khớp với bộ lọc hiện tại.'}
            </p>
            {prices.length === 0 && (
              <button
                type="button"
                onClick={() => addPriceItem()}
                className="inline-flex items-center gap-1.5 bg-[#0B5D45] hover:bg-[#094a37] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition"
              >
                <Plus className="w-4 h-4" />
                <span>Thêm hạng mục đầu tiên</span>
              </button>
            )}
          </div>
        ) : catalogViewMode === 'cards' ? (
          /* Cards View for Mobile/Tablet */
          <div className="p-3 sm:p-4 space-y-3 bg-slate-50/60 dark:bg-slate-950/60">
            {filteredPrices.map((p) => {
              const canSplitSpec = Boolean(p.detail && /(?:^|\s)\+\s+/.test(p.detail));

              return (
                <div
                  key={p.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 shadow-xs space-y-3"
                >
                  {/* Header: Code badge, Group input, Duplicate, Delete */}
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="tabular-nums font-bold text-xs text-[#0B5D45] dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800/70 px-2.5 py-1 rounded-md">
                        {p.code}
                      </span>
                      <input
                        type="text"
                        value={p.group || ''}
                        onChange={(e) => updatePriceItem(p.id, { group: e.target.value })}
                        placeholder="Nhóm (VD: Thiết bị)..."
                        className="min-h-[36px] text-xs text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/80 focus:bg-white dark:focus:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:border-[#0B5D45] dark:focus:border-emerald-500 rounded-lg px-2.5 py-1 outline-none font-medium max-w-[160px] dark:placeholder-slate-400"
                      />
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => duplicatePriceItem(p.id)}
                        className="min-h-[40px] min-w-[38px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
                        title="Nhân đôi hạng mục"
                      >
                        <Copy className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => deletePriceItem(p.id)}
                        className="min-h-[40px] min-w-[38px] flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition"
                        title="Xóa hạng mục"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Name */}
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                      Tên hạng mục
                    </label>
                    <input
                      type="text"
                      value={p.name}
                      onChange={(e) => updatePriceItem(p.id, { name: e.target.value })}
                      placeholder="Nhập tên hạng mục..."
                      className="w-full min-h-[40px] px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:bg-white dark:focus:bg-slate-800 focus:border-[#0B5D45] dark:focus:border-emerald-500 outline-none font-semibold text-slate-900 dark:text-slate-100 dark:placeholder-slate-400"
                    />
                  </div>

                  {/* Specs */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        Quy cách kỹ thuật / Chi tiết
                      </label>
                      {canSplitSpec && (
                        <button
                          type="button"
                          onClick={() => updatePriceItem(p.id, { detail: formatDetailMultiline(p.detail) })}
                          className="inline-flex items-center gap-1 text-[11px] text-[#0B5D45] dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200/80 dark:border-emerald-800/70 px-2 py-1 rounded-md font-semibold transition min-h-[28px]"
                          title="Tự động tách các mục dấu '+' thành từng dòng riêng"
                        >
                          <CornerDownLeft className="w-3 h-3" />
                          <span>Tách dòng (+)</span>
                        </button>
                      )}
                    </div>
                    <AutoResizeTextarea
                      value={p.detail}
                      onChange={(e) => updatePriceItem(p.id, { detail: e.target.value })}
                      placeholder="Mô tả kỹ thuật, xuất xứ, thông số..."
                      className="w-full p-2.5 text-xs text-slate-700 dark:text-slate-200 bg-slate-50/70 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:bg-white dark:focus:bg-slate-800 focus:border-[#0B5D45] dark:focus:border-emerald-500 outline-none transition leading-relaxed auto-grow item-detail-textarea"
                      minHeight={38}
                    />
                  </div>

                  {/* Numbers Grid: ĐVT, Giá vốn, Hệ số, Giá bán */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 text-center">
                        ĐVT
                      </label>
                      <input
                        type="text"
                        value={p.unit}
                        onChange={(e) => updatePriceItem(p.id, { unit: e.target.value })}
                        placeholder="cái..."
                        className="w-full min-h-[40px] text-center p-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:bg-white dark:focus:bg-slate-800 focus:border-[#0B5D45] dark:focus:border-emerald-500 outline-none font-medium text-slate-700 dark:text-slate-100"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 text-right">
                        Giá vốn (đ)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={formatMoneyInput(p.cost)}
                        onInput={(e) => formatMoneyLive(e.currentTarget)}
                        onChange={(e) =>
                          handleDirectCostUpdate(p.id, parseMoneyInput(e.target.value))
                        }
                        className="w-full min-h-[40px] text-right p-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:bg-white dark:focus:bg-slate-800 focus:border-[#0B5D45] dark:focus:border-emerald-500 outline-none tabular-nums font-semibold text-slate-900 dark:text-slate-100"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 text-right">
                        Hệ số lãi
                      </label>
                      <DecimalInput
                        value={p.profitFactor}
                        onChange={(val) => updatePriceItem(p.id, { profitFactor: val })}
                        className="w-full min-h-[40px] text-right p-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:bg-white dark:focus:bg-slate-800 focus:border-[#0B5D45] dark:focus:border-emerald-500 outline-none tabular-nums font-semibold text-slate-900 dark:text-slate-100"
                        placeholder="1,2"
                      />
                    </div>

                    <div className="bg-emerald-50/70 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/70 rounded-lg p-2 flex flex-col justify-center">
                      <span className="text-[10px] font-semibold text-emerald-800 dark:text-emerald-400 uppercase tracking-wider text-right block">
                        Giá bán (đ)
                      </span>
                      <span className="tabular-nums font-extrabold text-xs sm:text-sm text-[#0B5D45] dark:text-emerald-400 text-right mt-0.5">
                        {money(p.price)}
                      </span>
                    </div>
                  </div>

                  {/* Compact 3-part Cost Breakdown in Cards View */}
                  <div className="bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 rounded-lg p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1">
                        <Layers className="w-3 h-3 text-[#0B5D45] dark:text-emerald-400" />
                        <span>Tách giá vốn (tùy chọn)</span>
                      </span>
                      <span className="text-slate-400 dark:text-slate-500">
                        Vật tư + Nhân công + Máy = Giá vốn
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-0.5 text-right">
                          Vật tư (đ)
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={p.costMaterial ? formatMoneyInput(p.costMaterial) : ''}
                          onInput={(e) => formatMoneyLive(e.currentTarget)}
                          onChange={(e) =>
                            handleBreakdownPartUpdate(p, 'costMaterial', parseMoneyInput(e.target.value))
                          }
                          placeholder="0"
                          className="w-full min-h-[34px] text-right px-2 py-1 text-xs bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md focus:border-[#0B5D45] dark:focus:border-emerald-500 outline-none tabular-nums font-medium text-slate-800 dark:text-slate-100 dark:placeholder-slate-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-0.5 text-right">
                          Nhân công (đ)
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={p.costLabor ? formatMoneyInput(p.costLabor) : ''}
                          onInput={(e) => formatMoneyLive(e.currentTarget)}
                          onChange={(e) =>
                            handleBreakdownPartUpdate(p, 'costLabor', parseMoneyInput(e.target.value))
                          }
                          placeholder="0"
                          className="w-full min-h-[34px] text-right px-2 py-1 text-xs bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md focus:border-[#0B5D45] dark:focus:border-emerald-500 outline-none tabular-nums font-medium text-slate-800 dark:text-slate-100 dark:placeholder-slate-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-0.5 text-right">
                          Máy (đ)
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={p.costMachine ? formatMoneyInput(p.costMachine) : ''}
                          onInput={(e) => formatMoneyLive(e.currentTarget)}
                          onChange={(e) =>
                            handleBreakdownPartUpdate(p, 'costMachine', parseMoneyInput(e.target.value))
                          }
                          placeholder="0"
                          className="w-full min-h-[34px] text-right px-2 py-1 text-xs bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md focus:border-[#0B5D45] dark:focus:border-emerald-500 outline-none tabular-nums font-medium text-slate-800 dark:text-slate-100 dark:placeholder-slate-500"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Master Catalog Table View with Sticky Header */
          <div className="overflow-auto max-h-[68vh] scrollbar-thin">
            <table className="w-full text-left text-xs border-collapse min-w-[820px]">
              <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-slate-800/95 backdrop-blur-xs shadow-[0_1px_0_0_#e2e8f0] dark:shadow-[0_1px_0_0_#1e293b]">
                <tr className="text-slate-600 dark:text-slate-200 font-bold uppercase text-[10px] tracking-wider">
                  <th className="p-3 w-24">Mã</th>
                  <th className="p-3 min-w-[180px]">Tên hạng mục</th>
                  <th className="p-3 min-w-[240px]">Chi tiết hạng mục / Quy cách</th>
                  <th className="p-3 w-20 text-center">ĐVT</th>
                  <th className="p-3 w-28 text-right">Giá vốn</th>
                  <th className="p-3 w-24 text-right">Hệ số</th>
                  <th className="p-3 w-32 text-right">Giá bán</th>
                  <th className="p-3 w-28">Nhóm</th>
                  <th className="p-3 w-24 text-center">Thao tác</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredPrices.map((p) => {
                  const canSplitSpec = Boolean(p.detail && /(?:^|\s)\+\s+/.test(p.detail));
                  const breakdownSummary = formatBreakdownSummary(p);
                  const isBreakdownExpanded = !!expandedBreakdownIds[p.id];

                  return (
                    <React.Fragment key={p.id}>
                      <tr className="bg-white dark:bg-slate-900 hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition">
                        {/* Mã */}
                        <td className="p-2.5 align-top">
                          <input
                            type="text"
                            value={p.code}
                            readOnly
                            className="w-full min-h-[36px] p-1 tabular-nums font-bold text-[#0B5D45] dark:text-emerald-300 bg-emerald-50/60 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/70 rounded-lg text-xs text-center cursor-not-allowed"
                            title="Mã tự động do hệ thống cấp"
                          />
                        </td>

                        {/* Tên */}
                        <td className="p-2.5 align-top">
                          <input
                            type="text"
                            value={p.name}
                            onChange={(e) => updatePriceItem(p.id, { name: e.target.value })}
                            placeholder="Tên hạng mục..."
                            className="w-full min-h-[36px] p-1.5 font-semibold text-slate-900 dark:text-slate-100 bg-transparent hover:bg-white dark:hover:bg-slate-800/80 focus:bg-white dark:focus:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-[#0B5D45] dark:focus:border-emerald-500 rounded-lg outline-none dark:placeholder-slate-400"
                          />
                        </td>

                        {/* Chi tiết */}
                        <td className="p-2.5 align-top">
                          <div className="space-y-1">
                            <AutoResizeTextarea
                              value={p.detail}
                              onChange={(e) => updatePriceItem(p.id, { detail: e.target.value })}
                              placeholder="Mô tả kỹ thuật, xuất xứ..."
                              className="w-full p-1.5 text-slate-600 dark:text-slate-300 bg-transparent hover:bg-white dark:hover:bg-slate-800/80 focus:bg-white dark:focus:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-[#0B5D45] dark:focus:border-emerald-500 rounded-lg outline-none text-xs leading-relaxed auto-grow item-detail-textarea"
                              minHeight={30}
                            />
                            {canSplitSpec && (
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => updatePriceItem(p.id, { detail: formatDetailMultiline(p.detail) })}
                                  className="inline-flex items-center gap-1 text-[10px] text-[#0B5D45] dark:text-emerald-300 bg-emerald-50/90 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200/80 dark:border-emerald-800/70 px-2 py-0.5 rounded-md font-semibold transition"
                                  title="Tự động tách các mục '+' thành từng dòng riêng"
                                >
                                  <CornerDownLeft className="w-2.5 h-2.5" />
                                  <span>Tách dòng (+)</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </td>

                        {/* ĐVT */}
                        <td className="p-2.5 text-center align-top">
                          <input
                            type="text"
                            value={p.unit}
                            onChange={(e) => updatePriceItem(p.id, { unit: e.target.value })}
                            placeholder="cái..."
                            className="w-full min-h-[36px] p-1.5 text-center font-medium text-slate-700 dark:text-slate-200 bg-transparent hover:bg-white dark:hover:bg-slate-800/80 focus:bg-white dark:focus:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-[#0B5D45] dark:focus:border-emerald-500 rounded-lg outline-none"
                          />
                        </td>

                        {/* Giá vốn + nút mở rộng tách 3 phần */}
                        <td className="p-2.5 text-right align-top">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={formatMoneyInput(p.cost)}
                            onInput={(e) => formatMoneyLive(e.currentTarget)}
                            onChange={(e) =>
                              handleDirectCostUpdate(p.id, parseMoneyInput(e.target.value))
                            }
                            className="w-full min-h-[36px] p-1.5 text-right tabular-nums font-semibold text-slate-800 dark:text-slate-100 bg-transparent hover:bg-white dark:hover:bg-slate-800/80 focus:bg-white dark:focus:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-[#0B5D45] dark:focus:border-emerald-500 rounded-lg outline-none"
                          />
                          <div className="mt-1 flex justify-end">
                            <button
                              type="button"
                              onClick={() => toggleBreakdownRow(p.id)}
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold transition ${
                                isBreakdownExpanded || breakdownSummary
                                  ? 'text-[#0B5D45] dark:text-emerald-400 bg-emerald-50/80 dark:bg-emerald-950/50 hover:bg-emerald-100/80 dark:hover:bg-emerald-950'
                                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                              title={
                                breakdownSummary
                                  ? `${breakdownSummary} (Nhấn để chỉnh sửa chi tiết VT/NC/M)`
                                  : 'Tách giá vốn thành Vật tư, Nhân công, Máy'
                              }
                            >
                              <Layers className="w-2.5 h-2.5" />
                              <span>{breakdownSummary ? 'VT/NC/M' : 'Tách vốn'}</span>
                              <ChevronDown
                                className={`w-2.5 h-2.5 transition-transform ${
                                  isBreakdownExpanded ? 'rotate-180' : ''
                                }`}
                              />
                            </button>
                          </div>
                          {breakdownSummary && !isBreakdownExpanded && (
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5 leading-tight text-right">
                              {breakdownSummary}
                            </div>
                          )}
                        </td>

                        {/* Hệ số */}
                        <td className="p-2.5 text-right align-top">
                          <DecimalInput
                            value={p.profitFactor}
                            onChange={(val) => updatePriceItem(p.id, { profitFactor: val })}
                            className="w-full min-h-[36px] p-1.5 text-right tabular-nums font-semibold text-slate-800 dark:text-slate-100 bg-transparent hover:bg-white dark:hover:bg-slate-800/80 focus:bg-white dark:focus:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-[#0B5D45] dark:focus:border-emerald-500 rounded-lg outline-none"
                            placeholder="1,2"
                          />
                        </td>

                        {/* Giá bán */}
                        <td className="p-2.5 text-right align-top">
                          <div className="pt-2 tabular-nums font-bold text-[#0B5D45] dark:text-emerald-400 text-xs sm:text-[13px]">
                            {money(p.price)}
                          </div>
                        </td>

                        {/* Nhóm */}
                        <td className="p-2.5 align-top">
                          <input
                            type="text"
                            value={p.group}
                            onChange={(e) => updatePriceItem(p.id, { group: e.target.value })}
                            placeholder="Nhóm..."
                            className="w-full min-h-[36px] p-1.5 text-slate-600 dark:text-slate-300 bg-transparent hover:bg-white dark:hover:bg-slate-800/80 focus:bg-white dark:focus:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-[#0B5D45] dark:focus:border-emerald-500 rounded-lg outline-none dark:placeholder-slate-400"
                          />
                        </td>

                        {/* Actions */}
                        <td className="p-2.5 text-center align-top">
                          <div className="flex items-center justify-center gap-1 pt-1">
                            <button
                              type="button"
                              onClick={() => duplicatePriceItem(p.id)}
                              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
                              title="Nhân đôi hạng mục"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => deletePriceItem(p.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition"
                              title="Xóa hạng mục"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {isBreakdownExpanded && (
                        <tr className="bg-slate-50/90 dark:bg-slate-800/40">
                          <td colSpan={9} className="px-4 py-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                <Layers className="w-3.5 h-3.5 text-[#0B5D45] dark:text-emerald-400" />
                                <span>Tách giá vốn cho {p.code}:</span>
                              </div>

                              <div className="flex flex-wrap items-center gap-3 flex-1 justify-end">
                                <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                                  <span className="font-semibold">Vật tư:</span>
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={p.costMaterial ? formatMoneyInput(p.costMaterial) : ''}
                                    onInput={(e) => formatMoneyLive(e.currentTarget)}
                                    onChange={(e) =>
                                      handleBreakdownPartUpdate(p, 'costMaterial', parseMoneyInput(e.target.value))
                                    }
                                    placeholder="0"
                                    className="w-28 px-2 py-1 text-right text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md focus:border-[#0B5D45] dark:focus:border-emerald-500 outline-none tabular-nums font-semibold text-slate-800 dark:text-slate-100"
                                  />
                                </label>

                                <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                                  <span className="font-semibold">Nhân công:</span>
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={p.costLabor ? formatMoneyInput(p.costLabor) : ''}
                                    onInput={(e) => formatMoneyLive(e.currentTarget)}
                                    onChange={(e) =>
                                      handleBreakdownPartUpdate(p, 'costLabor', parseMoneyInput(e.target.value))
                                    }
                                    placeholder="0"
                                    className="w-28 px-2 py-1 text-right text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md focus:border-[#0B5D45] dark:focus:border-emerald-500 outline-none tabular-nums font-semibold text-slate-800 dark:text-slate-100"
                                  />
                                </label>

                                <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                                  <span className="font-semibold">Máy:</span>
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={p.costMachine ? formatMoneyInput(p.costMachine) : ''}
                                    onInput={(e) => formatMoneyLive(e.currentTarget)}
                                    onChange={(e) =>
                                      handleBreakdownPartUpdate(p, 'costMachine', parseMoneyInput(e.target.value))
                                    }
                                    placeholder="0"
                                    className="w-28 px-2 py-1 text-right text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md focus:border-[#0B5D45] dark:focus:border-emerald-500 outline-none tabular-nums font-semibold text-slate-800 dark:text-slate-100"
                                  />
                                </label>

                                <button
                                  type="button"
                                  onClick={() => toggleBreakdownRow(p.id)}
                                  className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                                >
                                  Thu gọn
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer info */}
        <div className="px-4 py-3.5 bg-slate-50 dark:bg-slate-900/80 border-t border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div className="tabular-nums">
            Hiển thị <strong className="text-slate-800 dark:text-slate-100">{filteredPrices.length}</strong> /{' '}
            <strong className="text-slate-800 dark:text-slate-100">{prices.length}</strong> đơn giá trong danh mục.
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={clearAllPrices}
              className="text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:underline font-semibold"
            >
              Xóa toàn bộ đơn giá...
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
