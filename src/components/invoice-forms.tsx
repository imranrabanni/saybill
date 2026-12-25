// Amending a draft invoice, and starting an additional invoice from an issued one.
import { useState } from "react";
import { toast } from "sonner";

import { DraftEditor } from "@/components/draft-editor";
import { Field } from "@/components/field";
import { SmartCheckDialog } from "@/components/smart-check-dialog";
import { todayIso } from "@/lib/dates";
import { businessProblem, emptyDraft, type Draft, type SavedDoc } from "@/lib/document";
import { smartCheck, type SmartWarning } from "@/lib/smart-check";
import {
  amendInvoice,
  committed,
  listDocuments,
  loadBusiness,
  saveDocument,
  saveFailedMessage,
} from "@/lib/storage";

/** Just the editable parts of a saved invoice. */
const draftOf = (doc: SavedDoc): Draft => ({
  clientName: doc.clientName,
  clientAddress: doc.clientAddress,
  clientContact: doc.clientContact,
  clientEmail: doc.clientEmail,
  ...(doc.clientTrn !== undefined ? { clientTrn: doc.clientTrn } : {}),
  ...(doc.clientTin !== undefined ? { clientTin: doc.clientTin } : {}),
  reference: doc.reference,
  scope: doc.scope,
  issueDate: doc.issueDate,
  dueDate: doc.dueDate,
  items: doc.items.map((item) => ({ ...item })),
  vatEnabled: doc.vatEnabled,
  advance: doc.advance,
  notes: [],
});

interface AmendProps {
  invoice: SavedDoc;
  onDone: () => void;
  onCancel: () => void;
}

export function AmendInvoice({ invoice, onDone, onCancel }: AmendProps) {
  const [draft, setDraft] = useState(() => draftOf(invoice));
  const [supplyDate, setSupplyDate] = useState(invoice.supplyDate ?? "");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (busy) return;
    setError("");
    try {
      amendInvoice(invoice.id, draft, { reason, supplyDate, today: todayIso() });
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : saveFailedMessage());
      return;
    }
    setBusy(true);
    try {
      await committed();
      toast.success("Changes saved");
      onDone();
    } catch (problem) {
      console.error(problem);
      toast.error(saveFailedMessage());
    } finally {
      setBusy(false);
    }
  };

  return (
    <DraftEditor
      draft={draft}
      taxRegistered={invoice.business.trn.trim() !== ""}
      onChange={setDraft}
      onSave={() => void save()}
      onDiscard={onCancel}
      invoiceOnly={{ heading: `Amend ${invoice.number}`, saveLabel: "Save changes" }}
    >
      {(invoice.quoteId || invoice.supplyDate) && (
        <Field
          id="supplyDate"
          label="Date of supply (optional)"
          type="date"
          value={supplyDate}
          onChange={setSupplyDate}
        />
      )}
      <Field
        id="reason"
        label="Reason for the change (required)"
        multiline
        value={reason}
        onChange={setReason}
      />
      {error && (
        <p role="alert" className="rounded-lg border border-warning/40 bg-warning-soft p-3 text-sm">
          {error}
        </p>
      )}
    </DraftEditor>
  );
}

interface AdditionalProps {
  original: SavedDoc;
  onSaved: (invoice: SavedDoc) => void;
  onCancel: () => void;
}

export function AdditionalInvoice({ original, onSaved, onCancel }: AdditionalProps) {
  const [draft, setDraft] = useState<Draft>(() => ({
    ...emptyDraft(todayIso()),
    clientName: original.clientName,
    clientAddress: original.clientAddress,
    clientContact: original.clientContact,
    clientEmail: original.clientEmail,
    ...(original.clientTrn !== undefined ? { clientTrn: original.clientTrn } : {}),
    ...(original.clientTin !== undefined ? { clientTin: original.clientTin } : {}),
    vatEnabled: original.vatEnabled,
  }));
  const [warnings, setWarnings] = useState<SmartWarning[] | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async (confirmed: boolean) => {
    if (busy) return;
    const business = loadBusiness();
    const problem = businessProblem(business, "invoice", draft.vatEnabled);
    if (problem) {
      toast.error(problem);
      return;
    }
    if (!confirmed) {
      const found = smartCheck("invoice", draft, listDocuments());
      if (found.length > 0) {
        setWarnings(found);
        return;
      }
    }
    setBusy(true);
    try {
      const saved = saveDocument("invoice", draft, business, { additionalTo: original.id });
      await committed();
      toast.success(`Saved as ${saved.number} (draft)`);
      onSaved(saved);
    } catch (error) {
      console.error(error);
      toast.error(saveFailedMessage());
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <SmartCheckDialog
        warnings={warnings}
        onClose={() => setWarnings(null)}
        onSaveAnyway={() => void save(true)}
      />
      <DraftEditor
        draft={draft}
        taxRegistered={loadBusiness().trn.trim() !== ""}
        onChange={setDraft}
        onSave={() => void save(false)}
        onDiscard={onCancel}
        invoiceOnly={{
          heading: `Additional invoice for ${original.number}`,
          saveLabel: "Save draft invoice",
        }}
      />
    </>
  );
}
