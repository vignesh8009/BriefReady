export class ProviderError extends Error {
  constructor(kind, message) {
    super(message);
    this.name = "ProviderError";
    this.kind = kind;
  }
}

function connectionFailure(error) {
  // Node fetch wraps connection failures, including multi-address attempts.
  const cause = error.cause ?? error;
  const errors = cause.errors ?? [cause];
  if (errors.length && errors.every((e) => ["EACCES", "EPERM"].includes(e.code)))
    return "blocked";
  if (
    error.name === "TimeoutError" ||
    ["ETIMEDOUT", "UND_ERR_CONNECT_TIMEOUT"].includes(cause.code)
  )
    return "timeout";
  return "network";
}

function httpFailure(status) {
  if (status === 429) return "rateLimit";
  if (status === 408 || status === 504) return "timeout";
  if ([500, 502, 503].includes(status)) return "temporary";
  return "configuration";
}

export async function fetchWithRetry(
  url,
  options,
  {
    fetchImpl = fetch,
    wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    attempts = 2,
    timeoutMs = 20000,
  } = {},
) {
  for (let i = 0; i < attempts; i++) {
    let kind;
    let delay = 750;
    try {
      const response = await fetchImpl(url, {
        ...options,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (response.ok) {
        // Keep body reads inside the timeout so a stalled stream can retry.
        const body = await response.arrayBuffer();
        return new Response(body, { status: response.status, headers: response.headers });
      }
      kind = httpFailure(response.status);
      const retryAfter = response.headers.get("retry-after");
      if (retryAfter) {
        const ms = /^\d+$/.test(retryAfter)
          ? Number(retryAfter) * 1000
          : Date.parse(retryAfter) - Date.now();
        if (ms > delay) delay = ms;
      }
      await response.body?.cancel().catch(() => {});
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      kind = connectionFailure(error);
    }
    // A permissions error cannot improve on a retry. Respect long server
    // backoffs by returning control to the user instead of retrying early.
    if (kind === "blocked" || kind === "configuration" || delay > 5000 || i === attempts - 1)
      throw new ProviderError(kind, "Gemini request failed");
    await wait(delay);
  }
}

export function publicError(kind) {
  switch (kind) {
    case "blocked":
      return "The server is blocked from connecting to Gemini. Use Demo mode or restart the server with internet access.";
    case "network":
      return "The server couldn't reach Gemini. Check the server's connection or use Demo mode.";
    case "timeout":
      return "Gemini didn't respond in time. Try again or use Demo mode.";
    case "rateLimit":
      return "Gemini reached a usage limit. Check the API quota, try again later or use Demo mode.";
    case "temporary":
      return "Gemini is temporarily unavailable. Try again in a moment or use Demo mode.";
    case "configuration":
      return "Gemini is unavailable with the current settings. Try Demo mode or contact the site owner.";
    default:
      return "The AI response could not be verified. Please try again, or choose Demo mode for a rule-based review.";
  }
}
