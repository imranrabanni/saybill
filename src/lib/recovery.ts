// A password reset link arrives as "#access_token=…&type=recovery", or "#error=…" once expired.
// The sign-in library clears it as soon as it starts, so it is read here when the app loads.
function arrival(): { userId: string | null; failed: boolean } {
  const none = { userId: null, failed: false };
  if (typeof window === "undefined") return none;
  const hash = new URLSearchParams(window.location.hash.slice(1));
  if (hash.has("error")) return { ...none, failed: true };
  if (hash.get("type") !== "recovery") return none;
  try {
    const payload = hash.get("access_token")?.split(".")[1] ?? "";
    const claims = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))) as {
      sub?: string;
    };
    return { userId: claims.sub ?? null, failed: false };
  } catch {
    return { ...none, failed: true };
  }
}

/** Whose password the link that opened the app may set. */
export const recovery = arrival();
