import { createFileRoute } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";

const TITLE = "Help — SayBill";
const DESCRIPTION = "Quick answers and support for SayBill quotes and invoices.";
const SUPPORT_EMAIL = "saybillsupport@gmail.com";
const WHATSAPP_URL = "https://wa.me/971528777123?text=SayBill%20support";

export const Route = createFileRoute("/help")({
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
  component: HelpPage,
});

const ANSWERS = [
  {
    question: "How do I reset my password?",
    answer:
      'On the login screen, tap "Forgot password?", enter your email and tap "Email me a reset link". If there is an account for that email, open the link in the email to set a new password.',
  },
  {
    question: "What if Speak is not working?",
    answer:
      "Allow microphone access when your browser asks. If it is blocked, allow it in your browser settings and try again. If Speak still does not work, you can type the job in the box instead.",
  },
  {
    question: "What is the daily AI limit?",
    answer:
      "Each account can make 30 AI requests per day, including descriptions, voice, photos, reminders and Ask your invoices. AI help returns after midnight UAE time; you can still type and save documents by hand.",
  },
  {
    question: "How do credit notes work?",
    answer:
      "Open an issued invoice and tap Credit note. Choose Full or Partial, add a reason, and for a partial note choose lines by quantity or amount. Credit notes reduce what is owed, take VAT back only on lines that charged it, can never take the invoice below zero, and cannot be changed or deleted once created.",
  },
  {
    question: "Can I change an issued invoice?",
    answer: "No. Use a credit note or an additional invoice.",
  },
  {
    question: "Can I delete a quote?",
    answer: "Only before it is approved.",
  },
  {
    question: "How does a quote become an invoice?",
    answer:
      "Approve it and it becomes a draft invoice, keeping each line's VAT choice. If any line is VAT 5% or Zero-rated 0%, approving needs a valid 15-digit business TRN and it becomes a Tax Invoice. If every line is exempt or out of scope, no TRN is needed and it is titled Invoice.",
  },
  {
    question: "Can prices include VAT?",
    answer:
      "Yes. On a VAT 5% line, choose VAT inclusive or VAT exclusive for the price you typed.",
  },
  {
    question: "Which VAT choices does a line have?",
    answer:
      "VAT 5% (the usual choice), Zero-rated 0%, No VAT (exempt) or Out of scope. VAT is added only to 5% lines. You can apply one choice to all lines, or say it when you describe the job. VAT 5% and Zero-rated 0% need a TRN.",
  },
  {
    question: "How do I turn VAT on?",
    answer:
      "Add your 15-digit TRN in Settings. Without a TRN, lines can only be No VAT (exempt) or Out of scope, No VAT (exempt) is chosen for you, no VAT is added, and the title is Invoice. A draft or quote that already has VAT 5% or Zero-rated 0% lines asks you to add your TRN or change them; its amounts are never changed for you.",
  },
  {
    question: "When is an invoice titled Tax Invoice?",
    answer:
      "When your business has a TRN and at least one line is VAT 5% or Zero-rated 0%. If every line is exempt or out of scope, or you have no TRN, it is titled Invoice.",
  },
  {
    question: "How do I record a payment?",
    answer:
      'Open an issued invoice and tap Record payment. Enter the date, amount and method, with a note if you like. You can correct or delete it later. A payment cannot be more than the balance due. "Mark as paid" records the whole remaining balance.',
  },
  {
    question: "What does Part paid mean?",
    answer:
      "Something has been paid and a balance is left. Totals and reminders use that balance, and the invoice shows Overdue once its due date has passed.",
  },
  {
    question: "How do I make a statement for a client?",
    answer:
      "Open Clients and tap a client. Choose dates if you like. It lists issued invoices, credit notes and payments with a running balance, and you can download it as a PDF.",
  },
  {
    question: "Where do my bank details appear?",
    answer: "On invoices only, not on quotes.",
  },
  {
    question: "Which languages can I use?",
    answer:
      "English, Arabic, Urdu, Hindi and other languages, including a mix. The preview, document and PDF always come out in English.",
  },
  {
    question: "How do I send an invoice?",
    answer:
      "Choose Send by email or Copy link, or download the PDF. For a draft, Send by email or Copy link asks you to confirm issuing it first; downloading the PDF does not.",
  },
  {
    question: "Who can see my records?",
    answer:
      "Only your account can see your saved records. Anyone with a link you share can view that document until you switch the link off. A shared invoice also shows the payments received and balance due.",
  },
  {
    question: "Is SayBill an approved e-invoicing system?",
    answer: "No.",
  },
] as const;

function HelpPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-6 desk:grid desk:max-w-6xl desk:grid-cols-[20rem_minmax(0,1fr)] desk:items-start desk:gap-6 desk:space-y-0 desk:px-8 desk:py-8">
      <header className="space-y-1 desk:col-span-2">
        <h1 className="font-display text-2xl font-bold text-foreground">Help</h1>
        <p className="text-sm text-muted-foreground">Quick answers and support for SayBill.</p>
      </header>

      <section aria-labelledby="contact-support" className="space-y-4 rounded-xl border bg-card p-4">
        <h2 id="contact-support" className="font-display text-xl font-bold text-foreground">
          Contact support
        </h2>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button asChild className="h-14 w-full text-base sm:w-auto sm:px-6">
            <a href={`mailto:${SUPPORT_EMAIL}?subject=SayBill%20support`}>Email us</a>
          </Button>
          <Button asChild variant="secondary" className="h-14 w-full text-base sm:w-auto sm:px-6">
            <a href={WHATSAPP_URL} target="_blank" rel="noreferrer">
              WhatsApp us
            </a>
          </Button>
        </div>
        <p className="text-sm">
          Email:{" "}
          <a
            href={`mailto:${SUPPORT_EMAIL}?subject=SayBill%20support`}
            className="font-semibold break-all text-link underline underline-offset-4"
          >
            {SUPPORT_EMAIL}
          </a>
        </p>
        <p className="text-sm">WhatsApp: +971 52 877 7123</p>
      </section>

      <section aria-labelledby="quick-answers" className="space-y-3">
        <h2 id="quick-answers" className="font-display text-xl font-bold text-foreground">
          Quick answers
        </h2>
        <div className="divide-y rounded-lg border bg-card">
          {ANSWERS.map(({ question, answer }) => (
            <details key={question}>
              <summary className="cursor-pointer p-4 font-semibold">{question}</summary>
              <p className="px-4 pb-4 text-sm leading-6 text-muted-foreground">{answer}</p>
            </details>
          ))}
        </div>
      </section>
    </main>
  );
}
