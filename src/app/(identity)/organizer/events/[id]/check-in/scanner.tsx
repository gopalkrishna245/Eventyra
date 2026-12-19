"use client";
import { useEffect, useRef, useState } from "react";
import { Field, buttonClass } from "../../../../fields";
import { checkIn } from "@/app/admission-actions";
import type { IScannerControls } from "@zxing/browser";

export function Scanner({ eventId, csrf }: { eventId: string; csrf: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const controls = useRef<IScannerControls | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const running = useRef(false);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [token, setToken] = useState("");
  function stop() {
    running.current = false;
    controls.current?.stop();
    controls.current = null;
    setOpen(false);
  }
  useEffect(() => () => {
    running.current = false;
    controls.current?.stop();
  }, []);
  async function start() {
    if (running.current) return;
    setMessage("");
    setOpen(true);
    running.current = true;
    try {
      const { BrowserQRCodeReader } = await import("@zxing/browser");
      if (!running.current || !video.current) return;
      const reader = new BrowserQRCodeReader();
      const scanner = await reader.decodeFromConstraints({ video: { facingMode: { ideal: "environment" } } },
        video.current, (result, _error, active) => {
          if (!running.current || !result) return;
          running.current = false;
          active.stop();
          setOpen(false);
          const value = result.getText();
          // Update the native field before submission so the request is independent of React scheduling.
          const field = form.current?.elements.namedItem("token") as HTMLInputElement | null;
          if (field) field.value = value;
          setToken(value);
          form.current?.requestSubmit();
        });
      if (!running.current) scanner.stop();
      else controls.current = scanner;
    } catch {
      stop();
      setMessage("Camera could not be opened. Enter the admission code or use the roster.");
    }
  }
  return <section className="space-y-4">
    <div className="flex flex-wrap gap-3">
      <button type="button" className={buttonClass} onClick={start} disabled={open}>Start camera</button>
      {open && <button type="button" className="underline" onClick={stop}>Stop camera</button>}
    </div>
    <video ref={video} muted playsInline hidden={!open} className="max-h-96 w-full rounded-xl bg-black" />
    {message && <p role="alert">{message}</p>}
    <form ref={form} action={checkIn} className="grid gap-3">
      <input type="hidden" name="_csrf" value={csrf} />
      <input type="hidden" name="eventId" value={eventId} />
      <Field label="Admission code" name="token" value={token} onChange={(e) => setToken(e.target.value)} required maxLength={47} autoComplete="off" />
      <button className={buttonClass}>Verify admission</button>
    </form>
  </section>;
}
