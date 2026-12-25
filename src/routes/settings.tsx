import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type ChangeEvent } from "react";
import { toast } from "sonner";

import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { taxIdIssues, tinFromTrn, type Business } from "@/lib/document";
import {
  DEFAULT_APPEARANCE,
  loadAppearance,
  saveAppearance,
  type Appearance,
} from "@/lib/appearance";
import {
  accountId,
  committed,
  loadBusiness,
  SAMPLE_BUSINESS,
  saveBusiness,
  usesSampleDetails,
} from "@/lib/storage";
import { ENGLISH_HINT, isEnglishText, toLatin } from "@/lib/text";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — SayBill" },
      { name: "description", content: "Your business, logo and bank details for documents." },
      { property: "og:title", content: "Settings — SayBill" },
      {
        property: "og:description",
        content: "Your business, logo and bank details for documents.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});

type TextKey = Exclude<keyof Business, "logo">;

const APPEARANCES: { value: Appearance; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System default" },
];

const BUSINESS_FIELDS: [TextKey, string][] = [
  ["name", "Business name"],
  ["address", "Address"],
  ["phone", "Phone"],
  ["email", "Email"],
  ["trn", "TRN (optional)"],
  ["tin", "TIN"],
];

const BANK_FIELDS: [TextKey, string][] = [
  ["bankName", "Bank name"],
  ["accountTitle", "Account title"],
  ["accountNumber", "Account number"],
  ["iban", "IBAN"],
  ["swift", "SWIFT"],
];

/** Shrinks the logo and turns it into a PNG, so it fits in browser storage and the PDF. */
async function readLogo(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 600 / image.naturalWidth, 300 / image.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No canvas");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function SettingsPage() {
  const [business, setBusiness] = useState<Business | null>(null);
  const [appearance, setAppearance] = useState<Appearance>(DEFAULT_APPEARANCE);

  useEffect(() => {
    const saved = loadBusiness();
    setBusiness({ ...saved, tin: saved.tin ?? tinFromTrn(saved.trn, "", "") });
    setAppearance(loadAppearance());
  }, []);

  const set = (key: keyof Business, value: string) =>
    setBusiness((current) => current && { ...current, [key]: value,
      ...(key === "trn" ? { tin: tinFromTrn(value, current.trn, current.tin ?? "") } : {}) });

  const onLogo = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      set("logo", await readLogo(file));
    } catch {
      toast.error("That image couldn't be read. Try a PNG or JPG.");
    }
  };

  const fields = (list: [TextKey, string][], values: Business) =>
    list.map(([key, label]) => (
      <Field
        key={key}
        id={key}
        label={label}
        multiline={key === "address"}
        value={values[key] ?? ""}
        inputMode={key === "trn" || key === "tin" ? "numeric" : undefined}
        error={key === "trn" || key === "tin"
          ? taxIdIssues(values.trn, values.tin ?? "").find((issue) => issue.field === key)?.message
          : isEnglishText(values[key] ?? "") ? undefined : ENGLISH_HINT}
        onChange={(value) => set(key, value)}
      />
    ));

  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
        <h1 className="font-display text-2xl font-bold text-navy dark:text-foreground">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your business details are shown on documents you save from now on.{" "}
          {accountId()
            ? "They are saved to your account."
            : "Kept in this browser; a copy goes online only with documents you send by link."}
        </p>
        <fieldset className="mt-6 space-y-3">
          <legend className="font-display text-lg font-bold text-navy dark:text-foreground">
            Appearance
          </legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {APPEARANCES.map(({ value, label }) => (
              <label
                key={value}
                className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-md border px-3 text-sm font-semibold text-navy dark:text-foreground has-checked:border-brand-blue has-checked:bg-brand-blue/10 dark:text-foreground"
              >
                <input
                  type="radio"
                  name="appearance"
                  value={value}
                  className="size-4 shrink-0 accent-brand-blue"
                  checked={appearance === value}
                  onChange={() => {
                    setAppearance(value);
                    saveAppearance(value);
                  }}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        {business && (
          <form
            className="mt-6 space-y-8"
            onSubmit={async (event) => {
              event.preventDefault();
              const entries = [...BUSINESS_FIELDS, ...BANK_FIELDS];
              const taxIssue = taxIdIssues(business.trn, business.tin ?? "")[0];
              if (taxIssue) {
                document.getElementById(taxIssue.field)?.focus();
                return;
              }
              const bad = entries.find(([key]) => !isEnglishText(business[key] ?? ""));
              if (bad) {
                document.getElementById(bad[0])?.focus();
                return;
              }
              const clean = { ...business };
              for (const [key] of entries) clean[key] = toLatin(business[key] ?? "").trim();
              const sampleTrn =
                clean.trn === SAMPLE_BUSINESS.trn && clean.name !== SAMPLE_BUSINESS.name;
               if (sampleTrn) {
                 clean.trn = "";
                 if (clean.tin === SAMPLE_BUSINESS.trn.slice(0, 10)) clean.tin = "";
               }
              try {
                saveBusiness(clean);
                await committed();
                setBusiness(clean);
                toast.success(
                  sampleTrn
                    ? "Settings saved. The made-up sample TRN was removed."
                    : "Settings saved",
                );
              } catch {
                toast.error(
                  accountId()
                    ? "That couldn't be saved. Check your connection and try again."
                    : "This browser couldn't save. Try a smaller logo.",
                );
              }
            }}
          >
            {usesSampleDetails(business) && (
              <div className="rounded-lg border border-orange p-4 text-sm">
                <p>These are made-up sample details.</p>
                <Button
                  type="button"
                  variant="link"
                  className="h-11 px-0 text-brand-blue underline"
                  onClick={() =>
                    setBusiness({
                      ...business,
                      ...Object.fromEntries(
                        [...BUSINESS_FIELDS, ...BANK_FIELDS].map(([key]) => [key, ""]),
                      ),
                    })
                  }
                >
                  Clear them and type mine
                </Button>
              </div>
            )}

            <div className="space-y-4">
              <div className="space-y-2">
                <span className="block text-sm font-semibold text-navy dark:text-foreground">Logo</span>
                {business.logo && (
                  <img
                    src={business.logo}
                    alt="Your logo"
                    className="max-h-24 max-w-full rounded border p-2"
                  />
                )}
                <label className="flex h-12 cursor-pointer items-center justify-center rounded-md bg-secondary px-4 font-medium text-secondary-foreground focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2">
                  {business.logo ? "Change logo" : "Upload logo"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={onLogo}
                  />
                </label>
                {business.logo && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11 w-full"
                    onClick={() => set("logo", "")}
                  >
                    Remove logo
                  </Button>
                )}
              </div>
              {fields(BUSINESS_FIELDS, business)}
              <p className="text-sm text-muted-foreground">
                With a TRN, invoices are titled "Tax Invoice".
                {" "}TRN is 15 digits; TIN is 10. TIN fills from a valid TRN and can be edited.
              </p>
            </div>

            <div className="space-y-4">
              <h2 className="font-display text-lg font-bold text-navy dark:text-foreground">Bank details</h2>
              {fields(BANK_FIELDS, business)}
            </div>

            <Button type="submit" className="h-14 w-full text-base">
              Save settings
            </Button>
          </form>
        )}
    </main>
  );
}
