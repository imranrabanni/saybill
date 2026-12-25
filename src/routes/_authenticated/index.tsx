import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ChevronRight, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { DraftEditor } from "@/components/draft-editor";
import { JobInputButtons } from "@/components/job-input-buttons";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { formatDate, todayIso } from "@/lib/dates";
import {
  draftFromExtraction,
  emptyDraft,
  findIssues,
  isBusinessReady,
  taxIdIssues,
  type DocKind,
  type SavedDoc,
} from "@/lib/document";
import { extractJobDetails } from "@/lib/extract.functions";
import { addToDescription, MAX_DESCRIPTION_LENGTH, UNREADABLE } from "@/lib/media-input";
import { computeTotals, formatAmount } from "@/lib/money";
import { jobTextDirection } from "@/lib/voice-script";
import { smartCheck, type SmartWarning } from "@/lib/smart-check";
import {
  committed,
  listDocuments,
  loadBusiness,
  loadDraft,
  saveDocument,
  saveFailedMessage,
  storeDraft,
  type StoredDraft,
} from "@/lib/storage";

const TITLE = "SayBill — Quotes and invoices from plain words";
const DESCRIPTION =
  "Describe the job in English, Arabic, Urdu or Hindi and get a clean quote or invoice in AED.";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Home,
});

const EXAMPLE = "Painted two rooms for Sara at Blue Cafe, 500 dirhams each, due in 14 days.";

function Home() {
  const navigate = useNavigate();
  const extract = useServerFn(extractJobDetails);
  // Saved records and the draft are only readable after the page has loaded.
  const [state, setState] = useState<StoredDraft | null>(null);
  const [documents, setDocuments] = useState<SavedDoc[] | null>(null);
  const [needsDetails, setNeedsDetails] = useState(false);
  const [taxRegistered, setTaxRegistered] = useState(false);
  const [failed, setFailed] = useState(false);
  const [saveCheck, setSaveCheck] = useState<{ kind: DocKind; warnings: SmartWarning[] } | null>(null);
  const [scrollToPreview, setScrollToPreview] = useState(0);
  // Recording, or waiting for a recording or photo to become text.
  const [capturing, setCapturing] = useState(false);
  const saving = useRef(false);
  const latestText = useRef("");
  latestText.current = state?.text ?? "";

  useEffect(() => {
    setState(loadDraft());
    setDocuments(listDocuments());
    const business = loadBusiness();
    setNeedsDetails(!business.name.trim());
    setTaxRegistered(business.trn.trim() !== "");
  }, []);

  useEffect(() => {
    if (state) storeDraft(state);
  }, [state]);

  useEffect(() => {
    if (scrollToPreview) document.getElementById("preview")?.scrollIntoView();
  }, [scrollToPreview]);

  const read = useMutation({
    mutationFn: async (text: string) => {
      const today = todayIso();
      const result = await extract({ data: { text, today } });
      if (!result.ok) throw new Error("Extraction failed");
      return draftFromExtraction(result.extraction, today);
    },
    onMutate: () => setFailed(false),
    onSuccess: (draft) => {
      setState((current) => current && { ...current, draft });
      setScrollToPreview((n) => n + 1);
    },
    onError: () => {
      setFailed(true);
      // Keep anything already filled in; otherwise open a blank form.
      setState(
        (current) => current && { ...current, draft: current.draft ?? emptyDraft(todayIso()) },
      );
    },
  });

  const addText = (text: string) => {
    const joined = addToDescription(latestText.current, text);
    if (joined === null) return false;
    latestText.current = joined;
    setState((current) => current && { ...current, text: joined });
    return true;
  };

  const save = async (kind: DocKind, confirmed = false) => {
    if (!state?.draft || saving.current) return;
    if (findIssues(state.draft).length > 0) return;
    const business = loadBusiness();
    if (!isBusinessReady(business)) {
      toast.error("Add your business name, in English, in Settings first.");
      return;
    }
    const identifierIssue = taxIdIssues(business.trn, business.tin ?? "")[0];
    if (identifierIssue) {
      toast.error(`Settings: ${identifierIssue.message}`);
      return;
    }
    if (kind === "invoice" && business.trn.trim() && !state.draft.vatEnabled) {
      toast.error("Tax invoices include 5% VAT. Switch VAT on, or save as a Quote.");
      return;
    }
    if (!confirmed) {
      const warnings = smartCheck(kind, state.draft, listDocuments());
      if (warnings.length > 0) {
        setSaveCheck({ kind, warnings });
        return;
      }
    }
    saving.current = true;
    try {
      const saved = saveDocument(kind, state.draft, business);
      await committed();
      storeDraft({ text: "", draft: null });
      setState({ text: "", draft: null });
      toast.success(`Saved as ${saved.number}`);
      void navigate({ to: "/documents/$id", params: { id: saved.id } });
    } catch (error) {
      console.error(error);
      toast.error(saveFailedMessage());
    } finally {
      saving.current = false;
    }
  };

  return (
    <>
      <AlertDialog open={saveCheck !== null} onOpenChange={(open) => { if (!open) setSaveCheck(null); }}>
        <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>Smart check</AlertDialogTitle>
            <AlertDialogDescription>
              Please check these warnings before saving. Nothing has been saved yet.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="space-y-3">
            {saveCheck?.warnings.map((warning) => (
              <li key={warning.kind} className="rounded-lg border border-orange bg-orange/5 p-3 text-sm">
                {warning.message}
              </li>
            ))}
          </ul>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-12">Go back and check</AlertDialogCancel>
            <AlertDialogAction className="min-h-12" onClick={() => { if (saveCheck) void save(saveCheck.kind, true); }}>
              Save anyway
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <main className="mx-auto max-w-2xl space-y-8 px-4 py-6">
        {needsDetails && (
          <p className="rounded-lg border border-orange p-4 text-sm">
            Start here:{" "}
            <Link to="/settings" className="font-semibold text-brand-blue underline">
              add your business details in Settings
            </Link>
            . They appear on your quotes and invoices.
          </p>
        )}

        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (state?.text.trim() && !capturing) read.mutate(state.text);
          }}
        >
          <h1 className="font-display text-2xl font-bold text-navy dark:text-foreground">
            <label htmlFor="job">Describe the job</label>
          </h1>
          <Textarea
            id="job"
            rows={5}
            maxLength={MAX_DESCRIPTION_LENGTH}
            dir={jobTextDirection(state?.text ?? "")}
            disabled={!state}
            value={state?.text ?? ""}
            onChange={(event) =>
              setState((current) => current && { ...current, text: event.target.value })
            }
            placeholder={`e.g. ${EXAMPLE}`}
            className="text-base md:text-base"
          />
          <p className="text-sm text-muted-foreground">
            English, Arabic, Urdu, Hindi or a mix. Your document is written in English.
          </p>
          {state?.text.includes(UNREADABLE) && (
            <p className="text-sm font-medium">
              {UNREADABLE} marks something we couldn't read. Type it in, or we'll ask for it.
            </p>
          )}
          <JobInputButtons
            disabled={!state || read.isPending}
            onText={addText}
            onBusyChange={setCapturing}
          />
          <Button
            type="submit"
            className="h-14 w-full text-base"
            disabled={!state?.text.trim() || read.isPending || capturing}
          >
            {read.isPending ? (
              <>
                <LoaderCircle className="animate-spin" aria-hidden /> Reading your description…
              </>
            ) : (
              "Make preview"
            )}
          </Button>
        </form>

        {failed && (
          <p role="alert" className="rounded-lg border border-orange bg-orange/5 p-4 text-sm">
            Sorry, we couldn't read that automatically just now. Your text is still here: fill in
            the form below by hand, or try again.
          </p>
        )}

        {state?.draft && (
          // Hidden while re-reading so edits can't be overwritten by the new result.
          <div inert={read.isPending} className={read.isPending ? "opacity-50" : ""}>
            <DraftEditor
              draft={state.draft}
              taxRegistered={taxRegistered}
              onChange={(draft) => setState({ ...state, draft })}
              onSave={(kind) => void save(kind)}
              onDiscard={() => {
                setFailed(false);
                setState({ ...state, draft: null });
              }}
            />
          </div>
        )}

        {documents?.length === 0 && (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            Nothing saved yet. Describe a job above, tap Make preview, then save it as a quote or
            invoice.
          </p>
        )}

        {documents && documents.length > 0 && (
          <section aria-labelledby="saved-heading" className="space-y-3">
            <h2
              id="saved-heading"
              className="font-display text-xl font-bold text-navy dark:text-foreground"
            >
              Saved
            </h2>
            <ul className="divide-y rounded-lg border">
              {documents.map((doc) => (
                <li key={doc.id}>
                  <Link
                    to="/documents/$id"
                    params={{ id: doc.id }}
                    className="flex min-h-16 items-center gap-3 px-4 py-2 hover:bg-muted"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{doc.clientName}</span>
                      <span className="block text-sm text-muted-foreground">
                        {doc.number} · {formatDate(doc.issueDate)}
                      </span>
                    </span>
                    <span className="shrink-0 font-bold tabular-nums text-navy dark:text-foreground">
                      AED{" "}
                      {formatAmount(computeTotals(doc.items, doc.vatEnabled, doc.advance).total)}
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-brand-blue" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}
