import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

interface Props {
  topic: string;
}

export const IntroScene: React.FC<Props> = ({ topic }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const opacity = spring({ frame, fps, config: { damping: 20, stiffness: 80 } });
  const scale = interpolate(frame, [0, 30], [0.85, 1], {
    extrapolateRight: 'clamp',
  });
  const glowOpacity = interpolate(frame, [0, 60], [0, 0.6], {
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#0a0a0a',
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <div
        style={{
          position: 'absolute',
          width: 400,
          height: 400,
          borderRadius: '50%',
          background: `radial-gradient(circle, rgba(255,215,0,${glowOpacity}) 0%, transparent 70%)`,
        }}
      />

      <div
        style={{
          opacity,
          transform: `scale(${scale})`,
          textAlign: 'center',
          padding: '0 60px',
          zIndex: 1,
        }}
      >
        <div
          style={{
            color: 'rgba(255,215,0,0.6)',
            fontSize: 18,
            letterSpacing: 8,
            textTransform: 'uppercase',
            marginBottom: 16,
            fontFamily: 'sans-serif',
          }}
        >
          MOTIVATION
        </div>
        <div
          style={{
            color: '#FFD700',
            fontSize: 52,
            fontWeight: 900,
            letterSpacing: 4,
            lineHeight: 1.2,
            textShadow: '0 0 40px rgba(255,215,0,0.5)',
            fontFamily: 'sans-serif',
          }}
        >
          {topic}
        </div>
      </div>
    </AbsoluteFill>
  );
};
