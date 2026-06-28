// Captures the last unhandled error so the server entry can surface a
// branded error page even when h3 swallows the throw into a JSON 500.

let lastCapturedError: unknown;

function capture(error: unknown) {
  lastCapturedError = error;
}

export function consumeLastCapturedError(): unknown {
  const err = lastCapturedError;
  lastCapturedError = undefined;
  return err;
}

// Install global listeners once at module load.
const g = globalThis as typeof globalThis & { __lovableErrorCaptureInstalled?: boolean };
if (!g.__lovableErrorCaptureInstalled) {
  g.__lovableErrorCaptureInstalled = true;
  try {
    // Node / workerd
    (globalThis as { addEventListener?: (t: string, l: (e: Event) => void) => void }).addEventListener?.(
      "unhandledrejection",
      (event) => {
        const reason = (event as unknown as { reason?: unknown }).reason;
        capture(reason);
      },
    );
    (globalThis as { addEventListener?: (t: string, l: (e: Event) => void) => void }).addEventListener?.(
      "error",
      (event) => {
        const err = (event as unknown as { error?: unknown }).error;
        capture(err ?? event);
      },
    );
  } catch {
    // ignore
  }
}
