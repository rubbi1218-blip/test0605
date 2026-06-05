import React from 'react';
import {
  AbsoluteFill,
  Audio,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type { Quote } from '../../types';

interface Props {
  quote: Quote;
  narrationPath?: string;
}

export const QuoteScene: React.FC<Props> = ({ quote, narrationPath }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const textOpacity = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 60 },
  });
  const translateY = interpolate(frame, [0, 20], [40, 0], {
    extrapolateRight: 'clamp',
  });
  const fadeOut = interpolate(
    frame,
    [durationInFrames - 15, durationInFrames],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#0a0a0a',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '0 64px',
      }}
    >
      {narrationPath ? <Audio src={narrationPath} /> : null}

      <div
        style={{
          position: 'absolute',
          width: 600,
          height: 600,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(255,215,0,0.04) 0%, transparent 70%)',
        }}
      />

      <div
        style={{
          opacity: textOpacity * fadeOut,
          transform: `translateY(${translateY}px)`,
          textAlign: 'center',
          zIndex: 1,
        }}
      >
        <div
          style={{
            color: '#FFD700',
            fontSize: 72,
            fontWeight: 900,
            letterSpacing: 4,
            lineHeight: 1.3,
            textShadow: '0 0 60px rgba(255,215,0,0.3)',
            fontFamily: 'sans-serif',
          }}
        >
          {quote.text}
        </div>
        <div
          style={{
            width: 48,
            height: 3,
            backgroundColor: '#FFD700',
            margin: '28px auto 0',
            opacity: 0.5,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
