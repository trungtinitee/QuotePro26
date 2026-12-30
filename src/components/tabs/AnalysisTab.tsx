import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { useResponsiveViewMode } from '../../hooks/useResponsiveViewMode';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Receipt,
  PieChart,
  Table,
  LayoutGrid,
  Wallet,
  Package,
  Layers,
} from 'lucide-react';
import {
  money,
  moneyPlain,
  formatDecimalInput,
  formatMoneyInput,
  parseMoneyInput,
  formatMoneyLive,
} from '../../utils/currency';
import { DecimalInput } from '../common/DecimalInput';

export const AnalysisTab: React.FC = () => {
  const { currentQuote, updateCurrentQuote, findCatalogPrice } = useApp();
  const [viewMode, setViewMode] = useResponsiveViewMode();

  const taxRate = Math.max(0, Number(currentQuote.tndnRate) || 0);
  const taxBase: 'profit' | 'revenue' = currentQuote.tndnBase === 'revenue' ? 'revenue' : 'profit';
  const otherCosts = Math.max(0, Number(currentQuote.otherCosts) || 0);

  const items = useMemo(() => {
    return (currentQuote.rows || []).filter((r) => r.type === 'item');
  }, [currentQuote.rows]);

  const analysis = useMemo(() => {
    let subtotal = 0;
    let costTotal = 0;
    let totalMaterialCost = 0;
    let totalLaborCost = 0;
    let totalMachineCost = 0;
    let totalUnallocatedCost = 0;
    const missingItems: string[] = [];

    const itemDetails = items.map((r, i) => {
      const qty = Number(r.qty) || 0;
      const salePrice = Number(r.price) || 0;
      const saleTotal = salePrice * qty;
      subtotal += saleTotal;

      const cat = findCatalogPrice(r);
      const rowM = Number(r.costMaterial) || 0;
      const rowL = Number(r.costLabor) || 0;
      const rowMc = Number(r.costMachine) || 0;
      const rowHasBreakdown = rowM > 0 || rowL > 0 || rowMc > 0;

      const catM = Number(cat?.costMaterial) || 0;
      const catL = Number(cat?.costLabor) || 0;
      const catMc = Number(cat?.costMachine) || 0;
      const catHasBreakdown = catM > 0 || catL > 0 || catMc > 0;

      const hasBreakdown = rowHasBreakdown || catHasBreakdown;
      const costMaterial = rowHasBreakdown ? rowM : catHasBreakdown ? catM : 0;
      const costLabor = rowHasBreakdown ? rowL : catHasBreakdown ? catL : 0;
      const costMachine = rowHasBreakdown ? rowMc : catHasBreakdown ? catMc : 0;
      const breakdownUnitSum = costMaterial + costLabor + costMachine;

      const catHasCost = Boolean(cat && Number.isFinite(Number(cat.cost)) && Number(cat.cost) >= 0);
      let unitCost: number | null = null;
      if (rowHasBreakdown) {
        unitCost = breakdownUnitSum;
      } else if (catHasCost) {
        unitCost = catHasBreakdown ? Math.max(Number(cat!.cost), breakdownUnitSum) : Number(cat!.cost);
      } else if (catHasBreakdown) {
        unitCost = breakdownUnitSum;
      }

      const itemCostTotal = unitCost !== null ? unitCost * qty : 0;
      costTotal += itemCostTotal;

      if (unitCost !== null) {
        if (hasBreakdown) {
          const mTotal = costMaterial * qty;
          const lTotal = costLabor * qty;
          const mcTotal = costMachine * qty;
          totalMaterialCost += mTotal;
          totalLaborCost += lTotal;
          totalMachineCost += mcTotal;
          const residual = itemCostTotal - (mTotal + lTotal + mcTotal);
          if (residual > 0.01) {
            totalUnallocatedCost += residual;
          }
        } else {
          totalUnallocatedCost += itemCostTotal;
        }
      }

      const profit = unitCost !== null ? (salePrice - unitCost) * qty : null;

      if (!cat && !rowHasBreakdown) {
        missingItems.push(r.itemName || r.name || `Hạng mục #${i + 1}`);
      }

      return {
        row: r,
        catalogItem: cat,
        qty,
        salePrice,
        saleTotal,
        unitCost,
        itemCostTotal,
        profit,
        hasBreakdown,
        costMaterial,
        costLabor,
        costMachine,
      };
    });

    let discount = 0;
    if (currentQuote.discountEnabled) {
      discount =
        currentQuote.discountType === 'amount'
          ? Math.min(subtotal, Math.max(0, Number(currentQuote.discountValue) || 0))
          : Math.min(subtotal, Math.max(0, (subtotal * (Number(currentQuote.discountValue) || 0)) / 100));
    }

    const revenue = Math.max(0, subtotal - discount);
    const estimatedProfit = revenue - costTotal;
    const estimatedTax =
      taxBase === 'revenue'
        ? revenue > 0
          ? (revenue * taxRate) / 100
          : 0
        : estimatedProfit > 0
          ? (estimatedProfit * taxRate) / 100
          : 0;
    const finalProfit = estimatedProfit - estimatedTax - otherCosts;
    const margin = revenue > 0 ? (estimatedProfit / revenue) * 100 : 0;
    const finalMargin = revenue > 0 ? (finalProfit / revenue) * 100 : 0;

    return {
      subtotal,
      discount,
      revenue,
      costTotal,
      totalMaterialCost,
      totalLaborCost,
      totalMachineCost,
      totalUnallocatedCost,
      estimatedProfit,
      estimatedTax,
      otherCosts,
      finalProfit,
      margin,
      finalMargin,
      itemDetails,
      missingItems,
    };
  }, [
    items,
    currentQuote.discountEnabled,
    currentQuote.discountType,
    currentQuote.discountValue,
    taxRate,
    taxBase,
    otherCosts,
    findCatalogPrice,
  ]);

  const isProfitable = analysis.finalProfit >= 0;
  const taxAndOtherTotal = analysis.estimatedTax + analysis.otherCosts;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Page Header */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 sm:p-5 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/60 text-[#0B5D45] dark:text-emerald-400 flex items-center justify-center shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-bold text-base sm:text-lg text-slate-900 dark:text-slate-100">
              Phân tích hiệu quả &amp; Biên lợi nhuận
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Đối chiếu doanh thu thuần báo giá{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                {currentQuote.no || 'hiện tại'}
              </span>{' '}
              với giá vốn nguồn trong danh mục.
            </p>
          </div>
        </div>
      </div>

      {/* 1. Prominent 4-Card Top KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {/* KPI 1: Doanh thu thuần */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Doanh thu thuần
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-[#0B5D45] dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums tracking-tight">
              {money(analysis.revenue)}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums flex items-center justify-between gap-2">
              <span>Giá báo giá: {money(analysis.subtotal)}</span>
              {analysis.discount > 0 && (
                <span className="text-amber-700 dark:text-amber-400 font-semibold">-{money(analysis.discount)}</span>
              )}
            </div>
          </div>
        </div>

        {/* KPI 2: Tổng giá vốn */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Tổng giá vốn
            </span>
            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums tracking-tight">
              {money(analysis.costTotal)}
            </div>
            <div className="text-[11px] mt-1.5 tabular-nums">
              {analysis.missingItems.length > 0 ? (
                <span className="text-amber-700 dark:text-amber-400 font-semibold">
                  {analysis.missingItems.length} mục chưa có giá vốn nguồn
                </span>
              ) : (
                <span className="text-slate-500 dark:text-slate-400">
                  Lợi nhuận gộp: <strong className="text-slate-700 dark:text-slate-200">{money(analysis.estimatedProfit)}</strong> ({analysis.margin.toFixed(1).replace('.', ',')}%)
                </span>
              )}
            </div>
          </div>
        </div>

        {/* KPI 3: Thuế & Chi phí khác */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Thuế &amp; Chi phí khác
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums tracking-tight">
              {money(taxAndOtherTotal)}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums flex items-center justify-between gap-2">
              <span>
                Thuế ({formatDecimalInput(taxRate)}%): <strong className="text-slate-700 dark:text-slate-200">{money(analysis.estimatedTax)}</strong>
              </span>
              <span>Khác: {money(analysis.otherCosts)}</span>
            </div>
          </div>
        </div>

        {/* KPI 4: Lợi nhuận ròng & % Biên lợi nhuận */}
        <div
          className={`rounded-xl border shadow-xs p-4 sm:p-5 flex flex-col justify-between ${
            isProfitable
              ? 'bg-[#0B5D45] dark:bg-emerald-700 border-[#094a37] dark:border-emerald-600 text-white'
              : 'bg-rose-700 dark:bg-rose-800 border-rose-800 dark:border-rose-700 text-white'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[11px] font-bold uppercase tracking-wider ${
                isProfitable ? 'text-emerald-100' : 'text-rose-100'
              }`}
            >
              Lợi nhuận ròng
            </span>
            <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-white/15 text-white">
              {isProfitable ? (
                <TrendingUp className="w-4 h-4" />
              ) : (
                <TrendingDown className="w-4 h-4" />
              )}
            </div>
          </div>
          <div className="mt-3">
            <div className="text-xl sm:text-2xl font-extrabold tabular-nums tracking-tight text-white">
              {money(analysis.finalProfit)}
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] tabular-nums">
              <span className="inline-flex items-center px-2 py-0.5 rounded-md font-bold bg-white/15 text-white">
                Biên ròng: {analysis.finalMargin.toFixed(2).replace('.', ',')}%
              </span>
              <span className={isProfitable ? 'text-emerald-100/90' : 'text-rose-100/90'}>
                Gộp: {analysis.margin.toFixed(1).replace('.', ',')}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 1.5. Detailed Cost Structure Breakdown */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#0B5D45] dark:text-emerald-400 shrink-0" />
            <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
              Cơ cấu Giá vốn chi tiết
            </h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Tổng giá vốn:{' '}
            <strong className="text-slate-900 dark:text-slate-100">{money(analysis.costTotal)}</strong>
          </span>
        </div>

        {/* Visual Proportion Bar */}
        {analysis.costTotal > 0 && (
          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
            {analysis.totalMaterialCost > 0 && (
              <div
                className="bg-emerald-600 dark:bg-emerald-500 h-full transition-all"
                style={{ width: `${(analysis.totalMaterialCost / analysis.costTotal) * 100}%` }}
                title={`Vật tư: ${((analysis.totalMaterialCost / analysis.costTotal) * 100).toFixed(1)}%`}
              />
            )}
            {analysis.totalLaborCost > 0 && (
              <div
                className="bg-sky-600 dark:bg-sky-500 h-full transition-all"
                style={{ width: `${(analysis.totalLaborCost / analysis.costTotal) * 100}%` }}
                title={`Nhân công: ${((analysis.totalLaborCost / analysis.costTotal) * 100).toFixed(1)}%`}
              />
            )}
            {analysis.totalMachineCost > 0 && (
              <div
                className="bg-amber-500 dark:bg-amber-400 h-full transition-all"
                style={{ width: `${(analysis.totalMachineCost / analysis.costTotal) * 100}%` }}
                title={`Máy: ${((analysis.totalMachineCost / analysis.costTotal) * 100).toFixed(1)}%`}
              />
            )}
            {analysis.totalUnallocatedCost > 0 && (
              <div
                className="bg-slate-400 dark:bg-slate-600 h-full transition-all"
                style={{ width: `${(analysis.totalUnallocatedCost / analysis.costTotal) * 100}%` }}
                title={`Giá vốn gộp (chưa tách): ${((analysis.totalUnallocatedCost / analysis.costTotal) * 100).toFixed(1)}%`}
              />
            )}
          </div>
        )}

        <div
          className={`grid grid-cols-1 sm:grid-cols-2 ${
            analysis.totalUnallocatedCost > 0 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
          } gap-3`}
        >
          {/* Tổng Vật tư */}
          <div className="p-3 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/60">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-emerald-900 dark:text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-600 dark:bg-emerald-400 shrink-0" />
                <span>Tổng Vật tư</span>
              </span>
              <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {analysis.costTotal > 0
                  ? `${((analysis.totalMaterialCost / analysis.costTotal) * 100).toFixed(1).replace('.', ',')}%`
                  : '0,0%'}
              </span>
            </div>
            <div className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 tabular-nums mt-1.5">
              {money(analysis.totalMaterialCost)}
            </div>
          </div>

          {/* Tổng Nhân công */}
          <div className="p-3 rounded-xl bg-sky-50/50 dark:bg-sky-950/30 border border-sky-200/70 dark:border-sky-900/60">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-sky-900 dark:text-sky-300 uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-sky-600 dark:bg-sky-400 shrink-0" />
                <span>Tổng Nhân công</span>
              </span>
              <span className="text-[11px] font-bold text-sky-700 dark:text-sky-400 tabular-nums">
                {analysis.costTotal > 0
                  ? `${((analysis.totalLaborCost / analysis.costTotal) * 100).toFixed(1).replace('.', ',')}%`
                  : '0,0%'}
              </span>
            </div>
            <div className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 tabular-nums mt-1.5">
              {money(analysis.totalLaborCost)}
            </div>
          </div>

          {/* Tổng Máy */}
          <div className="p-3 rounded-xl bg-amber-50/50 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/60">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-amber-900 dark:text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500 dark:bg-amber-400 shrink-0" />
                <span>Tổng Máy</span>
              </span>
              <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                {analysis.costTotal > 0
                  ? `${((analysis.totalMachineCost / analysis.costTotal) * 100).toFixed(1).replace('.', ',')}%`
                  : '0,0%'}
              </span>
            </div>
            <div className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 tabular-nums mt-1.5">
              {money(analysis.totalMachineCost)}
            </div>
          </div>

          {/* Giá vốn gộp (chưa tách) */}
          {analysis.totalUnallocatedCost > 0 && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-slate-400 dark:bg-slate-500 shrink-0" />
                  <span>Giá vốn gộp (chưa tách)</span>
                </span>
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 tabular-nums">
                  {analysis.costTotal > 0
                    ? `${((analysis.totalUnallocatedCost / analysis.costTotal) * 100).toFixed(1).replace('.', ',')}%`
                    : '0,0%'}
                </span>
              </div>
              <div className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 tabular-nums mt-1.5">
                {money(analysis.totalUnallocatedCost)}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. Analysis Parameters Form & Detailed Sub-metrics */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Receipt className="w-4 h-4 text-[#0B5D45] dark:text-emerald-400" />
            <span>Thông số tính thuế &amp; Chi phí vận hành</span>
          </h3>

          <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 tabular-nums flex-wrap">
            <span>
              Lợi nhuận gộp:{' '}
              <strong className={analysis.estimatedProfit >= 0 ? 'text-[#0B5D45] dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                {money(analysis.estimatedProfit)}
              </strong>
            </span>
            <span>
              Chiết khấu: <strong className="text-slate-700 dark:text-slate-200">{money(analysis.discount)}</strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Cơ sở tính thuế
            </label>
            <div className="grid grid-cols-2 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700 min-h-[40px]">
              <button
                type="button"
                onClick={() => updateCurrentQuote({ tndnBase: 'profit' })}
                className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition ${
                  taxBase === 'profit'
                    ? 'bg-[#0B5D45] dark:bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Trên lợi nhuận
              </button>
              <button
                type="button"
                onClick={() => updateCurrentQuote({ tndnBase: 'revenue' })}
                className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition ${
                  taxBase === 'revenue'
                    ? 'bg-[#0B5D45] dark:bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Trên doanh thu
              </button>
            </div>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
              {taxBase === 'revenue'
                ? 'Tính tỷ lệ thuế trực tiếp trên doanh thu thuần chưa VAT'
                : 'Tính thuế TNDN trên phần lợi nhuận gộp dương'}
            </p>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              {taxBase === 'revenue' ? 'Tỷ lệ thuế trên doanh thu (%)' : 'Thuế TNDN trên lợi nhuận (%)'}
            </label>
            <div className="relative">
              <DecimalInput
                value={currentQuote.tndnRate ?? 20}
                onChange={(val) => updateCurrentQuote({ tndnRate: Math.max(0, val) })}
                placeholder={taxBase === 'revenue' ? '2' : '20'}
                className="w-full min-h-[40px] px-3 py-2 pr-7 text-xs sm:text-sm bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:border-[#0B5D45] dark:focus:border-emerald-500 focus:ring-2 focus:ring-emerald-700/10 dark:focus:ring-emerald-500/20 outline-none tabular-nums text-right font-semibold text-slate-900 dark:text-slate-100 transition"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-semibold">
                %
              </span>
            </div>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
              {taxBase === 'revenue'
                ? 'Phương pháp trực tiếp (VD: 1%, 1,5%, 2%, 5%)'
                : 'Mặc định 20% theo thuế suất TNDN phổ thông'}
            </p>
          </div>

          <div className="sm:col-span-2 lg:col-span-1">
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Chi phí khác (Vận chuyển, bốc xếp, tiếp khách...)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={formatMoneyInput(currentQuote.otherCosts ?? 0)}
              onInput={(e) => formatMoneyLive(e.currentTarget)}
              onChange={(e) =>
                updateCurrentQuote({ otherCosts: parseMoneyInput(e.target.value) })
              }
              placeholder="0"
              className="w-full min-h-[40px] px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:border-[#0B5D45] dark:focus:border-emerald-500 focus:ring-2 focus:ring-emerald-700/10 dark:focus:ring-emerald-500/20 outline-none tabular-nums text-right font-semibold text-slate-900 dark:text-slate-100 dark:placeholder-slate-400 transition"
            />
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
              Trừ trực tiếp trước khi tính lợi nhuận ròng cuối cùng
            </p>
          </div>
        </div>

        {analysis.missingItems.length > 0 && (
          <div className="p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/90 dark:border-amber-800/70 rounded-xl flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <strong>Thiếu giá vốn nguồn: </strong>
              Có <strong className="tabular-nums">{analysis.missingItems.length}</strong> hạng mục chưa tìm thấy trong danh mục giá ({analysis.missingItems.join(', ')}). Chi phí giá vốn các mục này đang tạm tính là 0 đ — hãy bổ sung tại tab <strong>Cập nhật giá</strong>.
            </div>
          </div>
        )}
      </div>

      {/* 3. Item-by-item Breakdown Table / Cards */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-3.5 sm:p-4 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <PieChart className="w-4 h-4 text-[#0B5D45] dark:text-emerald-400" />
            <h3 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100">
              Chi tiết lợi nhuận từng hạng mục
            </h3>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums hidden sm:inline">
              ({analysis.itemDetails.length} mục)
            </span>
          </div>

          {/* View Mode Toggle */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap ${
                viewMode === 'cards'
                  ? 'bg-[#0B5D45] dark:bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Thẻ</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap ${
                viewMode === 'table'
                  ? 'bg-[#0B5D45] dark:bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Table className="w-3.5 h-3.5" />
              <span>Bảng</span>
            </button>
          </div>
        </div>

        {analysis.itemDetails.length === 0 ? (
          <div className="p-10 text-center text-slate-400 dark:text-slate-500 text-xs sm:text-sm">
            Chưa có hạng mục nào để phân tích. Hãy thêm hạng mục trong tab <strong>Tạo báo giá</strong>.
          </div>
        ) : viewMode === 'cards' ? (
          /* Cards View for Mobile/Tablet */
          <div className="p-3 sm:p-4 space-y-3 bg-slate-50/60 dark:bg-slate-950/60">
            {analysis.itemDetails.map((item, idx) => {
              const hasCost = item.unitCost !== null;
              const profit = item.profit;

              return (
                <div
                  key={item.row.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5 shadow-xs space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="w-6 h-6 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/60 text-[#0B5D45] dark:text-emerald-400 tabular-nums font-bold text-xs flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="tabular-nums font-semibold text-[#0B5D45] dark:text-emerald-300 text-xs bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md border border-emerald-200/70 dark:border-emerald-800/60">
                        {item.catalogItem?.code || item.row.code || '—'}
                      </span>
                    </div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-medium shrink-0 tabular-nums">
                      SL: <strong className="text-slate-900 dark:text-slate-100">{formatDecimalInput(item.qty)}</strong>{' '}
                      {item.row.unit || 'cái'}
                    </span>
                  </div>

                  <h4 className="font-semibold text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                    {item.row.itemName || item.row.name || 'Hạng mục'}
                  </h4>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <div className="bg-slate-50 dark:bg-slate-800/70 p-2.5 rounded-lg">
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-semibold uppercase">Giá vốn</span>
                      <span className="tabular-nums font-semibold text-slate-800 dark:text-slate-200 mt-0.5 block">
                        {hasCost ? money(item.unitCost) : <span className="text-amber-700 dark:text-amber-400 font-medium">Chưa có</span>}
                      </span>
                      {item.hasBreakdown && (
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5 block leading-snug">
                          {[
                            item.costMaterial > 0 && `VT: ${moneyPlain(item.costMaterial)}`,
                            item.costLabor > 0 && `NC: ${moneyPlain(item.costLabor)}`,
                            item.costMachine > 0 && `M: ${moneyPlain(item.costMachine)}`,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      )}
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-800/70 p-2.5 rounded-lg">
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-semibold uppercase">Chi phí gốc</span>
                      <span className="tabular-nums font-semibold text-slate-900 dark:text-slate-100 mt-0.5 block">
                        {hasCost ? money(item.itemCostTotal) : '—'}
                      </span>
                    </div>

                    <div className="bg-emerald-50/50 dark:bg-emerald-950/30 p-2.5 rounded-lg border border-emerald-200/60 dark:border-emerald-900/60">
                      <span className="text-[10px] text-emerald-800 dark:text-emerald-400 block font-semibold uppercase">Doanh thu</span>
                      <span className="tabular-nums font-bold text-slate-900 dark:text-slate-100 mt-0.5 block">
                        {money(item.saleTotal)}
                      </span>
                    </div>

                    <div
                      className={`p-2.5 rounded-lg border ${
                        profit === null
                          ? 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                          : profit >= 0
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/70 text-[#0B5D45] dark:text-emerald-400'
                            : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      <span className="text-[10px] block font-semibold uppercase opacity-80">Lợi nhuận</span>
                      <span className="tabular-nums font-extrabold mt-0.5 block">
                        {profit === null ? '—' : money(profit)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Table View with Sticky Header */
          <div className="overflow-auto max-h-[65vh] scrollbar-thin">
            <table className="w-full text-left text-xs border-collapse min-w-[740px]">
              <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-slate-800/95 backdrop-blur-xs shadow-[0_1px_0_0_#e2e8f0] dark:shadow-[0_1px_0_0_#1e293b]">
                <tr className="text-slate-600 dark:text-slate-200 font-bold uppercase text-[10px] tracking-wider">
                  <th className="p-3 w-12 text-center">STT</th>
                  <th className="p-3 w-24">Mã</th>
                  <th className="p-3 min-w-[200px]">Tên hạng mục</th>
                  <th className="p-3 w-16 text-center">ĐVT</th>
                  <th className="p-3 w-16 text-right">SL</th>
                  <th className="p-3 w-28 text-right">Giá vốn</th>
                  <th className="p-3 w-28 text-right">Chi phí gốc</th>
                  <th className="p-3 w-28 text-right">Doanh thu</th>
                  <th className="p-3 w-28 text-right">Lợi nhuận</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {analysis.itemDetails.map((item, idx) => {
                  const hasCost = item.unitCost !== null;
                  const profit = item.profit;

                  return (
                    <tr key={item.row.id} className="bg-white dark:bg-slate-900 hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition">
                      <td className="p-3 text-center text-slate-400 dark:text-slate-500 tabular-nums">{idx + 1}</td>
                      <td className="p-3 tabular-nums font-semibold text-[#0B5D45] dark:text-emerald-400">
                        {item.catalogItem?.code || item.row.code || '—'}
                      </td>
                      <td className="p-3 font-semibold text-slate-800 dark:text-slate-100">
                        {item.row.itemName || item.row.name || 'Hạng mục'}
                      </td>
                      <td className="p-3 text-center text-slate-600 dark:text-slate-400 font-medium">
                        {item.row.unit || 'cái'}
                      </td>
                      <td className="p-3 text-right tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                        {formatDecimalInput(item.qty)}
                      </td>
                      <td className="p-3 text-right tabular-nums">
                        {hasCost ? (
                          <div>
                            <span className="text-slate-700 dark:text-slate-300 font-medium">{money(item.unitCost)}</span>
                            {item.hasBreakdown && (
                              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal mt-0.5 leading-snug whitespace-nowrap">
                                {[
                                  item.costMaterial > 0 && `VT: ${moneyPlain(item.costMaterial)}`,
                                  item.costLabor > 0 && `NC: ${moneyPlain(item.costLabor)}`,
                                  item.costMachine > 0 && `M: ${moneyPlain(item.costMachine)}`,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-amber-700 dark:text-amber-400 font-medium">Chưa có</span>
                        )}
                      </td>
                      <td className="p-3 text-right tabular-nums">
                        {hasCost ? (
                          <span className="text-slate-800 dark:text-slate-200 font-semibold">{money(item.itemCostTotal)}</span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-600">—</span>
                        )}
                      </td>
                      <td className="p-3 text-right tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {money(item.saleTotal)}
                      </td>
                      <td className="p-3 text-right tabular-nums font-bold">
                        {profit === null ? (
                          <span className="text-slate-400 dark:text-slate-600">—</span>
                        ) : (
                          <span className={profit >= 0 ? 'text-[#0B5D45] dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                            {money(profit)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
