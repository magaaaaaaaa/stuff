/** Round timing shared by the server (enforcement) and the client (display). */
export const PREVIEW_MS = 3000;
export const ANSWER_MS = 25_000;
/** The server accepts a guess up to the deadline plus this much. */
export const GRACE_MS = 1500;
/** A finish or open for day D is still accepted this long after D's reset. */
export const WINDOW_AFTER_RESET_MS = 30 * 60_000;
