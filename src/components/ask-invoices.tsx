import { useMutation } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AI_LIMIT_MESSAGE } from "@/lib/ai-limit";
import { answerQuestion, MAX_CLIENT_NAMES, MAX_QUESTION_LENGTH } from "@/lib/ask";
import { readQuestion } from "@/lib/ask.functions";
import { formatDate, todayIso } from "@/lib/dates";
import { formatAmount } from "@/lib/money";
import { listDocuments } from "@/lib/storage";
import { jobTextDirection } from "@/lib/voice-script";

/** `client` is a saved client's name, used in one of the example questions. */
export function AskInvoices({ client }: { client: string | undefined }) {
  const read = useServerFn(readQuestion);
  const [question, setQuestion] = useState("");
  const ask = useMutation({
    mutationFn: async (text: string) => {
      const names = [...new Set(listDocuments().map((doc) => doc.clientName.slice(0, 200)))];
      const result = await read({
        data: { question: text, today: todayIso(), clients: names.slice(0, MAX_CLIENT_NAMES) },
      });
      if (!result.ok) {
        throw new Error("limit" in result ? AI_LIMIT_MESSAGE : "Question reading failed");
      }
      return result.query;
    },
  });

  const submit = (text: string) => {
    if (!text.trim() || ask.isPending) return;
    setQuestion(text);
    ask.mutate(text.trim());
  };

  // Worked out on every render, so marking an invoice paid updates the answer too.
  const answer = ask.data ? answerQuestion(ask.data, listDocuments(), todayIso()) : null;
  const examples = [
    "Who owes me the most?",
    "How much is overdue?",
    ...(client ? [`What did I bill ${client}?`] : []),
  ];

  return (
    <section aria-labelledby="ask-heading" className="space-y-3 rounded-xl border bg-card p-4">
      <h2 id="ask-heading" className="font-display text-xl font-bold text-foreground">
        Ask your invoices
      </h2>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          submit(question);
        }}
      >
        <Input
          aria-labelledby="ask-heading"
          value={question}
          maxLength={MAX_QUESTION_LENGTH}
          dir={jobTextDirection(question)}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Type your question"
          className="h-12 min-w-0 text-base md:text-base"
        />
        <Button
          type="submit"
          className="h-12 shrink-0 px-5 text-base"
          disabled={!question.trim() || ask.isPending}
        >
          Ask
        </Button>
      </form>
      <div className="flex flex-wrap gap-2">
        {examples.map((example) => (
          <Button
            key={example}
            variant="outline"
            className="h-auto min-h-11 whitespace-normal rounded-full py-2 text-left"
            disabled={ask.isPending}
            onClick={() => submit(example)}
          >
            {example}
          </Button>
        ))}
      </div>

      <div aria-live="polite" className="space-y-3">
        {ask.isPending && (
          <p className="flex items-center gap-2 text-sm">
            <LoaderCircle className="size-4 animate-spin" aria-hidden /> Reading your question…
          </p>
        )}
        {ask.isError && (
          <p className="rounded-lg border border-warning/40 bg-warning-soft p-3 text-sm">
            {ask.error.message === AI_LIMIT_MESSAGE
              ? AI_LIMIT_MESSAGE
              : "Sorry, we couldn't answer just now. Please try again in a moment."}
          </p>
        )}
        {answer && (
          <>
            <p className="font-semibold">{answer.text}</p>
            {answer.sources.length > 0 && (
              <ul className="divide-y rounded-lg border">
                {answer.sources.map((source) => (
                  <li key={source.id}>
                    <Link
                      to="/documents/$id"
                      params={{ id: source.id }}
                      className="flex min-h-14 items-center justify-between gap-3 px-3 py-2 hover:bg-muted"
                    >
                      <span className="min-w-0">
                        <span className="block font-mono font-semibold text-link underline underline-offset-4">
                          {source.number}
                        </span>
                        <span className="block text-sm text-muted-foreground">
                          {source.client} · {formatDate(source.date)}
                        </span>
                      </span>
                      <span className="shrink-0 font-display font-bold">
                        AED {formatAmount(source.amount)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </section>
  );
}
