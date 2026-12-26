import type { InvoiceStatus } from "@/lib/document";

const BADGES: Record<InvoiceStatus | "Cancelled" | "Open" | "Approved", string> = {
  Draft: "border border-dashed border-warning text-warning",
  Unpaid: "bg-warning-soft text-warning",
  "Part paid": "border border-success text-success",
  Paid: "bg-success-soft text-success",
  Overdue: "bg-danger-soft text-destructive",
  Credited: "bg-info-soft text-info",
  Cancelled: "bg-muted text-muted-foreground line-through",
  Open: "bg-info-soft text-info",
  Approved: "bg-success-soft text-success",
};

export function StatusBadge({ status }: { status: keyof typeof BADGES }) {
  return (
    <span className={`shrink-0 rounded-full px-3 py-0.5 text-sm font-semibold ${BADGES[status]}`}>
      {status}
    </span>
  );
}
