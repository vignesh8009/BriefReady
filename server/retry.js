export class ProviderError extends Error {
  constructor(kind, message) { super(message); this.name = 'ProviderError'; this.kind = kind; }
}
const transientStatus = new Set([408, 429, 500, 502, 503, 504]);
export async function fetchWithRetry(url, options, {fetchImpl=fetch, wait=ms=>new Promise(resolve=>setTimeout(resolve,ms)), attempts=2, timeoutMs=20000}={}) {
  for(let i=0;i<attempts;i++) {
    try {
      const response=await fetchImpl(url,{...options,signal:AbortSignal.timeout(timeoutMs)});
      if(response.ok) {
        // Consume the body within the same timeout so a stalled response can retry too.
        const body=await response.arrayBuffer();
        return new Response(body,{status:response.status,headers:response.headers});
      }
      if(!transientStatus.has(response.status)) throw new ProviderError('configuration','Provider rejected the request');
      if(i===attempts-1) throw new ProviderError('temporary','Provider temporarily unavailable');
      await response.body?.cancel().catch(()=>{});
    } catch(error) {
      if(error instanceof ProviderError) throw error;
      if(i===attempts-1) throw new ProviderError('temporary','Provider connection or timeout');
    }
    await wait(750);
  }
}
export function publicError(kind) {
  if(kind==='temporary') return 'Gemini is taking too long or is temporarily busy. Please try again in a moment, or choose Demo mode for a rule-based review.';
  if(kind==='configuration') return 'The AI service is not available with its current configuration. Please try Demo mode or contact the site owner.';
  return 'The AI response could not be verified. Please try again, or choose Demo mode for a rule-based review.';
}
