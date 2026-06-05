'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { JobStatus } from '@/types';

const STEP_ORDER: JobStatus[] = ['generating_script', 'generating_tts', 'rendering', 'completed'];

const STEPS: { key: JobStatus; label: string }[] = [
  { key: 'generating_script', label: '스크립트 생성' },
  { key: 'generating_tts', label: '나레이션 생성' },
  { key: 'rendering', label: '영상 렌더링' },
];

const STATUS_MSG: Partial<Record<JobStatus, string>> = {
  pending: '준비 중...',
  generating_script: 'AI가 스크립트를 작성하고 있습니다...',
  generating_tts: '나레이션 음성을 생성하고 있습니다...',
  rendering: '영상을 렌더링하고 있습니다 (1~3분 소요)...',
  completed: '완성!',
  failed: '오류가 발생했습니다',
};

export default function ResultPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [status, setStatus] = useState<JobStatus>('pending');
  const [error, setError] = useState('');

  useEffect(() => {
    const es = new EventSource(`/api/status/${params.id}`);
    es.onmessage = (e) => {
      const data = JSON.parse(e.data);
      setStatus(data.status);
      if (data.error) setError(data.error);
    };
    es.onerror = () => es.close();
    return () => es.close();
  }, [params.id]);

  const currentIdx = STEP_ORDER.indexOf(status);
  const isCompleted = status === 'completed';
  const isFailed = status === 'failed';

  return (
    <main
      className="min-h-screen flex flex-col items-center justify-center px-6"
      style={{ backgroundColor: '#0a0a0a' }}
    >
      {!isCompleted && !isFailed ? (
        <>
          <div
            style={{
              width: 44, height: 44,
              border: '3px solid rgba(255,215,0,0.15)',
              borderTopColor: '#FFD700',
              borderRadius: '50%',
              marginBottom: 20,
              animation: 'spin 1s linear infinite',
            }}
          />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

          <p style={{ color: 'white', fontWeight: 700, fontSize: 15, marginBottom: 28 }}>
            {STATUS_MSG[status]}
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: 260 }}>
            {STEPS.map((step) => {
              const stepIdx = STEP_ORDER.indexOf(step.key);
              const done = currentIdx > stepIdx;
              const active = currentIdx === stepIdx;
              return (
                <div key={step.key} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
                  <span style={{ color: done ? '#22c55e' : active ? '#FFD700' : 'rgba(255,255,255,0.2)', fontSize: 16 }}>
                    {done ? '✓' : active ? '⟳' : '○'}
                  </span>
                  <span style={{ color: done || active ? 'white' : 'rgba(255,255,255,0.3)' }}>
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      ) : isFailed ? (
        <>
          <div style={{ color: '#ff6b6b', fontSize: 36, marginBottom: 14 }}>✕</div>
          <p style={{ color: 'white', fontSize: 16, marginBottom: 6 }}>오류가 발생했습니다</p>
          <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: 12, marginBottom: 24 }}>{error}</p>
          <button
            onClick={() => router.push('/')}
            style={{
              background: '#FFD700', color: '#000', fontWeight: 900, fontSize: 13,
              border: 'none', borderRadius: 6, padding: '10px 20px', cursor: 'pointer',
            }}
          >
            다시 시도하기
          </button>
        </>
      ) : (
        <>
          <div style={{ color: '#22c55e', fontSize: 44, marginBottom: 14 }}>✓</div>
          <p style={{ color: 'white', fontWeight: 700, fontSize: 20, marginBottom: 24 }}>
            영상이 완성됐습니다!
          </p>
          <a
            href={`/api/download/${params.id}`}
            style={{
              background: '#FFD700', color: '#000', fontWeight: 900, fontSize: 14,
              textDecoration: 'none', borderRadius: 8, padding: '12px 28px',
              marginBottom: 14, display: 'inline-block',
            }}
          >
            ↓ MP4 다운로드
          </a>
          <button
            onClick={() => router.push('/')}
            style={{
              background: 'transparent', color: 'rgba(255,215,0,0.6)',
              border: 'none', fontSize: 12, cursor: 'pointer',
            }}
          >
            + 새 영상 만들기
          </button>
        </>
      )}
    </main>
  );
}
