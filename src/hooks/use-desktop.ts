import { useSyncExternalStore } from "react";

// The same screens as the `desk` variant in styles.css.
const QUERY = "screen and (min-width: 64rem)";

function subscribe(changed: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", changed);
  return () => media.removeEventListener("change", changed);
}

/** True on a computer-sized screen, for the places that need different markup there. */
export const useIsDesktop = () =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
