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
      "Open an issued invoice and tap Credit note. Choose Full or Partial, add a reason, and for a partial note choose lines by quantity or amount. Credit notes reduce what is owed, can never take the invoice below zero, and cannot be changed or deleted once created.",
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
      "Approve it and it becomes a draft Tax Invoice. Your business needs a valid 15-digit TRN.",
  },
  {
    question: "Can prices include VAT?",
    answer:
      "Yes. With VAT switched on, choose VAT inclusive or VAT exclusive on each line.",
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
      "Only your account can see your saved records. Anyone with a link you share can view that document until you switch the link off.",
  },
  {
    question: "Is SayBill an approved e-invoicing system?",
    answer: "No.",
  },
] as const;

function HelpPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-6">
      <header className="space-y-1">
        <h1 className="font-display text-2xl font-bold text-navy dark:text-foreground">Help</h1>
        <p className="text-sm text-muted-foreground">Quick answers and support for SayBill.</p>
      </header>

      <section aria-labelledby="contact-support" className="space-y-4 rounded-lg border p-4">
        <h2 id="contact-support" className="font-display text-xl font-bold text-navy dark:text-foreground">
          Contact support
        </h2>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button asChild className="h-14 w-full text-base sm:w-auto sm:px-6">
            <a href={`mailto:${SUPPORT_EMAIL}?subject=SayBill%20support`}>Contact support</a>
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
            className="font-semibold break-all text-brand-blue underline underline-offset-4"
          >
            {SUPPORT_EMAIL}
          </a>
        </p>
        <p className="text-sm">WhatsApp: +971 52 877 7123</p>
      </section>

      <section aria-labelledby="quick-answers" className="space-y-3">
        <h2 id="quick-answers" className="font-display text-xl font-bold text-navy dark:text-foreground">
          Quick answers
        </h2>
        {ANSWERS.map(({ question, answer }) => (
          <details key={question} className="rounded-lg border">
            <summary className="cursor-pointer p-4 font-semibold text-navy dark:text-foreground">
              {question}
            </summary>
            <p className="px-4 pb-4 text-sm leading-6 text-muted-foreground">{answer}</p>
          </details>
        ))}
      </section>
    </main>
  );
}
