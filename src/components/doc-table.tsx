// The computer view of a document list: one row for each document, in columns.
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { StatusBadge } from "@/components/status-badge";
import { formatAmount } from "@/lib/money";

/** Actions get their own column on wide screens, and sit under the row on narrower ones. */
const COLUMNS =
  "grid grid-cols-[minmax(0,1fr)_5rem_6.5rem_8rem_6rem] gap-x-3 wide:grid-cols-[minmax(0,1fr)_5rem_6.5rem_8rem_6rem_19rem]";
const ROW = "col-span-full grid grid-cols-subgrid items-center px-4";

export function DocTable({
  label,
  dateHeading,
  children,
}: {
  label: string;
  dateHeading: string;
  children: ReactNode;
}) {
  return (
    <div
      role="table"
      aria-label={label}
      className={`${COLUMNS} divide-y overflow-hidden rounded-lg border bg-card`}
    >
      <div role="row" className={`${ROW} py-3 text-sm font-semibold text-muted-foreground`}>
        <span role="columnheader">Client</span>
        <span role="columnheader">Number</span>
        <span role="columnheader">{dateHeading}</span>
        <span role="columnheader" className="text-right">
          Amount
        </span>
        <span role="columnheader">Status</span>
        <span role="columnheader" className="hidden wide:block">
          Actions
        </span>
      </div>
      {children}
    </div>
  );
}

interface RowProps {
  id: string;
  client: string;
  number: string;
  date: string;
  total: number;
  status: Parameters<typeof StatusBadge>[0]["status"];
  /** A second line, such as what has been received. */
  note?: string;
  actions?: ReactNode;
}

export function DocRow({ id, client, number, date, total, status, note, actions }: RowProps) {
  return (
    // The client's link covers the row, so clicking anywhere but an action opens the document.
    <div role="row" className={`${ROW} relative gap-y-2 py-3 hover:bg-muted`}>
      <span role="cell" className="min-w-0">
        <Link
          to="/documents/$id"
          params={{ id }}
          className="block font-semibold wrap-anywhere after:absolute after:inset-0"
        >
          {client}
        </Link>
      </span>
      <span role="cell" className="font-mono text-sm text-muted-foreground">
        {number}
      </span>
      <span role="cell" className="text-sm">
        {date}
      </span>
      <span role="cell" className="text-right font-display font-bold wrap-anywhere">
        AED {formatAmount(total)}
      </span>
      <span role="cell" className="justify-self-start">
        <StatusBadge status={status} />
      </span>
      <div
        role="cell"
        className={`relative z-10 col-span-full flex flex-wrap gap-2 empty:hidden wide:col-span-1 wide:col-start-6 wide:row-start-1 wide:[&_a]:min-h-10 wide:[&_button]:px-3 [&>form]:max-w-xl ${
          note ? "wide:row-span-2" : ""
        }`}
      >
        {actions}
      </div>
      {note && (
        <p
          role="cell"
          className="col-span-full text-sm font-medium wide:col-span-5 wide:row-start-2"
        >
          {note}
        </p>
      )}
    </div>
  );
}
