import { CircleAlert } from "lucide-react";
import type { ComponentProps } from "react";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

interface FieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  multiline?: boolean;
  type?: ComponentProps<"input">["type"];
  inputMode?: ComponentProps<"input">["inputMode"];
  placeholder?: string;
}

export function Field({ id, label, value, onChange, error, multiline, ...input }: FieldProps) {
  const shared = {
    id,
    value,
    "aria-invalid": Boolean(error),
    "aria-describedby": error ? `${id}-error` : undefined,
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
  };
  const errorClass = error ? "border-2 border-orange bg-orange/5" : "";
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold text-navy dark:text-foreground">
        {label}
      </label>
      {multiline ? (
        <Textarea
          {...shared}
          rows={2}
          placeholder={input.placeholder}
          className={cn("min-h-20 text-base md:text-base", errorClass)}
        />
      ) : (
        <Input {...shared} {...input} className={cn("h-12 text-base md:text-base", errorClass)} />
      )}
      {error && (
        <p id={`${id}-error`} className="flex items-start gap-1.5 text-sm font-medium">
          <CircleAlert className="mt-0.5 size-4 shrink-0 text-orange" aria-hidden />
          {error}
        </p>
      )}
    </div>
  );
}
