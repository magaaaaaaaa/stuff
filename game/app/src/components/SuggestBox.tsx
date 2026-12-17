"use client";

import { useState } from "react";
import { brand } from "@/brand/brand";
import { postJson } from "@/client/api";

/** "Suggest a question": free text, sent without any identifier. */
export function SuggestBox() {
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  async function send(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setState("sending");
    const res = await postJson("/api/suggest", { text: t });
    if (res.status === 200) setText("");
    setState(res.status === 200 ? "sent" : "error");
  }
  return (
    <section aria-labelledby="suggest-title">
      <h2 id="suggest-title">{brand.t.suggestPrompt}</h2>
      <form onSubmit={(e) => void send(e)}>
        <label htmlFor="suggest-text">{brand.t.suggestLabel}</label>
        <input id="suggest-text" value={text} maxLength={300} placeholder={brand.t.suggestPlaceholder} onChange={(e) => { setText(e.target.value); if (state === "sent") setState("idle"); }} autoComplete="off" />
        <button type="submit" disabled={state === "sending" || !text.trim()}>{brand.t.suggestSend}</button>
      </form>
      {state === "sent" ? <p role="status">{brand.t.thanks}</p> : null}
      {state === "error" ? <p role="alert">{brand.t.errorGeneric}</p> : null}
    </section>
  );
}
