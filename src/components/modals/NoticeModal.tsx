import React from 'react';
import { useApp } from '../../context/AppContext';
import { X, AlertTriangle } from 'lucide-react';

export const NoticeModal: React.FC = () => {
  const { notice, closeNotice } = useApp();

  if (!notice) return null;

  const buttons = notice.buttons || [
    { label: 'Đóng', value: true, variant: 'secondary' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-150 print:hidden"
      onClick={closeNotice}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            </div>
            <h3 className="font-bold text-sm sm:text-base text-slate-800 dark:text-slate-100">
              {notice.title || 'Thông báo'}
            </h3>
          </div>
          <button
            type="button"
            onClick={closeNotice}
            className="w-8 h-8 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 max-h-[70vh] overflow-y-auto">
          {notice.isHtml ? (
            <div
              className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed space-y-2"
              dangerouslySetInnerHTML={{ __html: notice.message }}
            />
          ) : (
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
              {notice.message}
            </p>
          )}
        </div>

        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-900/80 border-t border-slate-100 dark:border-slate-800 flex flex-wrap justify-end gap-2">
          {buttons.map((btn, index) => {
            const isDanger = btn.variant === 'danger';
            const isPrimary = btn.variant === 'primary';
            return (
              <button
                key={index}
                type="button"
                onClick={() => {
                  notice.resolve(btn.value);
                  closeNotice();
                }}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition active:scale-95 ${
                  isDanger
                    ? 'bg-rose-600 hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-500 text-white shadow-sm'
                    : isPrimary
                    ? 'bg-[#0B5D45] hover:bg-[#094a37] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
