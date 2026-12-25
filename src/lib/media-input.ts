// Limits and text rules for voice and photo input. Safe to use in the browser and on the server.

export const MAX_RECORD_SECONDS = 60;
export const MAX_AUDIO_BYTES = 3 * 1024 * 1024;
/** Anything smaller is an empty or instant take. */
export const MIN_AUDIO_BYTES = 1024;
/** The photo the person picks. It is shrunk in the browser before it is sent. */
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export const MAX_UPLOAD_PHOTO_BYTES = 4 * 1024 * 1024;
export const MAX_DESCRIPTION_LENGTH = 4000;

/** Written in place of a word or number in a photo that can't be read. */
export const UNREADABLE = "[?]";

export const isAcceptableRecording = (file: Blob) =>
  file.type.startsWith("audio/") && file.size >= MIN_AUDIO_BYTES && file.size <= MAX_AUDIO_BYTES;

export const isAcceptablePhoto = (file: Blob) =>
  file.type === "image/jpeg" && file.size > 0 && file.size <= MAX_UPLOAD_PHOTO_BYTES;

/** Adds after what is already in the box, never over it. Null if it won't fit: nothing is cut off. */
export function addToDescription(current: string, addition: string): string | null {
  const joined = [current.trimEnd(), addition.trim()].filter(Boolean).join("\n");
  return joined.length > MAX_DESCRIPTION_LENGTH ? null : joined;
}
