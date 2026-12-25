import { useServerFn } from "@tanstack/react-start";

import { createShareLink, switchOffShareLink } from "@/lib/share.functions";
import {
  accountId,
  committed,
  loadShareLink,
  saveShareLink,
  type ShareLink,
} from "@/lib/storage";

/** A document's existing online link, or a new one. */
export function useShareLink() {
  const create = useServerFn(createShareLink);
  const switchOff = useServerFn(switchOffShareLink);

  return async (doc: { id: string }): Promise<ShareLink> => {
    const existing = loadShareLink(doc.id);
    if (existing) return existing;
    const owner = accountId();
    const link = await create({ data: { id: doc.id } });
    try {
      // Logging out meanwhile must not file this link under someone else's documents.
      if (accountId() !== owner) throw new Error("The sign-in changed");
      saveShareLink(doc.id, link);
      await committed();
    } catch (error) {
      // Never leave a link online that can't be switched off.
      await switchOff({ data: link });
      throw error;
    }
    return link;
  };
}
