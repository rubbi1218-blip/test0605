'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

const EXAMPLES = ['포기하지 마라', '오늘이 시작이다', '두려움을 이겨라', '성공의 습관'];

export default function HomePage() {
  const router = useRouter();
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      setError('주제를 입력해주세요');
      return;
    }
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? '오류가 발생했습니다');
      router.push(`/result/${data.jobId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : '오류가 발생했습니다');
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6"
      style={{ backgroundColor: '#0a0a0a' }}>
      <p style={{ color: '#FFD700', fontSize: 11, letterSpacing: 6, marginBottom: 8, opacity: 0.7 }}>
        MOTIVATION AI
      </p>
      <h1 style={{ color: 'white', fontSize: 28, fontWeight: 900, letterSpacing: 2, margin: '0 0 8px' }}>
        동기부여 영상 생성기
      </h1>
      <p style={{ color: 'rgba(255,255,255,0.35)', fontSize: 13, marginBottom: 36 }}>
        주제를 입력하면 AI가 55초 쇼츠 영상을 만들어드립니다
      </p>

      <form onSubmit={handleSubmit} style={{ width: '100%', maxWidth: 480 }}>
        <input
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="주제를 입력하세요 (예: 실패를 두려워하지 마라)"
          style={{
            width: '100%',
            background: 'rgba(255,255,255,0.07)',
            border: '1px solid rgba(255,215,0,0.3)',
            color: 'white',
            borderRadius: 8,
            padding: '14px 16px',
            fontSize: 14,
            marginBottom: 12,
          }}
        />

        {error && (
          <p style={{ color: '#ff6b6b', fontSize: 12, marginBottom: 12 }}>{error}</p>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{
            width: '100%',
            background: loading ? 'rgba(255,215,0,0.5)' : '#FFD700',
            color: '#000',
            fontWeight: 900,
            fontSize: 15,
            letterSpacing: 2,
            textTransform: 'uppercase',
            border: 'none',
            borderRadius: 8,
            padding: 14,
            cursor: loading ? 'not-allowed' : 'pointer',
          }}
        >
          {loading ? '생성 요청 중...' : '영상 생성하기 →'}
        </button>
      </form>

      <div style={{ display: 'flex', gap: 8, marginTop: 20, flexWrap: 'wrap', justifyContent: 'center' }}>
        {EXAMPLES.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTopic(t)}
            style={{
              background: 'rgba(255,215,0,0.1)',
              border: '1px solid rgba(255,215,0,0.25)',
              color: 'rgba(255,215,0,0.7)',
              padding: '4px 12px',
              borderRadius: 20,
              fontSize: 11,
              cursor: 'pointer',
            }}
          >
            {t}
          </button>
        ))}
      </div>
    </main>
  );
}
