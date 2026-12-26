import { Clock, TriangleAlert } from "lucide-react";

import { amountDue, invoiceStatus, type SavedDoc } from "@/lib/document";
import { formatAmount } from "@/lib/money";
import { cn } from "@/lib/utils";

/** Unpaid and Overdue totals: issued invoices only, less their credit notes. */
interface Props {
  invoices: SavedDoc[];
  today: string;
  className?: string;
}

export function OwedTiles({ invoices, today, className }: Props) {
  const tiles = [
    // Unpaid includes what is part paid or overdue.
    { label: "Unpaid", statuses: ["Unpaid", "Part paid", "Overdue"], overdue: false },
    { label: "Overdue", statuses: ["Overdue"], overdue: true },
  ];
  return (
    <dl className={cn("grid grid-cols-2 gap-2", className)} data-testid="owed">
      {tiles.map(({ label, statuses, overdue }) => {
        const owing = invoices.filter((doc) => statuses.includes(invoiceStatus(doc, today)));
        const Icon = overdue ? TriangleAlert : Clock;
        return (
          <div key={label} className="flex flex-col rounded-xl border bg-card p-3">
            <dt className="flex items-start justify-between gap-2 text-sm font-semibold text-muted-foreground">
              {label}
              <Icon
                className={`size-5 shrink-0 ${overdue ? "text-destructive" : "text-warning"}`}
                aria-hidden
              />
            </dt>
            <dd className="mt-auto pt-2">
              <span
                className={`block font-display text-lg font-bold wrap-anywhere ${overdue ? "text-destructive" : ""}`}
              >
                AED {formatAmount(owing.reduce((sum, doc) => sum + amountDue(doc), 0))}
              </span>
              <span className="block text-sm text-muted-foreground">
                {owing.length} {owing.length === 1 ? "invoice" : "invoices"}
              </span>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
