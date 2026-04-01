/**
 * Polyfill for Promise.withResolvers() - required for Node.js 18/20.
 * Next.js / webpack runtime uses this ES2024 API; Node 22+ has it natively.
 */
if (typeof Promise !== 'undefined' && typeof (Promise as unknown as { withResolvers?: unknown }).withResolvers === 'undefined') {
  (Promise as unknown as { withResolvers: () => { promise: Promise<unknown>; resolve: (v: unknown) => void; reject: (r?: unknown) => void } }).withResolvers = function <T = unknown>() {
    let resolve!: (value: T | PromiseLike<T>) => void
    let reject!: (reason?: unknown) => void
    const promise = new Promise<T>((res, rej) => {
      resolve = res
      reject = rej
    })
    return { promise, resolve, reject }
  }
}

export async function register() {
  // Next.js instrumentation - runs once at server startup
}
