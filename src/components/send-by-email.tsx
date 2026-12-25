import { useServerFn } from "@tanstack/react-start";
import { Copy, Link2Off, Mail } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Field } from "@/components/field";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { SavedDoc } from "@/lib/document";
import { mailtoUrl, sharedDocumentSchema, shareUrl } from "@/lib/share";
import { createShareLink, switchOffShareLink } from "@/lib/share.functions";
import { loadShareLink, removeShareLink, saveShareLink, type ShareLink } from "@/lib/storage";

export function SendByEmail({ doc }: { doc: SavedDoc }) {
  const create = useServerFn(createShareLink);
  const switchOff = useServerFn(switchOffShareLink);
  const [email, setEmail] = useState(doc.clientEmail);
  const [emailError, setEmailError] = useState<string>();
  const [link, setLink] = useState<ShareLink | null>(null);
  const [busy, setBusy] = useState(false);
  // Kept on screen in case the browser didn't open the email app by itself.
  const [mailto, setMailto] = useState("");

  useEffect(() => setLink(loadShareLink(doc.id)), [doc.id]);

  /** This document's link, made on first use. Returns at once when it already exists. */
  const withLink = async (use: (url: string) => void | Promise<void>) => {
    let current = loadShareLink(doc.id);
    if (!current) {
      setBusy(true);
      try {
        current = await create({ data: sharedDocumentSchema.parse(doc) });
        try {
          saveShareLink(doc.id, current);
        } catch (error) {
          // Never leave a link online that this browser can't switch off.
          await switchOff({ data: current });
          throw error;
        }
      } catch (error) {
        console.error(error);
        toast.error("Sorry, the link couldn't be made. Check your connection and try again.");
        return;
      } finally {
        setBusy(false);
      }
    }
    setLink(current);
    await use(shareUrl(window.location.origin, current.token));
  };

  const send = () => {
    if (!z.string().email().safeParse(email.trim()).success) {
      setEmailError("Enter the customer's email address.");
      return;
    }
    setEmailError(undefined);
    void withLink((url) => {
      const href = mailtoUrl(email, doc, url);
      setMailto(href);
      window.location.href = href;
    });
  };

  const copy = () =>
    void withLink(async (url) => {
      try {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied");
      } catch {
        toast.info("The link is ready below. Tap Copy link again, or select it.");
      }
    });

  const off = async () => {
    if (!link) return;
    setBusy(true);
    try {
      await switchOff({ data: link });
      removeShareLink(doc.id);
      setLink(null);
      setMailto("");
      toast.success("Link switched off");
    } catch (error) {
      console.error(error);
      toast.error("Sorry, the link couldn't be switched off. It is still on; please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      noValidate
      className="print-hidden space-y-3 rounded-lg border p-4"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <Field
        id="customerEmail"
        label="Customer email"
        type="email"
        value={email}
        error={emailError}
        onChange={(value) => {
          setEmail(value);
          setMailto("");
        }}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Button type="submit" className="h-14 text-base" disabled={busy}>
          <Mail aria-hidden /> Send by email
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="h-14 text-base"
          disabled={busy}
          onClick={copy}
        >
          <Copy aria-hidden /> Copy link
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        {link
          ? "A read-only copy is online. Anyone with this link can see it."
          : "This saves a read-only copy online that anyone with the link can see."}
      </p>
      {mailto && (
        <a
          href={mailto}
          className="flex min-h-11 items-center text-sm font-semibold text-brand-blue underline underline-offset-4"
        >
          Email didn't open? Tap here
        </a>
      )}
      {link && (
        <>
          <p className="break-all rounded-md bg-muted p-3 text-sm select-all" data-testid="link">
            {shareUrl(window.location.origin, link.token)}
          </p>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button type="button" variant="ghost" className="h-12 w-full" disabled={busy}>
                <Link2Off aria-hidden /> Switch off link
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Switch off this link?</AlertDialogTitle>
                <AlertDialogDescription>
                  Anyone who opens it will see that it is no longer available. It can't be switched
                  back on, but you can send a new one.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="h-12">Keep it on</AlertDialogCancel>
                <AlertDialogAction className="h-12" onClick={() => void off()}>
                  Switch off
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </form>
  );
}
