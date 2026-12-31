import React, { useEffect, useRef, useState } from 'react';
import styled, { keyframes } from 'styled-components';
import { DISPLAY } from '../fonts';

// The chat shown at the twin pavilion's open front. Messages are kept by the
// page, so walking away and back picks the conversation up where it was.

const rise = keyframes`from { opacity: 0; transform: translate(-50%, 8px); } to { opacity: 1; transform: translate(-50%, 0); }`;
const blink = keyframes`0%, 80%, 100% { opacity: 0.25; } 40% { opacity: 1; }`;

const Card = styled.div`
  position: absolute;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  width: min(94vw, 460px);
  box-sizing: border-box;
  padding: 16px 18px 14px;
  border-radius: 16px;
  background: rgba(22, 18, 44, 0.86);
  border: 1px solid rgba(127, 220, 255, 0.45);
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.4), 0 0 30px rgba(127, 220, 255, 0.12);
  backdrop-filter: blur(8px);
  animation: ${rise} 260ms ease-out;
  .label {
    font: 700 11px 'Muli', sans-serif;
    letter-spacing: 0.14em;
    color: #9fe6ff;
  }
  h2 {
    margin: 4px 0 0;
    font: 400 21px/1.3 ${DISPLAY};
    color: #f4ead8;
  }
  .intro {
    margin: 4px 0 0;
    color: #c9bfe8;
    font: italic 15px Georgia, serif;
  }
`;

const Log = styled.div`
  margin-top: 12px;
  max-height: min(34vh, 260px);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  touch-action: pan-y;
  &:empty { display: none; }
`;

const Bubble = styled.div`
  max-width: 85%;
  padding: 8px 12px;
  border-radius: 14px;
  font: 15px/1.45 'Muli', sans-serif;
  user-select: text;
  -webkit-user-select: text;
  ${(p) =>
    p.$from === 'you'
      ? 'align-self: flex-end; background: #790ECB; color: #fff; border-bottom-right-radius: 4px;'
      : 'align-self: flex-start; background: rgba(255, 255, 255, 0.08); color: #f4ead8; border: 1px solid rgba(127, 220, 255, 0.25); border-bottom-left-radius: 4px;'}
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  a { color: #9fe6ff; }
  span { animation: ${blink} 1.2s infinite; }
  span:nth-child(2) { animation-delay: 0.2s; }
  span:nth-child(3) { animation-delay: 0.4s; }
`;

const Note = styled.p`
  margin: 10px 0 0;
  text-align: center;
  color: #c9bfe8;
  font: 12px/1.4 'Muli', sans-serif;
`;

const Suggestions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
  button {
    font: 600 13px 'Muli', sans-serif;
    color: #e6f8ff;
    background: transparent;
    border: 1px solid rgba(127, 220, 255, 0.4);
    border-radius: 999px;
    padding: 5px 11px;
    cursor: pointer;
  }
  button:hover { background: rgba(127, 220, 255, 0.12); }
`;

const Form = styled.form`
  display: flex;
  gap: 8px;
  margin-top: 12px;
  input {
    flex: 1;
    min-width: 0;
    padding: 10px 14px;
    border-radius: 999px;
    border: 1px solid rgba(127, 220, 255, 0.4);
    background: rgba(0, 0, 0, 0.25);
    color: #fff;
    font: 15px 'Muli', sans-serif;
    user-select: text;
    -webkit-user-select: text;
    outline: none;
  }
  input:focus { border-color: #7fdcff; }
  input::placeholder { color: rgba(255, 255, 255, 0.5); }
  button {
    flex: none;
    padding: 0 16px;
    border-radius: 999px;
    border: 0;
    background: #7fdcff;
    color: #15122a;
    font: 800 14px 'Muli', sans-serif;
    cursor: pointer;
  }
  button:disabled { opacity: 0.5; cursor: default; }
`;

const SUGGESTIONS = ['What are you building right now?', 'Tell me about Car Lanes', 'How can I reach you?'];

// the twin writes plain text; its web addresses become links
const withLinks = (text) =>
  text.split(/(https?:\/\/[^\s<>()]*[^\s<>().,!?;:'"])/).map((part, i) =>
    i % 2 ? (
      <a key={i} href={part} target="_blank" rel="noopener noreferrer">
        {part.replace(/^https?:\/\/(www\.)?|\/$/g, '')}
      </a>
    ) : (
      part
    )
  );

export default function TwinChat({ messages, pending, onSend, inputRef }) {
  const [text, setText] = useState('');
  const log = useRef();

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, pending]);

  const send = (value) => {
    const message = value.trim();
    if (!message || pending) return;
    onSend(message);
    setText('');
  };

  return (
    <Card>
      <div className="label">COME SAY HELLO</div>
      <h2>Satya&apos;s Digital Twin</h2>
      <p className="intro">Ask a question about my work, or just say hello.</p>
      <Log ref={log} aria-live="polite" aria-busy={pending}>
        {messages.map((m, i) => (
          <Bubble key={i} $from={m.from}>
            {m.from === 'twin' ? withLinks(m.text) : m.text}
          </Bubble>
        ))}
        {pending && messages[messages.length - 1]?.from === 'you' && (
          <Bubble $from="twin" aria-label="The twin is typing">
            <span>●</span> <span>●</span> <span>●</span>
          </Bubble>
        )}
      </Log>
      {messages.length === 0 && (
        <Suggestions>
          {SUGGESTIONS.map((s) => (
            <button key={s} type="button" onClick={() => send(s)}>
              {s}
            </button>
          ))}
        </Suggestions>
      )}
      <Form
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
      >
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ask my twin something…"
          maxLength={1000}
          aria-label="Message to the digital twin"
          enterKeyHint="send"
        />
        <button type="submit" disabled={!text.trim() || pending}>
          Send
        </button>
      </Form>
      <Note>I&apos;m an AI and can get things wrong. Please don&apos;t share anything private.</Note>
    </Card>
  );
}
