"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { editorT } from "@/brand/editor";
import { editorFetch } from "./api";

export function LoginForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await editorFetch("/api/editor/login", "POST", { password });
    setBusy(false);
    if (r.status === 200) router.push("/editor");
    else setError(r.status === 401 ? editorT.login.wrong : r.status === 429 ? editorT.login.tooMany : editorT.login.failed);
  }

  return (
    <main className="editor">
      <h1>{editorT.login.heading}</h1>
      <form onSubmit={submit} className="editor-form">
        <label>
          {editorT.login.password}
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus autoComplete="current-password" />
        </label>
        <button type="submit" disabled={busy}>{editorT.login.submit}</button>
        {error && <p role="alert" className="editor-error">{error}</p>}
      </form>
    </main>
  );
}
