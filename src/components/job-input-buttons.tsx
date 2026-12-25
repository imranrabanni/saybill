import { useServerFn } from "@tanstack/react-start";
import { Camera, ImageUp, LoaderCircle, Mic, PencilLine, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { AI_LIMIT_MESSAGE } from "@/lib/ai-limit";
import {
  isAcceptablePhoto,
  MAX_AUDIO_BYTES,
  MAX_PHOTO_BYTES,
  MAX_RECORD_SECONDS,
  MIN_AUDIO_BYTES,
} from "@/lib/media-input";
import { readJobPhoto, transcribeJob } from "@/lib/media.functions";

type Phase = "idle" | "starting" | "recording" | "transcribing" | "reading";

const STATUS: Record<Phase, string> = {
  idle: "",
  starting: "Waiting for the microphone…",
  recording: "Listening. Tap Stop when you're done.",
  transcribing: "Turning your voice into text…",
  reading: "Reading your photo…",
};

interface Props {
  disabled: boolean;
  /** Puts the text in the box. Returns false if there is no room for it. */
  onText: (text: string) => boolean;
  onBusyChange: (busy: boolean) => void;
  /** Opens the box for typing the job. */
  onType: () => void;
}

/** Longest side of the photo that is sent: enough to read handwriting. */
const PHOTO_SIDE = 2000;

async function shrinkPhoto(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, PHOTO_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No canvas");
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("No image"))),
      "image/jpeg",
      0.85,
    ),
  );
}

export function JobInputButtons({ disabled, onText, onBusyChange, onType }: Props) {
  const transcribe = useServerFn(transcribeJob);
  const readPhoto = useServerFn(readJobPhoto);
  const [phase, setPhase] = useState<Phase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [message, setMessage] = useState("");
  // "Photo" opens the two ways of adding one.
  const [photoOpen, setPhotoOpen] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const gone = useRef(false);
  const camera = useRef<HTMLInputElement>(null);
  const upload = useRef<HTMLInputElement>(null);

  useEffect(() => onBusyChange(phase !== "idle"), [phase, onBusyChange]);

  useEffect(() => {
    gone.current = false;
    // Leaving the page releases the microphone and throws the recording away.
    return () => {
      gone.current = true;
      if (recorder.current?.state === "recording") recorder.current.stop();
    };
  }, []);

  useEffect(() => {
    if (phase !== "recording") return;
    const started = Date.now();
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - started) / 1000);
      setSeconds(Math.min(elapsed, MAX_RECORD_SECONDS));
      if (elapsed >= MAX_RECORD_SECONDS && recorder.current?.state === "recording") {
        recorder.current.stop();
      }
    }, 250);
    return () => clearInterval(timer);
  }, [phase]);

  const finish = (problem = "") => {
    setMessage(problem);
    setPhase("idle");
  };

  const deliver = (
    result: { ok: boolean; text?: string; limit?: boolean },
    nothingFound: string,
    failed: string,
  ) => {
    if (!result.ok) finish(result.limit ? AI_LIMIT_MESSAGE : failed);
    else if (!result.text) finish(nothingFound);
    else if (!onText(result.text)) {
      finish("There isn't room for that in the box. Delete some text and try again.");
    } else
      finish("Added to the box. Check it, especially names and numbers, then make the preview.");
  };

  const sendRecording = async (recording: Blob) => {
    if (recording.size < MIN_AUDIO_BYTES) {
      return finish("That was too short. Tap Speak and try again, or type the job.");
    }
    if (recording.size > MAX_AUDIO_BYTES) {
      return finish("That recording is too big. Try a shorter one, or type the job.");
    }
    setPhase("transcribing");
    const failed =
      "Sorry, we couldn't turn that into text just now. Try again, or type the job instead.";
    try {
      const data = new FormData();
      data.append("file", recording, "job");
      deliver(await transcribe({ data }), "We didn't hear any words. Try again, or type.", failed);
    } catch {
      finish(failed);
    }
  };

  const startRecording = async () => {
    setMessage("");
    setSeconds(0);
    setPhase("starting");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const tracks = stream.getTracks();
      const release = () => tracks.forEach((track) => track.stop());
      if (gone.current) return release();
      const active = new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
      const chunks: Blob[] = [];
      active.ondataavailable = (event) => chunks.push(event.data);
      active.onstop = () => {
        release();
        if (gone.current) return;
        const type = active.mimeType || chunks[0]?.type || "audio/webm";
        void sendRecording(new Blob(chunks, { type }));
      };
      active.start();
      recorder.current = active;
      setPhase("recording");
    } catch (error) {
      stream?.getTracks().forEach((track) => track.stop());
      finish(
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "The microphone is blocked. Allow it in your browser settings, or type the job instead."
          : "We couldn't use the microphone here. Please type the job instead.",
      );
    }
  };

  const choosePhoto = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = ""; // so the same photo can be picked again
    if (!file) return;
    setPhotoOpen(false);
    setMessage("");
    if (file.size > MAX_PHOTO_BYTES) {
      return finish("That photo is over 10 MB. Choose a smaller one, or type the job.");
    }
    setPhase("reading");
    const unusable = "We couldn't open that photo. Try a JPG or PNG, or type the job instead.";
    let photo: Blob;
    try {
      photo = await shrinkPhoto(file);
    } catch {
      return finish(unusable);
    }
    if (!isAcceptablePhoto(photo)) return finish(unusable);
    const failed =
      "Sorry, we couldn't read the photo just now. Try again, or type the job instead.";
    try {
      const data = new FormData();
      data.append("file", photo, "job.jpg");
      deliver(
        await readPhoto({ data }),
        "We couldn't read any writing in that photo. Try a clearer one, or type the job.",
        failed,
      );
    } catch {
      finish(failed);
    }
  };

  const busy = disabled || phase !== "idle";
  const recording = phase === "recording";
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <div className="space-y-2">
      <Button
        type="button"
        className="h-14 w-full text-lg [&_svg]:size-5"
        disabled={!recording && busy}
        onClick={() => (recording ? recorder.current?.stop() : void startRecording())}
      >
        {recording ? <Square aria-hidden /> : <Mic aria-hidden />}
        {recording ? `Stop ${clock}` : "Speak the job"}
      </Button>
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="secondary"
          className="h-12 text-base"
          disabled={disabled || recording}
          onClick={onType}
        >
          <PencilLine aria-hidden /> Type
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="h-12 text-base"
          disabled={busy}
          aria-expanded={photoOpen}
          onClick={() => setPhotoOpen((open) => !open)}
        >
          <Camera aria-hidden /> Photo
        </Button>
      </div>
      {photoOpen && (
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-12"
            disabled={busy}
            onClick={() => camera.current?.click()}
          >
            <Camera aria-hidden /> Take photo
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-12"
            disabled={busy}
            onClick={() => upload.current?.click()}
          >
            <ImageUp aria-hidden /> Upload photo
          </Button>
        </div>
      )}
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        data-testid="photo-camera"
        onChange={(event) => void choosePhoto(event.target)}
      />
      <input
        ref={upload}
        type="file"
        accept="image/*"
        className="hidden"
        data-testid="photo-upload"
        onChange={(event) => void choosePhoto(event.target)}
      />
      <p role="status" className="text-sm font-medium empty:hidden">
        {phase === "idle" ? (
          message
        ) : (
          <span className="inline-flex items-center gap-2">
            {!recording && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
            {STATUS[phase]}
          </span>
        )}
      </p>
    </div>
  );
}
