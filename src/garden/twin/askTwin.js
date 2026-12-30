// Sends a message to the digital twin and returns its reply. If the endpoint
// can't be reached (offline, or the local dev server, which has no /api), the
// twin answers with the same placeholder the server would.

export const TWIN_PLACEHOLDER =
  "Thanks for stopping by. I'm Satyavrat's digital twin, and I'm still being trained, so I can't answer yet. Check back soon.";

export async function askTwin(message, history = []) {
  try {
    const res = await fetch('/api/twin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, history: history.slice(-12) }),
    });
    const type = res.headers.get('content-type') || '';
    if (!res.ok || !type.includes('application/json')) return TWIN_PLACEHOLDER;
    const data = await res.json();
    return typeof data.reply === 'string' && data.reply ? data.reply : TWIN_PLACEHOLDER;
  } catch {
    return TWIN_PLACEHOLDER;
  }
}
