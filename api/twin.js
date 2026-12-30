// The digital twin's endpoint, called by the chat in the garden's twin
// pavilion. For now it answers every message with the same placeholder while
// the twin is being built; swapping in the real twin only changes this file.
//
// POST /api/twin  { message: string, history?: [{ from: 'you' | 'twin', text }] }
//   -> 200 { reply: string }

const PLACEHOLDER =
  "Thanks for stopping by. I'm Satyavrat's digital twin, and I'm still being trained, so I can't answer yet. Check back soon.";

const MAX_MESSAGE = 1000;

export default function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Use POST.' });
  }
  const body = typeof req.body === 'string' ? safeParse(req.body) : req.body;
  const message = body && typeof body.message === 'string' ? body.message.trim() : '';
  if (!message) return res.status(400).json({ error: 'Send a message.' });
  if (message.length > MAX_MESSAGE) return res.status(413).json({ error: `Keep it under ${MAX_MESSAGE} characters.` });
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({ reply: PLACEHOLDER });
}

function safeParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
