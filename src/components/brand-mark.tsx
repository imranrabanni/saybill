// The SayBill mark and name. public/favicon.svg draws the same mark.
export function Brand() {
  return (
    <span className="flex items-center gap-2 font-display text-xl font-bold text-link">
      <svg viewBox="0 0 36 36" className="size-9 shrink-0" aria-hidden>
        <rect width="36" height="36" rx="10" className="fill-primary" />
        <path
          d="M10 16v4M14 13v10M18 9v18M22 13v10M26 16v4"
          className="stroke-primary-foreground"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      SayBill
    </span>
  );
}
