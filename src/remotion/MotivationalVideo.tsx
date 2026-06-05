import React from 'react';
import { AbsoluteFill, Audio, Sequence } from 'remotion';
import { IntroScene } from './scenes/IntroScene';
import { QuoteScene } from './scenes/QuoteScene';
import { OutroScene } from './scenes/OutroScene';
import type { Script } from '../types';

const FPS = 30;
const INTRO_FRAMES = 5 * FPS;
const QUOTE_FRAMES = 15 * FPS;
const OUTRO_FRAMES = 5 * FPS;

interface Props {
  script: Script;
  narrationPaths: string[];
  bgmPath: string;
}

export const MotivationalVideo: React.FC<Props> = ({
  script,
  narrationPaths,
  bgmPath,
}) => (
  <AbsoluteFill style={{ backgroundColor: '#0a0a0a' }}>
    {bgmPath ? <Audio src={bgmPath} volume={0.3} /> : null}

    <Sequence durationInFrames={INTRO_FRAMES}>
      <IntroScene topic={script.topic} />
    </Sequence>

    {script.quotes.map((quote, i) => (
      <Sequence
        key={i}
        from={INTRO_FRAMES + i * QUOTE_FRAMES}
        durationInFrames={QUOTE_FRAMES}
      >
        <QuoteScene quote={quote} narrationPath={narrationPaths[i]} />
      </Sequence>
    ))}

    <Sequence
      from={INTRO_FRAMES + 3 * QUOTE_FRAMES}
      durationInFrames={OUTRO_FRAMES}
    >
      <OutroScene />
    </Sequence>
  </AbsoluteFill>
);
