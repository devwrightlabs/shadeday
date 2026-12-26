import { AlertCircle, CheckCircle2, RefreshCw, Sparkles } from 'lucide-react';

export function LoadingSkeletonCard({ lines = 3 }: { lines?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="rounded-2xl border border-[#E7E2DA] bg-white p-4 space-y-3 animate-pulse"
    >
      <div className="h-4 w-1/3 rounded-full bg-[#EAE4DC]" />
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className="h-3 rounded-full bg-[#F1ECE4]"
          style={{ width: idx === lines - 1 ? '65%' : '100%' }}
        />
      ))}
    </div>
  );
}

export function EmptyStateCard({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[#D8D0C5] bg-[#FDFBF8] p-5 text-center space-y-2.5">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#F3EDE4] text-[#6B655E]">
        <Sparkles className="h-5 w-5" />
      </div>
      <h3 className="text-sm font-semibold text-[#171513]">{title}</h3>
      <p className="text-xs leading-relaxed text-[#6B655E]">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-1 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#171513] px-4 text-xs font-semibold text-[#FAF8F5] active:scale-[0.98]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorStateCard({
  title = 'Something went off-tone',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-[#F1C4BC] bg-[#FFF5F3] p-4 space-y-2.5"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="h-5 w-5 shrink-0 text-[#C94432] mt-0.5" />
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-[#7A2016]">{title}</h3>
          <p className="text-xs text-[#913025] leading-relaxed mt-0.5">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#C94432] px-4 text-xs font-semibold text-white active:scale-[0.98]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}

export function SuccessBanner({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="flex items-center gap-2 rounded-xl border border-[#BFE2DB] bg-[#EFFAF7] px-3.5 py-2.5 text-xs font-medium text-[#165C52]"
    >
      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2A8C82]" />
      <span>{message}</span>
    </div>
  );
}
