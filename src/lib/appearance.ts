export type Appearance = "light" | "dark" | "system";

export const APPEARANCE_KEY = "saybill.appearance";
export const DEFAULT_APPEARANCE: Appearance = "system";

export function isAppearance(value: string | null): value is Appearance {
  return value === "light" || value === "dark" || value === "system";
}

/** Runs in the document head, before the stylesheet and first paint. */
export const APPEARANCE_SCRIPT = `(function(){var choice="system";try{choice=localStorage.getItem("${APPEARANCE_KEY}")||"system";}catch(e){}try{if(choice!=="light"&&choice!=="dark"&&choice!=="system")choice="system";var dark=choice==="dark"||(choice==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",dark);document.documentElement.style.colorScheme=dark?"dark":"light";}catch(e){}})();`;

export function loadAppearance(): Appearance {
  try {
    const value = localStorage.getItem(APPEARANCE_KEY);
    return isAppearance(value) ? value : DEFAULT_APPEARANCE;
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export function applyAppearance(appearance: Appearance) {
  const dark =
    appearance === "dark" ||
    (appearance === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
}

export function saveAppearance(appearance: Appearance) {
  applyAppearance(appearance);
  try {
    localStorage.setItem(APPEARANCE_KEY, appearance);
  } catch {
    // The choice still applies for this page if browser storage is unavailable.
  }
}
