import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { isAcceptablePhoto, isAcceptableRecording } from "./media-input";
import { readPhotoText, transcribeRecording } from "./media.server";

function uploadedFile(data: unknown, accept: (file: Blob) => boolean): Blob {
  const file = data instanceof FormData ? data.get("file") : null;
  if (!(file instanceof Blob) || !accept(file)) throw new Error("That file can't be used");
  return file;
}

async function asText(read: Promise<string>) {
  try {
    return { ok: true as const, text: await read };
  } catch (error) {
    console.error("Reading the recording or photo failed", error);
    return { ok: false as const };
  }
}

export const transcribeJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => {
    if (!(data instanceof FormData)) throw new Error("Expected a file");
    return data;
  })
  .handler(async ({ data }) =>
    asText(transcribeRecording(uploadedFile(data, isAcceptableRecording))),
  );

export const readJobPhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => {
    if (!(data instanceof FormData)) throw new Error("Expected a file");
    return data;
  })
  .handler(async ({ data }) => asText(readPhotoText(uploadedFile(data, isAcceptablePhoto))));
