import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ChevronRight, FileText, LoaderCircle } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";

import { useRecordsVersion } from "@/components/account";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DocSummary } from "@/components/doc-summary";
import { DraftEditor } from "@/components/draft-editor";
import { JobInputButtons } from "@/components/job-input-buttons";
import { OwedTiles } from "@/components/owed-tiles";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { SmartCheckDialog } from "@/components/smart-check-dialog";
import { AI_LIMIT_MESSAGE } from "@/lib/ai-limit";
import { formatDate, todayIso } from "@/lib/dates";
import {
  businessProblem,
  draftFromExtraction,
  emptyDraft,
  findIssues,
  invoiceStatus,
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

const RECENT = 5;

const EXAMPLE = "Painted two rooms for Sara at Blue Cafe, 500 dirhams each, due in 14 days.";

function Home() {
  const navigate = useNavigate();
  const extract = useServerFn(extractJobDetails);
  // Saved records and the draft are only readable after the page has loaded.
  const [state, setState] = useState<StoredDraft | null>(null);
  const [documents, setDocuments] = useState<SavedDoc[] | null>(null);
  const [needsDetails, setNeedsDetails] = useState(false);
  const [taxRegistered, setTaxRegistered] = useState(false);
  // The message to show when the description could not be read.
  const [failed, setFailed] = useState("");
  const [saveCheck, setSaveCheck] = useState<{ kind: DocKind; warnings: SmartWarning[] } | null>(null);
  const [scrollToPreview, setScrollToPreview] = useState(0);
  // The box stays closed until "Type" is tapped or there are words to check.
  const [typing, setTyping] = useState(false);
  // Recording, or waiting for a recording or photo to become text.
  const [capturing, setCapturing] = useState(false);
  const saving = useRef(false);
  const latestText = useRef("");
  latestText.current = state?.text ?? "";

  const [discarding, setDiscarding] = useState(false);
  const version = useRecordsVersion();

  useLayoutEffect(() => setState(loadDraft()), []);
  useLayoutEffect(() => {
    setDocuments(listDocuments());
    const business = loadBusiness();
    setNeedsDetails(!business.name.trim());
    setTaxRegistered(business.trn.trim() !== "");
  }, [version]);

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
      if (!result.ok) {
        throw new Error("limit" in result ? AI_LIMIT_MESSAGE : "Extraction failed");
      }
      return draftFromExtraction(result.extraction, today);
    },
    onMutate: () => setFailed(""),
    onSuccess: (draft) => {
      setState((current) => current && { ...current, draft });
      setScrollToPreview((n) => n + 1);
    },
    onError: (error) => {
      setFailed(
        error.message === AI_LIMIT_MESSAGE
          ? `${AI_LIMIT_MESSAGE} Fill in the form below.`
          : "Sorry, we couldn't read that automatically just now. Your text is still here: fill in the form below by hand, or try again.",
      );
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
    setTyping(true);
    setState((current) => current && { ...current, text: joined });
    return true;
  };

  const save = async (kind: DocKind, confirmed = false) => {
    if (!state?.draft || saving.current) return;
    if (findIssues(state.draft).length > 0) return;
    const business = loadBusiness();
    const problem = businessProblem(business, kind, state.draft.vatEnabled);
    if (problem) {
      toast.error(problem);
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
      toast.success(`Saved as ${saved.number}${kind === "invoice" ? " (draft)" : ""}`);
      void navigate({ to: "/documents/$id", params: { id: saved.id } });
    } catch (error) {
      console.error(error);
      toast.error(saveFailedMessage());
    } finally {
      saving.current = false;
    }
  };

  const openTyping = () => {
    // Shown before focusing, so phones open the keyboard from the same tap.
    flushSync(() => setTyping(true));
    document.getElementById("job")?.focus();
  };

  const invoices = documents?.filter((doc) => doc.kind === "invoice") ?? [];
  const openQuotes =
    documents?.filter(
      (doc) =>
        doc.kind === "quote" &&
        !doc.cancelled &&
        !documents.some((other) => other.quoteId === doc.id),
    ) ?? [];
  const openQuotesTotal = openQuotes.reduce(
    (sum, doc) => sum + computeTotals(doc.items, doc.vatEnabled, doc.advance).total,
    0,
  );
  const today = todayIso();

  return (
    <>
      <SmartCheckDialog
        warnings={saveCheck?.warnings ?? null}
        onClose={() => setSaveCheck(null)}
        onSaveAnyway={() => {
          if (saveCheck) void save(saveCheck.kind, true);
        }}
      />
      <ConfirmDialog
        open={discarding}
        title="Discard this draft?"
        description="The details in this preview will be cleared. The words in the job box stay."
        confirmLabel="Discard"
        onClose={() => setDiscarding(false)}
        onConfirm={() => {
          setFailed("");
          setState((current) => current && { ...current, draft: null });
        }}
      />
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-4">
        {needsDetails && (
          <p className="rounded-xl border border-warning/40 bg-warning-soft p-4 text-sm">
            Start here:{" "}
            <Link to="/settings" className="font-semibold text-link underline">
              add your business details in Settings
            </Link>
            . They appear on your quotes and invoices.
          </p>
        )}

        <form
          className="space-y-3 rounded-xl border border-primary bg-card p-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (state?.text.trim() && !capturing) read.mutate(state.text);
          }}
        >
          <div className="space-y-1">
            <h1 id="job-heading" className="font-display text-2xl font-bold">
              Describe the job
            </h1>
            <p className="text-sm text-muted-foreground">
              English, Arabic, Urdu, Hindi or a mix. Your document is written in English.
            </p>
          </div>
          <JobInputButtons
            disabled={!state || read.isPending}
            onText={addText}
            onBusyChange={setCapturing}
            onType={openTyping}
          />
          {(typing || Boolean(state?.text)) && (
            <>
              <Textarea
                id="job"
                aria-labelledby="job-heading"
                rows={5}
                maxLength={MAX_DESCRIPTION_LENGTH}
                dir={jobTextDirection(state?.text ?? "")}
                disabled={!state}
                value={state?.text ?? ""}
                onChange={(event) => {
                  // Stays open even when everything is deleted.
                  setTyping(true);
                  setState((current) => current && { ...current, text: event.target.value });
                }}
                placeholder={`e.g. ${EXAMPLE}`}
                className="text-base md:text-base"
              />
              {state?.text.includes(UNREADABLE) && (
                <p className="text-sm font-medium">
                  {UNREADABLE} marks something we couldn't read. Type it in, or we'll ask for it.
                </p>
              )}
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
            </>
          )}
        </form>

        {failed && (
          <p role="alert" className="rounded-lg border border-warning/40 bg-warning-soft p-4 text-sm">
            {failed}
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
              onDiscard={() => setDiscarding(true)}
            />
          </div>
        )}

        {documents?.length === 0 && (
          <p className="rounded-xl border border-dashed bg-card p-4 text-sm text-muted-foreground">
            Nothing saved yet. Describe a job above, tap Make preview, then save it as a quote or
            invoice.
          </p>
        )}

        {documents && documents.length > 0 && (
          <>
            <div className="space-y-2">
              <OwedTiles invoices={invoices} today={today} />
              <Link
                to="/quotes"
                className="flex items-center gap-3 rounded-xl border bg-card p-4 hover:bg-muted"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-info-soft text-link">
                  <FileText className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-muted-foreground">
                    Open quotes
                  </span>
                  <span className="block text-sm font-semibold">
                    {openQuotes.length} open {openQuotes.length === 1 ? "quote" : "quotes"}
                  </span>
                </span>
                <span className="shrink-0 font-display text-lg font-bold">
                  AED {formatAmount(openQuotesTotal)}
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </div>

            {invoices.length > 0 && (
              <section aria-labelledby="recent-heading" className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <h2 id="recent-heading" className="font-display text-lg font-bold">
                    Recent invoices
                  </h2>
                  <Link
                    to="/invoices"
                    className="flex min-h-11 items-center gap-1 text-sm font-semibold text-link"
                  >
                    View all <ChevronRight className="size-4" aria-hidden />
                  </Link>
                </div>
                <ul className="divide-y overflow-hidden rounded-lg border bg-card">
                  {invoices.slice(0, RECENT).map((doc) => (
                    <li key={doc.id}>
                      <Link
                        to="/documents/$id"
                        params={{ id: doc.id }}
                        className="block p-4 hover:bg-muted"
                      >
                        <DocSummary
                          client={doc.clientName}
                          number={doc.number}
                          detail={formatDate(doc.issueDate)}
                          total={computeTotals(doc.items, doc.vatEnabled, doc.advance).total}
                          status={invoiceStatus(doc, today)}
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </main>
    </>
  );
}
