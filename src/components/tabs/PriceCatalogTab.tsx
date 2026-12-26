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
} from 'lucide-react';
import {
  money,
  formatMoneyInput,
  parseMoneyInput,
  formatMoneyLive,
} from '../../utils/currency';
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
          className="bg-amber-50 border border-amber-300/90 rounded-xl p-3.5 sm:p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-150"
        >
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="font-bold text-xs sm:text-sm text-amber-950">
                Có thay đổi nháp chưa lưu chính thức
              </h3>
              <p className="text-xs text-amber-800/90 mt-0.5">
                Nhấn <strong>Lưu cập nhật giá</strong> để áp dụng bảng giá mới làm giá nguồn cho toàn hệ thống, hoặc <strong>Hủy nháp</strong> để quay lại bản đã lưu.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <button
              type="button"
              onClick={discardPriceDraft}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg bg-white hover:bg-amber-100/70 text-amber-900 border border-amber-300 text-xs font-semibold transition whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Hủy nháp</span>
            </button>
            <button
              type="button"
              onClick={savePriceChanges}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg bg-[#0B5D45] hover:bg-[#094a37] active:scale-[0.98] text-white text-xs font-semibold shadow-xs transition whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Lưu cập nhật giá</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. Page Header Card */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-4 sm:p-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/70 text-[#0B5D45] flex items-center justify-center shrink-0">
              <Coins className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base sm:text-lg text-slate-900">
                Danh mục hạng mục &amp; Đơn giá nguồn
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Giá bán = Giá vốn × Hệ số lợi nhuận. Đơn giá đã lưu là nguồn chuẩn cho báo giá &amp; phân tích lợi nhuận.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {!priceDraftDirty && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-[#0B5D45] border border-emerald-200/70 text-xs font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Đã lưu chính thức</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => setIsGlobalKeyModalOpen(true)}
              className="min-h-[40px] px-3 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition border border-slate-200 whitespace-nowrap"
              title="Xem danh sách GlobalKey định danh"
            >
              <Key className="w-3.5 h-3.5 text-slate-500" />
              <span>Xem GlobalKey</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. Sticky Compact Search, Group Filter & Action Bar */}
      <div className="sticky top-[68px] z-20 bg-white/95 backdrop-blur-md rounded-xl border border-slate-200/90 shadow-xs p-3 sm:p-3.5">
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
                className="w-full min-h-[40px] pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50/70 focus:bg-white border border-slate-200 rounded-lg focus:border-[#0B5D45] focus:ring-2 focus:ring-emerald-700/10 outline-none transition"
              />
            </div>

            {groups.length > 0 && (
              <div className="relative sm:w-52 shrink-0">
                <Filter className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <select
                  value={selectedGroup}
                  onChange={(e) => setSelectedGroup(e.target.value)}
                  className="w-full min-h-[40px] pl-8 pr-3 py-2 text-xs sm:text-sm bg-slate-50/70 focus:bg-white border border-slate-200 rounded-lg focus:border-[#0B5D45] outline-none text-slate-700 font-medium"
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
                className="inline-flex items-center gap-1.5 bg-[#0B5D45] hover:bg-[#094a37] active:scale-[0.98] text-white min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold shadow-xs transition whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm hạng mục</span>
              </button>

              {priceDraftDirty && (
                <button
                  type="button"
                  onClick={savePriceChanges}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Lưu giá</span>
                </button>
              )}
            </div>

            {/* View Mode Toggle */}
            <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 shrink-0">
              <button
                type="button"
                onClick={() => setCatalogViewMode('cards')}
                className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap ${
                  catalogViewMode === 'cards'
                    ? 'bg-[#0B5D45] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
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
                    ? 'bg-[#0B5D45] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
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
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        {filteredPrices.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-slate-500 text-xs sm:text-sm">
              {prices.length === 0
                ? 'Chưa có hạng mục nào trong danh mục giá.'
                : 'Không tìm thấy hạng mục nào khớp với bộ lọc hiện tại.'}
            </p>
            {prices.length === 0 && (
              <button
                type="button"
                onClick={() => addPriceItem()}
                className="inline-flex items-center gap-1.5 bg-[#0B5D45] hover:bg-[#094a37] text-white min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition"
              >
                <Plus className="w-4 h-4" />
                <span>Thêm hạng mục đầu tiên</span>
              </button>
            )}
          </div>
        ) : catalogViewMode === 'cards' ? (
          /* Cards View for Mobile/Tablet */
          <div className="p-3 sm:p-4 space-y-3 bg-slate-50/60">
            {filteredPrices.map((p) => {
              const canSplitSpec = Boolean(p.detail && /(?:^|\s)\+\s+/.test(p.detail));

              return (
                <div
                  key={p.id}
                  className="bg-white border border-slate-200/80 rounded-xl p-3.5 sm:p-4 shadow-xs space-y-3"
                >
                  {/* Header: Code badge, Group input, Duplicate, Delete */}
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="tabular-nums font-bold text-xs text-[#0B5D45] bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-md">
                        {p.code}
                      </span>
                      <input
                        type="text"
                        value={p.group || ''}
                        onChange={(e) => updatePriceItem(p.id, { group: e.target.value })}
                        placeholder="Nhóm (VD: Thiết bị)..."
                        className="min-h-[36px] text-xs text-slate-700 bg-slate-50 focus:bg-white border border-slate-200 focus:border-[#0B5D45] rounded-lg px-2.5 py-1 outline-none font-medium max-w-[160px]"
                      />
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => duplicatePriceItem(p.id)}
                        className="min-h-[40px] min-w-[38px] flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
                        title="Nhân đôi hạng mục"
                      >
                        <Copy className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => deletePriceItem(p.id)}
                        className="min-h-[40px] min-w-[38px] flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                        title="Xóa hạng mục"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Name */}
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                      Tên hạng mục
                    </label>
                    <input
                      type="text"
                      value={p.name}
                      onChange={(e) => updatePriceItem(p.id, { name: e.target.value })}
                      placeholder="Nhập tên hạng mục..."
                      className="w-full min-h-[40px] px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-[#0B5D45] outline-none font-semibold text-slate-900"
                    />
                  </div>

                  {/* Specs */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                        Quy cách kỹ thuật / Chi tiết
                      </label>
                      {canSplitSpec && (
                        <button
                          type="button"
                          onClick={() => updatePriceItem(p.id, { detail: formatDetailMultiline(p.detail) })}
                          className="inline-flex items-center gap-1 text-[11px] text-[#0B5D45] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 px-2 py-1 rounded-md font-semibold transition min-h-[28px]"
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
                      className="w-full p-2.5 text-xs text-slate-700 bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:border-[#0B5D45] outline-none transition leading-relaxed auto-grow item-detail-textarea"
                      minHeight={38}
                    />
                  </div>

                  {/* Numbers Grid: ĐVT, Giá vốn, Hệ số, Giá bán */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1 text-center">
                        ĐVT
                      </label>
                      <input
                        type="text"
                        value={p.unit}
                        onChange={(e) => updatePriceItem(p.id, { unit: e.target.value })}
                        placeholder="cái..."
                        className="w-full min-h-[40px] text-center p-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-[#0B5D45] outline-none font-medium text-slate-700"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1 text-right">
                        Giá vốn (đ)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={formatMoneyInput(p.cost)}
                        onInput={(e) => formatMoneyLive(e.currentTarget)}
                        onChange={(e) =>
                          updatePriceItem(p.id, { cost: parseMoneyInput(e.target.value) })
                        }
                        className="w-full min-h-[40px] text-right p-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-[#0B5D45] outline-none tabular-nums font-semibold text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1 text-right">
                        Hệ số lãi
                      </label>
                      <DecimalInput
                        value={p.profitFactor}
                        onChange={(val) => updatePriceItem(p.id, { profitFactor: val })}
                        className="w-full min-h-[40px] text-right p-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-[#0B5D45] outline-none tabular-nums font-semibold text-slate-900"
                        placeholder="1,2"
                      />
                    </div>

                    <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-lg p-2 flex flex-col justify-center">
                      <span className="text-[10px] font-semibold text-emerald-800 uppercase tracking-wider text-right block">
                        Giá bán (đ)
                      </span>
                      <span className="tabular-nums font-extrabold text-xs sm:text-sm text-[#0B5D45] text-right mt-0.5">
                        {money(p.price)}
                      </span>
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
              <thead className="sticky top-0 z-10 bg-slate-100/95 backdrop-blur-xs shadow-[0_1px_0_0_#e2e8f0]">
                <tr className="text-slate-600 font-bold uppercase text-[10px] tracking-wider">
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

              <tbody className="divide-y divide-slate-100">
                {filteredPrices.map((p) => {
                  const canSplitSpec = Boolean(p.detail && /(?:^|\s)\+\s+/.test(p.detail));

                  return (
                    <tr key={p.id} className="bg-white hover:bg-slate-50/80 transition">
                      {/* Mã */}
                      <td className="p-2.5 align-top">
                        <input
                          type="text"
                          value={p.code}
                          readOnly
                          className="w-full min-h-[36px] p-1 tabular-nums font-bold text-[#0B5D45] bg-emerald-50/60 border border-emerald-200/70 rounded-lg text-xs text-center cursor-not-allowed"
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
                          className="w-full min-h-[36px] p-1.5 font-semibold text-slate-900 bg-transparent hover:bg-white focus:bg-white border border-transparent hover:border-slate-200 focus:border-[#0B5D45] rounded-lg outline-none"
                        />
                      </td>

                      {/* Chi tiết */}
                      <td className="p-2.5 align-top">
                        <div className="space-y-1">
                          <AutoResizeTextarea
                            value={p.detail}
                            onChange={(e) => updatePriceItem(p.id, { detail: e.target.value })}
                            placeholder="Mô tả kỹ thuật, xuất xứ..."
                            className="w-full p-1.5 text-slate-600 bg-transparent hover:bg-white focus:bg-white border border-transparent hover:border-slate-200 focus:border-[#0B5D45] rounded-lg outline-none text-xs leading-relaxed auto-grow item-detail-textarea"
                            minHeight={30}
                          />
                          {canSplitSpec && (
                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() => updatePriceItem(p.id, { detail: formatDetailMultiline(p.detail) })}
                                className="inline-flex items-center gap-1 text-[10px] text-[#0B5D45] bg-emerald-50/90 hover:bg-emerald-100 border border-emerald-200/80 px-2 py-0.5 rounded-md font-semibold transition"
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
                          className="w-full min-h-[36px] p-1.5 text-center font-medium text-slate-700 bg-transparent hover:bg-white focus:bg-white border border-transparent hover:border-slate-200 focus:border-[#0B5D45] rounded-lg outline-none"
                        />
                      </td>

                      {/* Giá vốn */}
                      <td className="p-2.5 text-right align-top">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={formatMoneyInput(p.cost)}
                          onInput={(e) => formatMoneyLive(e.currentTarget)}
                          onChange={(e) =>
                            updatePriceItem(p.id, { cost: parseMoneyInput(e.target.value) })
                          }
                          className="w-full min-h-[36px] p-1.5 text-right tabular-nums font-semibold text-slate-800 bg-transparent hover:bg-white focus:bg-white border border-transparent hover:border-slate-200 focus:border-[#0B5D45] rounded-lg outline-none"
                        />
                      </td>

                      {/* Hệ số */}
                      <td className="p-2.5 text-right align-top">
                        <DecimalInput
                          value={p.profitFactor}
                          onChange={(val) => updatePriceItem(p.id, { profitFactor: val })}
                          className="w-full min-h-[36px] p-1.5 text-right tabular-nums font-semibold text-slate-800 bg-transparent hover:bg-white focus:bg-white border border-transparent hover:border-slate-200 focus:border-[#0B5D45] rounded-lg outline-none"
                          placeholder="1,2"
                        />
                      </td>

                      {/* Giá bán */}
                      <td className="p-2.5 text-right align-top">
                        <div className="pt-2 tabular-nums font-bold text-[#0B5D45] text-xs sm:text-[13px]">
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
                          className="w-full min-h-[36px] p-1.5 text-slate-600 bg-transparent hover:bg-white focus:bg-white border border-transparent hover:border-slate-200 focus:border-[#0B5D45] rounded-lg outline-none"
                        />
                      </td>

                      {/* Actions */}
                      <td className="p-2.5 text-center align-top">
                        <div className="flex items-center justify-center gap-1 pt-1">
                          <button
                            type="button"
                            onClick={() => duplicatePriceItem(p.id)}
                            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
                            title="Nhân đôi hạng mục"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => deletePriceItem(p.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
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

        {/* Footer info */}
        <div className="px-4 py-3.5 bg-slate-50 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="tabular-nums">
            Hiển thị <strong className="text-slate-800">{filteredPrices.length}</strong> /{' '}
            <strong className="text-slate-800">{prices.length}</strong> đơn giá trong danh mục.
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={clearAllPrices}
              className="text-rose-600 hover:text-rose-700 hover:underline font-semibold"
            >
              Xóa toàn bộ đơn giá...
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
