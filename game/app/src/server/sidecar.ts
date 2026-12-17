export type KeyAnswer = { id: number; text: string; aliases: string[]; surnameAlone: boolean };
export type KeyCollision = { key: string; ids: number[] };
export type BuildKeysResult = { keys: Record<number, string[]>; collisions: KeyCollision[] };

const TIMEOUT_MS = 10_000;

/** The sidecar is unreachable, slow or answered with an error. The message is shown to the editor. */
export class SidecarError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SidecarError";
  }
}

export function sidecarUrl(): string {
  return (process.env.SIDECAR_URL || "http://localhost:8001").replace(/\/+$/, "");
}

/** Expands answers and aliases into match keys through the Python sidecar. */
export async function buildKeys(answers: KeyAnswer[]): Promise<BuildKeysResult> {
  if (answers.length === 0) return { keys: {}, collisions: [] };
  let res: Response;
  try {
    res = await fetch(`${sidecarUrl()}/keys`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ answers }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (e) {
    const timeout = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    throw new SidecarError(
      timeout
        ? `Сервис словоформ не ответил за ${TIMEOUT_MS / 1000} с (${sidecarUrl()})`
        : `Сервис словоформ недоступен (${sidecarUrl()}). Запустите sidecar и повторите`,
    );
  }
  if (!res.ok) throw new SidecarError(`Сервис словоформ вернул ошибку ${res.status}`);
  let body: { keys?: Record<string, string[]>; collisions?: KeyCollision[] };
  try {
    body = await res.json();
  } catch {
    throw new SidecarError("Сервис словоформ вернул нечитаемый ответ");
  }
  const keys: Record<number, string[]> = {};
  for (const [id, list] of Object.entries(body.keys ?? {})) keys[Number(id)] = list;
  return { keys, collisions: body.collisions ?? [] };
}
