import React from 'react';
import styled, { keyframes } from 'styled-components';
import { CHANTS } from './chants';
import { DISPLAY } from '../fonts';

// The reading panel shown while you sit on the zen lawn: four chants to switch
// between, the selected one's text, and what's playing. On a desktop it sits
// on the right; on a phone it's a sheet along the bottom.

const settle = keyframes`from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; }`;

const Panel = styled.aside`
  position: absolute;
  top: 78px;
  right: 22px;
  width: min(400px, 40vw);
  max-height: calc(100% - 120px);
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  border-radius: 16px;
  background: rgba(22, 20, 30, 0.72);
  border: 1px solid rgba(232, 201, 160, 0.35);
  box-shadow: 0 12px 48px rgba(0, 0, 0, 0.35);
  backdrop-filter: blur(10px);
  animation: ${settle} 700ms ease-out;
  overflow: hidden;
  @media (max-width: 720px) {
    top: auto;
    left: 10px;
    right: 10px;
    bottom: 10px;
    width: auto;
    max-height: 54%;
  }
`;

const Label = styled.div`
  padding: 16px 20px 0;
  font: 700 11px 'Muli', sans-serif;
  letter-spacing: 0.14em;
  color: #e8c9a0;
`;

const Tabs = styled.div`
  display: flex;
  gap: 6px;
  padding: 10px 16px 12px;
  border-bottom: 1px solid rgba(232, 201, 160, 0.18);
  overflow-x: auto;
  button {
    flex: none;
    font: 700 13px 'Muli', sans-serif;
    color: #f4ead8;
    background: transparent;
    border: 1px solid rgba(232, 201, 160, 0.35);
    border-radius: 999px;
    padding: 6px 13px;
    cursor: pointer;
  }
  button[aria-pressed='true'] {
    background: #f4ead8;
    color: #2a1d16;
    border-color: #f4ead8;
  }
  button:focus-visible { outline: 2px solid #ffb85c; outline-offset: 2px; }
`;

const Reading = styled.div`
  padding: 18px 22px 8px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-y;
  h2 {
    margin: 0;
    font: 400 23px/1.25 ${DISPLAY};
    color: #f4ead8;
  }
  small {
    display: block;
    margin-top: 4px;
    font: 600 12px 'Muli', sans-serif;
    color: rgba(232, 201, 160, 0.85);
  }
  .original {
    margin: 16px 0 0;
    font: italic 16px/1.6 Georgia, 'Times New Roman', serif;
    color: #ffd9a0;
  }
  .translation {
    margin: 14px 0 0;
    font: 17px/1.65 Georgia, 'Times New Roman', serif;
    color: #f4ead8;
  }
  p { margin: 0 0 6px; }
`;

const Footer = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px 14px 22px;
  border-top: 1px solid rgba(232, 201, 160, 0.18);
  .playing {
    flex: 1;
    min-width: 0;
    font: 600 12px 'Muli', sans-serif;
    color: rgba(244, 234, 216, 0.75);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  button {
    flex: none;
    font: 700 13px 'Muli', sans-serif;
    color: #fff;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(232, 201, 160, 0.4);
    border-radius: 999px;
    padding: 7px 13px;
    cursor: pointer;
  }
  button:hover { background: rgba(255, 255, 255, 0.16); }
  kbd {
    margin-left: 6px;
    font: 700 11px 'Muli', sans-serif;
    opacity: 0.7;
  }
`;

export default function ChantPanel({ chantId, onSelect, onStand, muted, onToggleMute, touch }) {
  const chant = CHANTS.find((c) => c.id === chantId) || CHANTS[0];
  return (
    <Panel aria-label="Chants">
      <Label>SITTING ON THE ZEN LAWN</Label>
      <Tabs role="toolbar" aria-label="Choose a chant">
        {CHANTS.map((c, i) => (
          <button key={c.id} aria-pressed={c.id === chant.id} onClick={() => onSelect(c.id)} title={touch ? undefined : `Key ${i + 1}`}>
            {c.tab}
          </button>
        ))}
      </Tabs>
      <Reading key={chant.id}>
        <h2>{chant.title}</h2>
        <small>{chant.source}</small>
        {chant.original.length > 0 && (
          <div className="original" lang={chant.id === 'gita' ? 'sa-Latn' : 'pi-Latn'}>
            {chant.original.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        )}
        <div className="translation">
          {chant.translation.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      </Reading>
      <Footer>
        <span className="playing">♪ {muted ? 'Music off' : chant.music}</span>
        <button onClick={onToggleMute} aria-pressed={muted}>
          {muted ? 'Music on' : 'Mute'}
        </button>
        <button onClick={onStand}>
          Stand up{!touch && <kbd>Esc</kbd>}
        </button>
      </Footer>
    </Panel>
  );
}
