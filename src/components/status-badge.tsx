import type { InvoiceStatus } from "@/lib/document";

const BADGES: Record<InvoiceStatus | "Cancelled" | "Open" | "Approved", string> = {
  Draft: "border border-dashed border-orange text-foreground",
  Unpaid: "border text-foreground",
  Paid: "bg-muted text-muted-foreground",
  Overdue: "bg-orange text-navy",
  Credited: "bg-brand-blue/15 text-foreground",
  Cancelled: "bg-muted text-muted-foreground line-through",
  Open: "border text-foreground",
  Approved: "bg-muted text-muted-foreground",
};

export function StatusBadge({ status }: { status: keyof typeof BADGES }) {
  return (
    <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-semibold ${BADGES[status]}`}>
      {status}
    </span>
  );
}
