import type { ReactNode } from "react";

import { StatusBadge } from "@/components/status-badge";
import { formatAmount } from "@/lib/money";

interface Props {
  client: string;
  number: string;
  /** Date or other short detail beside the number. */
  detail: string;
  total: number;
  status: Parameters<typeof StatusBadge>[0]["status"];
  children?: ReactNode;
}

/** One row of a document list: who and which on the left, how much and its state on the right. */
export function DocSummary({ client, number, detail, total, status, children }: Props) {
  return (
    <span className="flex items-start justify-between gap-3">
      <span className="min-w-0">
        <span className="block truncate text-base font-semibold">{client}</span>
        <span className="mt-1 block text-sm text-muted-foreground">
          <span className="font-mono">{number}</span>
          {detail && ` · ${detail}`}
        </span>
        {children}
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <span className="font-display text-base font-bold">AED {formatAmount(total)}</span>
        <StatusBadge status={status} />
      </span>
    </span>
  );
}
