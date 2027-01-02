// The digital twin's endpoint, called by the chat in the garden's twin
// pavilion. It asks Claude, with the facts and rules in server/twin/, and
// streams the answer back as it is written. Nothing said here is stored or
// logged by this site.
//
// POST /api/twin  { message: string, history?: [{ from: 'you' | 'twin', text }] }
//   -> 200, one JSON object per line:
//        { "text": "..." }     the next piece of the answer
//        { "done": true }      the answer is complete
//        { "error": "..." }    show this instead of what came so far
//   -> 4xx / 503 { error: string }, a sentence fit to show the visitor
//
// Needs ANTHROPIC_API_KEY, set in Vercel's environment variables.

import Anthropic from '@anthropic-ai/sdk';
import { SYSTEM_PROMPT } from '../server/twin/prompt.js';
import { createLimiter } from '../server/twin/limits.js';

const MODEL = 'claude-sonnet-5-6';
const MAX_MESSAGE = 1000;
const MAX_HISTORY = 12;
const MAX_HISTORY_TEXT = 2000;
// Room for a short answer and the thinking before it; also bounds what a
// single question can cost.
const MAX_TOKENS = 2000;

const LINKEDIN = 'https://www.linkedin.com/in/satyavratgaur/';
const UNAVAILABLE = `I can't answer right now. You can reach Satya on LinkedIn: ${LINKEDIN}`;
const TOO_MANY = `That's a lot of questions! Give me a little while, or message Satya on LinkedIn: ${LINKEDIN}`;
const DECLINED = "I can't help with that one. Ask me about my projects or experience instead.";

const allow = createLimiter();

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Use POST.' });
  }
  // only this site's own pages may spend this site's budget
  if (!isSameSite(req)) return res.status(403).json({ error: UNAVAILABLE });

  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch {
    body = null;
  }
  const message = typeof body?.message === 'string' ? body.message.trim() : '';
  if (!message) return res.status(400).json({ error: 'Send a message.' });
  if (message.length > MAX_MESSAGE) return res.status(413).json({ error: `Keep it under ${MAX_MESSAGE} characters.` });
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error('twin: ANTHROPIC_API_KEY is not set');
    return res.status(503).json({ error: UNAVAILABLE });
  }
  if (!allow(visitorOf(req))) return res.status(429).json({ error: TOO_MANY });

  const client = new Anthropic({ timeout: 30_000, maxRetries: 1 });
  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    output_config: { effort: 'low' },
    // the facts are the same for everyone, so repeat reads of them are cheap
    system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
    messages: [...toMessages(body.history), { role: 'user', content: message }],
    // if a safety filter wrongly stops a harmless question, another model answers
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
  });
  // the visitor left: stop writing (and paying for) the answer
  res.on('close', () => {
    if (!res.writableEnded) stream.abort();
  });

  const send = (line) => {
    if (!res.headersSent) {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    }
    res.write(`${JSON.stringify(line)}\n`);
  };

  try {
    let said = false;
    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        said = true;
        send({ text: event.delta.text });
      }
    }
    const { stop_reason: stopReason } = await stream.finalMessage();
    if (stopReason === 'refusal') send({ error: DECLINED });
    else if (!said) send({ error: UNAVAILABLE });
    else send({ done: true });
    return res.end();
  } catch (error) {
    if (error instanceof Anthropic.APIUserAbortError) return res.end();
    // what went wrong, never what was asked
    if (error instanceof Anthropic.APIError) console.error('twin: Claude API error', error.status, error.name);
    else console.error('twin: failed', error?.name);
    if (!res.headersSent) return res.status(503).json({ error: UNAVAILABLE });
    send({ error: UNAVAILABLE });
    return res.end();
  }
}

function isSameSite(req) {
  try {
    return new URL(req.headers.origin).host === (req.headers['x-forwarded-host'] || req.headers.host);
  } catch {
    return false;
  }
}

// Vercel sets this header itself, so a visitor can't make up an address.
function visitorOf(req) {
  return req.headers['x-real-ip'] || req.socket?.remoteAddress || 'unknown';
}

// The chat so far, as the page sent it: recent turns only, starting with one
// of the visitor's.
function toMessages(history) {
  if (!Array.isArray(history)) return [];
  const turns = history
    .filter((m) => (m?.from === 'you' || m?.from === 'twin') && typeof m.text === 'string' && m.text.trim())
    .slice(-MAX_HISTORY)
    .map((m) => ({ role: m.from === 'you' ? 'user' : 'assistant', content: m.text.trim().slice(0, MAX_HISTORY_TEXT) }));
  const first = turns.findIndex((t) => t.role === 'user');
  return first < 0 ? [] : turns.slice(first);
}
