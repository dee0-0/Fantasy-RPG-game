/** Basis-URL des Workers (http/https). Wird zur Build-Zeit von Vite eingesetzt. */
export const WORKER_URL: string = (import.meta.env.VITE_WORKER_URL ?? "http://localhost:8787").replace(
  /\/+$/,
  "",
);

/** Gleiche Adresse, aber als WebSocket-URL (ws/wss). */
export function workerWsUrl(path: string): string {
  return WORKER_URL.replace(/^http/, "ws") + path;
}
