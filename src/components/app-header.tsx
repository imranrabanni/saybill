import { Link } from "@tanstack/react-router";
import { ReceiptText, Settings } from "lucide-react";

export function AppHeader() {
  return (
    <header className="print-hidden border-b-4 border-orange bg-navy text-primary-foreground">
      <div className="mx-auto flex h-16 max-w-2xl items-center justify-between px-4">
        <Link to="/" className="flex h-12 items-center font-display text-2xl font-bold">
          SayBill<span className="text-orange">.</span>
        </Link>
        <nav className="flex items-center sm:gap-2">
          <Link
            to="/invoices"
            className="flex h-12 items-center gap-2 rounded-md px-2 text-sm font-semibold hover:bg-primary-foreground/10"
          >
            <ReceiptText className="hidden size-5 sm:block" aria-hidden />
            Invoices
          </Link>
          <Link
            to="/settings"
            className="flex h-12 items-center gap-2 rounded-md px-2 text-sm font-semibold hover:bg-primary-foreground/10"
          >
            <Settings className="hidden size-5 sm:block" aria-hidden />
            Business settings
          </Link>
        </nav>
      </div>
    </header>
  );
}
