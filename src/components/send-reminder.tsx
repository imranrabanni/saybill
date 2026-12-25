import { useServerFn } from "@tanstack/react-start";
import { Bell, Copy, LoaderCircle, Mail } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { useShareLink } from "@/components/use-share-link";
import { AI_LIMIT_MESSAGE } from "@/lib/ai-limit";
import { todayIso } from "@/lib/dates";
import type { SavedDoc } from "@/lib/document";
import { reminderFacts, reminderMessage, standardReminder } from "@/lib/reminder";
import { writeReminderText } from "@/lib/reminder.functions";
import { emailSubject, mailto, shareUrl } from "@/lib/share";

const isEmail = (value: string) => z.string().email().safeParse(value.trim()).success;
const ASK_EMAIL = "Enter the customer's email address.";

/** "Send reminder" button, then the message to check, open in the email app or copy. */
export function SendReminder({
  doc,
  compact = false,
  onLink,
}: {
  doc: SavedDoc;
  compact?: boolean;
  /** Called once the invoice has its online link. */
  onLink?: () => void;
}) {
  const write = useServerFn(writeReminderText);
  const getShareLink = useShareLink();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState(doc.clientEmail);
  const [emailError, setEmailError] = useState<string>();
  // null while the message is being written
  const [message, setMessage] = useState<string | null>(null);

  const openEmail = (body: string) => {
    window.location.href = mailto(email, `Payment reminder: ${emailSubject(doc)}`, body);
  };

  const start = async () => {
    setOpen(true);
    setMessage(null);
    setEmailError(email.trim() ? undefined : ASK_EMAIL);
    const facts = reminderFacts(doc, todayIso());
    const fallback = standardReminder(facts);
    try {
      const [reminder, link] = await Promise.all([
        write({ data: facts }).then(
          (result) => {
            if (result.ok) return result.text;
            if ("limit" in result) toast.info(`${AI_LIMIT_MESSAGE} This is the standard reminder.`);
            return fallback;
          },
          () => fallback,
        ),
        getShareLink(doc),
      ]);
      const body = reminderMessage(
        reminder,
        shareUrl(window.location.origin, link.token),
        doc.business.name,
      );
      setMessage(body);
      onLink?.();
      if (isEmail(email)) openEmail(body);
    } catch (error) {
      console.error(error);
      setOpen(false);
      toast.error("Sorry, the link couldn't be made. Check your connection and try again.");
    }
  };

  if (!open) {
    return (
      <Button
        variant={compact ? "outline" : "default"}
        className={compact ? "h-10" : "h-12 text-base"}
        onClick={() => void start()}
      >
        <Bell aria-hidden /> Send reminder
      </Button>
    );
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message ?? "");
      toast.success("Message copied");
    } catch {
      toast.info("Your browser blocked copying. Select the message and copy it.");
    }
  };

  return (
    <form
      noValidate
      className="w-full space-y-3 border-t pt-3 sm:col-span-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (!isEmail(email)) setEmailError(ASK_EMAIL);
        else if (message) openEmail(message);
      }}
    >
      <Field
        id={`reminder-email-${doc.id}`}
        label="Customer email"
        type="email"
        value={email}
        error={emailError}
        onChange={(value) => {
          setEmail(value);
          setEmailError(undefined);
        }}
      />
      {message === null ? (
        <p role="status" className="flex items-center gap-2 text-sm">
          <LoaderCircle className="size-4 animate-spin" aria-hidden /> Writing your reminder…
        </p>
      ) : (
        <>
          <p
            data-testid="reminder"
            className="whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm wrap-anywhere select-text"
          >
            {message}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button type="submit" className="h-12 text-base">
              <Mail aria-hidden /> Open email
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="h-12 text-base"
              onClick={() => void copy()}
            >
              <Copy aria-hidden /> Copy
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            Nothing is sent until you press send in your email app.
          </p>
        </>
      )}
    </form>
  );
}
