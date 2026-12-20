/** Debounced saving that can be forced (e.g. when the app goes to the background). */
export function makeSaver<T>(save: (v: T) => Promise<unknown>, delayMs: number, onError: (e: unknown) => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: { v: T } | null = null;
  const flush = () => {
    clearTimeout(timer);
    if (!pending) return;
    const { v } = pending; pending = null;
    save(v).catch(onError);
  };
  return {
    schedule(v: T) { pending = { v }; clearTimeout(timer); timer = setTimeout(flush, delayMs); },
    flush,
  };
}

/** Load with a timeout; if storage fails or hangs, start from the fallback instead of a blank screen. */
export async function loadInitial<T>(load: () => Promise<T | undefined>, fallback: () => T, timeoutMs: number): Promise<{ value: T; failed: boolean }> {
  try {
    const v = await Promise.race([load(), new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), timeoutMs))]);
    return { value: v ?? fallback(), failed: false };
  } catch {
    return { value: fallback(), failed: true };
  }
}
