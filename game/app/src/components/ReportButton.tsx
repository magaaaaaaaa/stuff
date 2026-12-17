"use client";

import { useState } from "react";
import { brand } from "@/brand/brand";
import { postJson } from "@/client/api";
import { getDeviceId } from "@/client/device";

/** "My answer should have counted": sends the rejected text once, then shows a thank-you. */
export function ReportButton({ day, slot, typed }: { day: number; slot: number; typed: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  async function send() {
    setState("sending");
    const res = await postJson("/api/report", { day, slot, deviceId: getDeviceId(), typed });
    setState(res.status === 200 ? "sent" : "error");
  }
  if (state === "sent") return <p role="status">{brand.t.reportSent}</p>;
  return (
    <>
      <button type="button" className="secondary" disabled={state === "sending"} onClick={() => void send()}>
        {brand.t.reportAnswer}
      </button>
      {state === "error" ? <p role="alert">{brand.t.errorGeneric}</p> : null}
    </>
  );
}
