import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  FileText,
  BarChart3,
  Coins,
  FolderArchive,
  Save,
  Printer,
  FileDown,
  FileUp,
  Share2,
  Trash2,
  ChevronDown,
  Layers,
  DatabaseBackup,
  Moon,
  Sun,
} from 'lucide-react';
import { TabType } from '../types';

export const Header: React.FC = () => {
  const {
    theme,
    toggleTheme,
    activeTab,
    setActiveTab,
    saveQuote,
    printQuote,
    exportQuoteWord,
    exportCurrentQuoteSync,
    exportQuotesBackup,
    importQuotesJson,
    exportPricesJson,
    importPricesJson,
    clearAllPrices,
  } = useApp();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const quoteFileInputRef = useRef<HTMLInputElement>(null);
  const priceFileInputRef = useRef<HTMLInputElement>(null);

  // Close menu on click outside or Escape key
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleQuoteFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      importQuotesJson(file);
      e.target.value = '';
    }
  };

  const handlePriceFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      importPricesJson(file);
      e.target.value = '';
    }
  };

  const navItems: { id: TabType; label: string; shortLabel: string; icon: React.ReactNode }[] = [
    { id: 'quote', label: 'Tạo báo giá', shortLabel: 'Báo giá', icon: <FileText className="w-3.5 h-3.5" /> },
    { id: 'analysis', label: 'Phân tích lợi nhuận', shortLabel: 'Phân tích', icon: <BarChart3 className="w-3.5 h-3.5" /> },
    { id: 'price', label: 'Cập nhật giá', shortLabel: 'Đơn giá', icon: <Coins className="w-3.5 h-3.5" /> },
    { id: 'dossier', label: 'Hồ sơ kinh tế', shortLabel: 'Hồ sơ', icon: <FolderArchive className="w-3.5 h-3.5" /> },
  ];

  return (
    <header className="sticky top-0 z-30 backdrop-blur-md bg-white/90 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 print:hidden transition-colors">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-2 sm:gap-3">
          {/* 1. Brand Zone */}
          <button
            type="button"
            onClick={() => setActiveTab('quote')}
            className="flex items-center gap-2.5 shrink-0 text-left group"
          >
            <div className="w-9 h-9 rounded-xl bg-[#0B5D45] dark:bg-emerald-600 flex items-center justify-center text-white shadow-xs group-hover:bg-[#094a37] dark:group-hover:bg-emerald-500 transition-colors">
              <Layers className="w-4.5 h-4.5" />
            </div>
            <div className="leading-tight">
              <div className="font-extrabold text-base sm:text-lg tracking-tight text-slate-900 dark:text-slate-100">
                QuotePro
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden xl:block font-medium">
                Quản lý báo giá &amp; hồ sơ
              </p>
            </div>
          </button>

          {/* 2. Navigation Pill Tabs (Desktop & Tablet) */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden md:flex items-center gap-1 bg-slate-100/90 dark:bg-slate-800/80 p-1 rounded-full border border-slate-200/80 dark:border-slate-700/80"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-1.5 px-3 lg:px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-150 ${
                    active
                      ? 'bg-[#0B5D45] dark:bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/80 dark:hover:bg-slate-700/70'
                  }`}
                >
                  {item.icon}
                  <span className="hidden lg:inline">{item.label}</span>
                  <span className="lg:hidden">{item.shortLabel}</span>
                </button>
              );
            })}
          </nav>

          {/* 3. Actions Zone: Lưu, In/PDF, Xuất Word, Sao lưu, Theme Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2 relative shrink-0" ref={menuRef}>
            <button
              type="button"
              onClick={saveQuote}
              className="inline-flex items-center justify-center gap-1.5 bg-[#0B5D45] hover:bg-[#094a37] dark:bg-emerald-600 dark:hover:bg-emerald-500 active:scale-[0.98] text-white min-h-[40px] px-2.5 sm:px-3.5 py-2 rounded-xl text-xs font-semibold shadow-xs transition whitespace-nowrap"
              title="Lưu báo giá hiện tại vào trình duyệt"
            >
              <Save className="w-3.5 h-3.5" />
              <span className="hidden xs:inline sm:inline">Lưu</span>
            </button>

            <button
              type="button"
              onClick={printQuote}
              className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 dark:bg-slate-800/80 dark:hover:bg-slate-800 active:scale-[0.98] text-slate-700 dark:text-slate-200 min-h-[40px] px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold transition border border-slate-200 dark:border-slate-700 shadow-2xs whitespace-nowrap"
              title="Xem trước & In báo giá / Xuất PDF chuẩn A4"
            >
              <Printer className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
              <span className="hidden sm:inline">In / PDF</span>
            </button>

            <button
              type="button"
              onClick={exportQuoteWord}
              className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 dark:bg-slate-800/80 dark:hover:bg-slate-800 active:scale-[0.98] text-slate-700 dark:text-slate-200 min-h-[40px] px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold transition border border-slate-200 dark:border-slate-700 shadow-2xs whitespace-nowrap"
              title="Xuất báo giá sang file Word (.docx)"
            >
              <FileDown className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span className="hidden xl:inline">Xuất Word</span>
              <span className="hidden sm:inline xl:hidden">Word</span>
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-label="Mở menu sao lưu và tệp"
              className={`inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold transition border whitespace-nowrap ${
                menuOpen
                  ? 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white'
                  : 'bg-white hover:bg-slate-50 dark:bg-slate-800/80 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 shadow-2xs'
              }`}
              title="Sao lưu, khôi phục & Quản lý dữ liệu JSON"
            >
              <DatabaseBackup className="w-3.5 h-3.5 text-[#0B5D45] dark:text-emerald-400" />
              <span className="hidden sm:inline">Sao lưu</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${
                  menuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {/* Dark / Light Mode Toggle Button (Desktop & Mobile) */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
              title={theme === 'dark' ? 'Chế độ sáng' : 'Chế độ tối'}
              className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-xl bg-white hover:bg-slate-50 dark:bg-slate-800/80 dark:hover:bg-slate-800 active:scale-[0.96] text-slate-700 dark:text-amber-300 border border-slate-200 dark:border-slate-700 shadow-2xs transition"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>

            {/* Dropdown Menu */}
            {menuOpen && (
              <div className="absolute right-0 top-full mt-2 w-72 max-w-[calc(100vw-1.5rem)] bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 py-2 text-slate-800 dark:text-slate-100 z-50 animate-in fade-in zoom-in-95 duration-100">
                <div className="px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Sao lưu &amp; Đồng bộ dữ liệu
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    exportQuotesBackup();
                  }}
                  className="w-full text-left px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-800 hover:text-emerald-900 dark:hover:text-emerald-300 flex items-center gap-2.5 transition"
                  title="Xuất 1 file JSON duy nhất chứa Công ty, Danh mục giá và toàn bộ Báo giá"
                >
                  <FileDown className="w-4 h-4 text-[#0B5D45] dark:text-emerald-400 shrink-0" />
                  <span>Sao lưu toàn bộ dữ liệu (JSON)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    quoteFileInputRef.current?.click();
                  }}
                  className="w-full text-left px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-800 hover:text-emerald-900 dark:hover:text-emerald-300 flex items-center gap-2.5 transition"
                  title="Khôi phục từ file Sao lưu toàn bộ hoặc nhập file báo giá JSON"
                >
                  <FileUp className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0" />
                  <span>Khôi phục dữ liệu / Báo giá (JSON)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    exportCurrentQuoteSync();
                  }}
                  className="w-full text-left px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-800 hover:text-emerald-900 dark:hover:text-emerald-300 flex items-center gap-2.5 transition"
                >
                  <Share2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Xuất gói đồng bộ báo giá hiện tại</span>
                </button>

                <div className="my-1.5 border-t border-slate-100 dark:border-slate-800" />

                <div className="px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Danh mục đơn giá
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    exportPricesJson();
                  }}
                  className="w-full text-left px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-800 hover:text-emerald-900 dark:hover:text-emerald-300 flex items-center gap-2.5 transition"
                >
                  <FileDown className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>Xuất danh mục giá (JSON)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    priceFileInputRef.current?.click();
                  }}
                  className="w-full text-left px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-800 hover:text-emerald-900 dark:hover:text-emerald-300 flex items-center gap-2.5 transition"
                >
                  <FileUp className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>Nhập danh mục giá (JSON)</span>
                </button>

                <div className="my-1.5 border-t border-slate-100 dark:border-slate-800" />

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    clearAllPrices();
                  }}
                  className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2.5 transition"
                >
                  <Trash2 className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0" />
                  <span>Xóa toàn bộ đơn giá</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={quoteFileInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={handleQuoteFileChange}
      />
      <input
        ref={priceFileInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={handlePriceFileChange}
      />
    </header>
  );
};
