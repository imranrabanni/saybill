import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { SmartWarning } from "@/lib/smart-check";

interface Props {
  /** null when there is nothing to warn about. */
  warnings: SmartWarning[] | null;
  onClose: () => void;
  onSaveAnyway: () => void;
}

export function SmartCheckDialog({ warnings, onClose, onSaveAnyway }: Props) {
  return (
    <AlertDialog open={warnings !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>Smart check</AlertDialogTitle>
          <AlertDialogDescription>
            Please check these warnings before saving. Nothing has been saved yet.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <ul className="space-y-3">
          {warnings?.map((warning) => (
            <li key={warning.kind} className="rounded-lg border border-warning/40 bg-warning-soft p-3 text-sm">
              {warning.message}
            </li>
          ))}
        </ul>
        <AlertDialogFooter>
          <AlertDialogCancel className="min-h-12">Go back and check</AlertDialogCancel>
          <AlertDialogAction className="min-h-12" onClick={onSaveAnyway}>
            Save anyway
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
