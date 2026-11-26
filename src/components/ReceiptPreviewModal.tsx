import { Download, X } from 'lucide-react';

interface ReceiptPreviewModalProps {
  imageSrc: string | null;
  title?: string;
  onClose: () => void;
}

export function ReceiptPreviewModal({
  imageSrc,
  title = 'Attached Receipt',
  onClose,
}: ReceiptPreviewModalProps) {
  if (!imageSrc) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      className="no-print fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <h3 className="truncate font-display text-sm font-bold text-slate-900 dark:text-white">
            {title}
          </h3>
          <div className="flex items-center gap-2">
            <a
              href={imageSrc}
              download={`receipt-${Date.now()}.jpg`}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-blue-700 px-3 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Save
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt preview"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex max-h-[75vh] items-center justify-center overflow-auto bg-slate-100 p-4 dark:bg-slate-950">
          <img
            src={imageSrc}
            alt={title}
            className="max-h-[68vh] w-auto rounded-xl border border-slate-200 object-contain shadow-md dark:border-slate-800"
          />
        </div>
      </div>
    </div>
  );
}
