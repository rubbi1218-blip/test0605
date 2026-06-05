import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

export const OutroScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const opacity = spring({ frame, fps, config: { damping: 20 } });
  const fadeOut = interpolate(
    frame,
    [durationInFrames - 15, durationInFrames],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const channelName = process.env.NEXT_PUBLIC_CHANNEL_NAME ?? '';

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#0a0a0a',
        justifyContent: 'center',
        alignItems: 'center',
        flexDirection: 'column',
        gap: 16,
      }}
    >
      <div
        style={{
          opacity: opacity * fadeOut,
          textAlign: 'center',
          fontFamily: 'sans-serif',
        }}
      >
        {channelName ? (
          <div
            style={{
              color: '#FFD700',
              fontSize: 30,
              fontWeight: 700,
              letterSpacing: 2,
              marginBottom: 16,
              textShadow: '0 0 20px rgba(255,215,0,0.4)',
            }}
          >
            {channelName}
          </div>
        ) : null}
        <div
          style={{
            color: 'rgba(255,255,255,0.6)',
            fontSize: 22,
            letterSpacing: 4,
          }}
        >
          구독과 좋아요
        </div>
        <div
          style={{
            width: 32,
            height: 2,
            backgroundColor: 'rgba(255,215,0,0.4)',
            margin: '16px auto 0',
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
