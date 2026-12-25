import { useServerFn } from "@tanstack/react-start";

import type { SavedDoc } from "@/lib/document";
import { sharedDocumentSchema } from "@/lib/share";
import { createShareLink, switchOffShareLink } from "@/lib/share.functions";
import { loadShareLink, saveShareLink, type ShareLink } from "@/lib/storage";

/** A document's existing online link, or a new one. */
export function useShareLink() {
  const create = useServerFn(createShareLink);
  const switchOff = useServerFn(switchOffShareLink);

  return async (doc: SavedDoc): Promise<ShareLink> => {
    const existing = loadShareLink(doc.id);
    if (existing) return existing;
    const link = await create({ data: sharedDocumentSchema.parse(doc) });
    try {
      saveShareLink(doc.id, link);
    } catch (error) {
      // Never leave a link online that this browser can't switch off.
      await switchOff({ data: link });
      throw error;
    }
    return link;
  };
}
