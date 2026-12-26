import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { VAT_CHOICE_LABELS, VAT_CHOICES, type VatChoice } from "@/lib/money";

interface Props {
  id: string;
  label: string;
  /** Empty shows the placeholder, such as when lines differ. */
  value: VatChoice | "";
  placeholder?: string;
  onChange: (value: VatChoice) => void;
}

/** A line's VAT treatment, or the same one for every line. */
export function VatSelect({ id, label, value, placeholder, onChange }: Props) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold text-foreground">
        {label}
      </label>
      <Select
        value={value}
        onValueChange={(next) => {
          // Radix can report an empty value while the field is being set up.
          const choice = VAT_CHOICES.find((other) => other === next);
          if (choice) onChange(choice);
        }}
      >
        <SelectTrigger id={id} className="h-12 bg-card text-base">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {VAT_CHOICES.map((choice) => (
            <SelectItem key={choice} value={choice} className="min-h-11 text-base">
              {VAT_CHOICE_LABELS[choice]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
