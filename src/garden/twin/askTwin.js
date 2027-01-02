// Asks the digital twin a question and hands back the answer as it is written:
// onText gets everything said so far each time more arrives. Resolves to
// { text, failed }; when it failed, text is a sentence to show the visitor.

export const TWIN_UNAVAILABLE =
  "I can't answer right now. You can reach Satya on LinkedIn: https://www.linkedin.com/in/satyavratgaur/";

const failure = (text) => ({ text: typeof text === 'string' && text ? text : TWIN_UNAVAILABLE, failed: true });

export async function askTwin(message, history, onText) {
  try {
    const res = await fetch('/api/twin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        // the twin's apologies aren't part of the conversation
        history: history.filter((m) => !m.failed).slice(-12).map(({ from, text }) => ({ from, text })),
      }),
    });
    const type = res.headers.get('content-type') || '';
    if (type.includes('application/json')) return failure((await res.json()).error);
    // anything else isn't the twin (the local dev server has no /api)
    if (!res.ok || !type.includes('application/x-ndjson')) return failure();

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let text = '';
    let rest = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return failure(); // cut off before the twin said it had finished
      rest += decoder.decode(value, { stream: true });
      const lines = rest.split('\n');
      rest = lines.pop();
      for (const line of lines) {
        const part = JSON.parse(line);
        if (part.error) return failure(part.error);
        if (part.done) return { text, failed: false };
        text += part.text;
        onText(text);
      }
    }
  } catch {
    return failure();
  }
}
