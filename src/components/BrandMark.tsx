export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="64" height="64" rx="16" fill="#171513" />
      <rect x="11" y="13" width="12" height="38" rx="6" fill="#E05A47" />
      <rect x="26" y="13" width="12" height="38" rx="6" fill="#F2B84B" />
      <rect x="41" y="13" width="12" height="38" rx="6" fill="#2A8C82" />
    </svg>
  );
}
