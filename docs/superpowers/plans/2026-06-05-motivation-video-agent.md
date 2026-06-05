# Motivation Video Agent Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 한국어 주제를 입력하면 Claude가 스크립트를 생성하고 Google TTS로 나레이션을 만들어 Remotion이 시네마틱 다크 스타일의 9:16 쇼츠 영상(55초)을 렌더링하는 Next.js 웹 앱을 구축한다.

**Architecture:** Next.js 14 App Router 단일 앱. `src/lib/`의 서비스 함수(claude, tts, renderer, jobStore)가 API Routes에서 호출된다. Remotion은 `src/remotion/`에 독립된 컴포지션으로 존재하며, `@remotion/bundler`와 `@remotion/renderer`가 서버에서 MP4를 생성한다. 작업 상태는 인메모리 Map으로 관리하며 SSE로 클라이언트에 스트리밍된다.

**Tech Stack:** Next.js 14, Remotion 4, TypeScript, Tailwind CSS, @anthropic-ai/sdk, Google Cloud TTS REST API, Jest

---

## 파일 맵

```
src/
  types.ts                         공유 타입 (Script, Quote, Job, JobStatus)
  lib/
    jobStore.ts                    인메모리 Job 상태 Map
    claude.ts                      Claude API 스크립트 생성 (3회 재시도)
    tts.ts                         Google TTS REST API 나레이션 생성
    renderer.ts                    Remotion renderMedia 래퍼
    __tests__/
      jobStore.test.ts
      claude.test.ts
      tts.test.ts
      renderer.test.ts
  remotion/
    Root.tsx                       registerRoot + Composition 선언
    MotivationalVideo.tsx          메인 컴포지션 (Sequence 조립)
    scenes/
      IntroScene.tsx               주제 텍스트 spring 등장 (5초)
      QuoteScene.tsx               명언 + 나레이션 (15초, 재사용)
      OutroScene.tsx               구독 유도 텍스트 (5초)
  app/
    page.tsx                       홈 (주제 입력 폼)
    result/[id]/page.tsx           진행 상태 + 다운로드
    api/
      generate/route.ts            POST: 파이프라인 실행 → jobId 반환
      status/[id]/route.ts         GET: SSE 진행상태 스트리밍
      download/[id]/route.ts       GET: MP4 파일 다운로드
public/bgm/                        BGM mp3 파일 풀 (epic.mp3, calm.mp3, uplifting.mp3)
tmp/renders/                       렌더 출력 (gitignore)
.env.local                         API 키
```

---

## Task 1: 프로젝트 초기화

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `tailwind.config.ts`, `jest.config.ts`
- Create: `src/app/layout.tsx`, `src/app/globals.css`

- [ ] **Step 1: Next.js 앱 생성**

```bash
cd E:/테스트프로젝트_2_0605
npx create-next-app@latest . --typescript --tailwind --app --no-src-dir --import-alias "@/*" --yes
```

실행 후 `package.json`이 생성되고 `node_modules/`가 채워지는 것을 확인.

- [ ] **Step 2: src 디렉터리로 이동**

`create-next-app`이 src 없이 생성했다면 수동으로 이동:
```bash
mkdir -p src/app && mv app/* src/app/ 2>/dev/null; mv components 2>/dev/null src/ ; true
```

`next.config.ts`가 있는지 확인. 없으면 `next.config.js`를 `next.config.ts`로 복사.

- [ ] **Step 3: Remotion 및 핵심 의존성 설치**

```bash
npm install remotion @remotion/bundler @remotion/renderer @remotion/player
npm install @anthropic-ai/sdk
```

- [ ] **Step 4: 개발/테스트 의존성 설치**

```bash
npm install -D jest jest-environment-node @types/jest ts-jest
```

- [ ] **Step 5: Jest 설정**

`jest.config.ts` 생성:
```typescript
import type { Config } from 'jest';
import nextJest from 'next/jest.js';

const createJestConfig = nextJest({ dir: './' });

const config: Config = {
  testEnvironment: 'node',
  testMatch: ['**/__tests__/**/*.test.ts'],
};

export default createJestConfig(config);
```

- [ ] **Step 6: 디렉터리 구조 생성**

```bash
mkdir -p src/lib/__tests__ src/remotion/scenes "src/app/result/[id]" src/app/api/generate "src/app/api/status/[id]" "src/app/api/download/[id]" public/bgm tmp/renders
```

- [ ] **Step 7: .gitignore 확인 및 추가**

`.gitignore`에 다음이 포함되어 있는지 확인하고 없으면 추가:
```
tmp/
.env.local
.superpowers/
```

- [ ] **Step 8: ffmpeg 설치 확인**

```bash
ffmpeg -version
```

없으면: Windows는 `winget install ffmpeg` 또는 scoop으로 설치. Remotion 렌더링에 필수.

- [ ] **Step 9: 개발 서버 실행 확인**

```bash
npm run dev
```

`http://localhost:3000`에서 Next.js 기본 페이지가 열리면 성공.

- [ ] **Step 10: 커밋**

```bash
git add -A
git commit -m "feat: initialize Next.js project with Remotion and dependencies"
```

---

## Task 2: 공유 타입 정의

**Files:**
- Create: `src/types.ts`

- [ ] **Step 1: 타입 파일 작성**

`src/types.ts`:
```typescript
export interface Quote {
  text: string;
  narration: string;
}

export type BgmMood = 'epic' | 'calm' | 'uplifting';

export interface Script {
  topic: string;
  quotes: Quote[];
  bgmMood: BgmMood;
}

export type JobStatus =
  | 'pending'
  | 'generating_script'
  | 'generating_tts'
  | 'rendering'
  | 'completed'
  | 'failed';

export interface Job {
  id: string;
  status: JobStatus;
  topic: string;
  progress: number;
  script?: Script;
  narrationPaths?: string[];
  outputPath?: string;
  error?: string;
  createdAt: number;
}
```

- [ ] **Step 2: 타입 컴파일 확인**

```bash
npx tsc --noEmit
```

Expected: 오류 없음

- [ ] **Step 3: 커밋**

```bash
git add src/types.ts
git commit -m "feat: add shared TypeScript types"
```

---

## Task 3: Job Store (TDD)

**Files:**
- Create: `src/lib/__tests__/jobStore.test.ts`
- Create: `src/lib/jobStore.ts`

- [ ] **Step 1: 테스트 파일 작성**

`src/lib/__tests__/jobStore.test.ts`:
```typescript
import { createJob, getJob, updateJob } from '../jobStore';

describe('jobStore', () => {
  it('creates a job with pending status', () => {
    const job = createJob('테스트 주제');
    expect(job.status).toBe('pending');
    expect(job.topic).toBe('테스트 주제');
    expect(job.progress).toBe(0);
    expect(typeof job.id).toBe('string');
    expect(job.id.length).toBeGreaterThan(0);
  });

  it('retrieves a job by id', () => {
    const job = createJob('검색 테스트');
    const found = getJob(job.id);
    expect(found).toEqual(job);
  });

  it('returns undefined for non-existent job', () => {
    expect(getJob('non-existent-id')).toBeUndefined();
  });

  it('updates job status and progress', () => {
    const job = createJob('업데이트 테스트');
    const updated = updateJob(job.id, { status: 'rendering', progress: 50 });
    expect(updated?.status).toBe('rendering');
    expect(updated?.progress).toBe(50);
    expect(getJob(job.id)?.status).toBe('rendering');
  });

  it('returns undefined when updating non-existent job', () => {
    const result = updateJob('no-such-id', { progress: 100 });
    expect(result).toBeUndefined();
  });
});
```

- [ ] **Step 2: 테스트 실패 확인**

```bash
npx jest src/lib/__tests__/jobStore.test.ts
```

Expected: FAIL — `Cannot find module '../jobStore'`

- [ ] **Step 3: jobStore 구현**

`src/lib/jobStore.ts`:
```typescript
import { randomUUID } from 'crypto';
import type { Job, JobStatus } from '@/types';

const jobs = new Map<string, Job>();

export function createJob(topic: string): Job {
  const job: Job = {
    id: randomUUID(),
    status: 'pending',
    topic,
    progress: 0,
    createdAt: Date.now(),
  };
  jobs.set(job.id, job);
  return job;
}

export function getJob(id: string): Job | undefined {
  return jobs.get(id);
}

export function updateJob(id: string, updates: Partial<Job>): Job | undefined {
  const job = jobs.get(id);
  if (!job) return undefined;
  const updated = { ...job, ...updates };
  jobs.set(id, updated);
  return updated;
}
```

- [ ] **Step 4: 테스트 통과 확인**

```bash
npx jest src/lib/__tests__/jobStore.test.ts
```

Expected: PASS (5 tests)

- [ ] **Step 5: 커밋**

```bash
git add src/lib/jobStore.ts src/lib/__tests__/jobStore.test.ts
git commit -m "feat: add in-memory job store with TDD"
```

---

## Task 4: Claude 스크립트 생성 (TDD)

**Files:**
- Create: `src/lib/__tests__/claude.test.ts`
- Create: `src/lib/claude.ts`

- [ ] **Step 1: 테스트 작성**

`src/lib/__tests__/claude.test.ts`:
```typescript
import { generateScript } from '../claude';

const mockCreate = jest.fn();

jest.mock('@anthropic-ai/sdk', () => ({
  default: jest.fn().mockImplementation(() => ({
    messages: { create: mockCreate },
  })),
}));

const validScriptJson = JSON.stringify({
  topic: '테스트 주제',
  quotes: [
    { text: '명언 1', narration: '나레이션 1' },
    { text: '명언 2', narration: '나레이션 2' },
    { text: '명언 3', narration: '나레이션 3' },
  ],
  bgmMood: 'epic',
});

describe('generateScript', () => {
  beforeEach(() => {
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: validScriptJson }],
    });
  });

  it('returns a valid Script object', async () => {
    const script = await generateScript('테스트 주제');
    expect(script.topic).toBe('테스트 주제');
    expect(script.quotes).toHaveLength(3);
    expect(script.quotes[0]).toHaveProperty('text');
    expect(script.quotes[0]).toHaveProperty('narration');
    expect(['epic', 'calm', 'uplifting']).toContain(script.bgmMood);
  });

  it('extracts JSON when wrapped in markdown code block', async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: `\`\`\`json\n${validScriptJson}\n\`\`\`` }],
    });
    const script = await generateScript('주제');
    expect(script.quotes).toHaveLength(3);
  });

  it('throws when response contains no JSON', async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: '죄송합니다, 처리할 수 없습니다.' }],
    });
    await expect(generateScript('주제')).rejects.toThrow('Failed to parse script JSON');
  });

  it('retries on failure and throws after 3 attempts', async () => {
    mockCreate.mockRejectedValue(new Error('rate limit'));
    await expect(generateScript('주제')).rejects.toThrow('rate limit');
    expect(mockCreate).toHaveBeenCalledTimes(3);
  });
});
```

- [ ] **Step 2: 테스트 실패 확인**

```bash
npx jest src/lib/__tests__/claude.test.ts
```

Expected: FAIL — `Cannot find module '../claude'`

- [ ] **Step 3: claude.ts 구현**

`src/lib/claude.ts`:
```typescript
import Anthropic from '@anthropic-ai/sdk';
import type { Script } from '@/types';

const client = new Anthropic();

async function attempt(topic: string): Promise<Script> {
  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 1024,
    messages: [
      {
        role: 'user',
        content: `주제: "${topic}"

아래 JSON 형식으로 한국어 동기부여 영상 스크립트를 작성하세요. JSON만 반환하세요.
{
  "topic": "주제",
  "quotes": [
    { "text": "명언 (10자 이내, 강렬하게)", "narration": "나레이션 (50자 내외, 15초 분량)" },
    { "text": "...", "narration": "..." },
    { "text": "...", "narration": "..." }
  ],
  "bgmMood": "epic" | "calm" | "uplifting"
}`,
      },
    ],
  });

  const text =
    response.content[0].type === 'text' ? response.content[0].text : '';
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Failed to parse script JSON');

  return JSON.parse(jsonMatch[0]) as Script;
}

export async function generateScript(topic: string): Promise<Script> {
  let lastError: Error = new Error('unknown');
  for (let i = 0; i < 3; i++) {
    try {
      return await attempt(topic);
    } catch (err) {
      lastError = err as Error;
    }
  }
  throw lastError;
}
```

- [ ] **Step 4: 테스트 통과 확인**

```bash
npx jest src/lib/__tests__/claude.test.ts
```

Expected: PASS (4 tests)

- [ ] **Step 5: 커밋**

```bash
git add src/lib/claude.ts src/lib/__tests__/claude.test.ts
git commit -m "feat: add Claude script generation with retry logic"
```

---

## Task 5: TTS 나레이션 생성 (TDD)

**Files:**
- Create: `src/lib/__tests__/tts.test.ts`
- Create: `src/lib/tts.ts`

- [ ] **Step 1: 테스트 작성**

`src/lib/__tests__/tts.test.ts`:
```typescript
import { generateNarration, generateAllNarrations } from '../tts';

const mockFetch = jest.fn();
global.fetch = mockFetch;

const mockMkdir = jest.fn();
const mockWriteFile = jest.fn();
jest.mock('fs/promises', () => ({
  mkdir: (...args: unknown[]) => mockMkdir(...args),
  writeFile: (...args: unknown[]) => mockWriteFile(...args),
}));

const fakeAudioBase64 = Buffer.from('fake audio').toString('base64');

describe('generateNarration', () => {
  beforeEach(() => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ audioContent: fakeAudioBase64 }),
    });
    mockMkdir.mockResolvedValue(undefined);
    mockWriteFile.mockResolvedValue(undefined);
  });

  it('writes mp3 file to outputPath', async () => {
    await generateNarration('테스트 텍스트', 'tmp/renders/job1/narration_0.mp3');
    expect(mockWriteFile).toHaveBeenCalledWith(
      'tmp/renders/job1/narration_0.mp3',
      expect.any(Buffer)
    );
  });

  it('throws when TTS API returns error', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      json: async () => ({ error: { message: 'API key invalid' } }),
    });
    await expect(
      generateNarration('텍스트', 'tmp/test.mp3')
    ).rejects.toThrow('TTS API error');
  });
});

describe('generateAllNarrations', () => {
  beforeEach(() => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ audioContent: fakeAudioBase64 }),
    });
    mockMkdir.mockResolvedValue(undefined);
    mockWriteFile.mockResolvedValue(undefined);
  });

  it('generates one file per narration and returns paths', async () => {
    const paths = await generateAllNarrations(
      ['나레이션 1', '나레이션 2', '나레이션 3'],
      'job-abc'
    );
    expect(paths).toHaveLength(3);
    expect(paths[0]).toContain('narration_0.mp3');
    expect(paths[1]).toContain('narration_1.mp3');
    expect(paths[2]).toContain('narration_2.mp3');
  });
});
```

- [ ] **Step 2: 테스트 실패 확인**

```bash
npx jest src/lib/__tests__/tts.test.ts
```

Expected: FAIL — `Cannot find module '../tts'`

- [ ] **Step 3: tts.ts 구현**

`src/lib/tts.ts`:
```typescript
import fs from 'fs/promises';
import path from 'path';

const TTS_ENDPOINT =
  'https://texttospeech.googleapis.com/v1/text:synthesize';

export async function generateNarration(
  text: string,
  outputPath: string
): Promise<void> {
  const apiKey = process.env.GOOGLE_TTS_API_KEY;
  const res = await fetch(`${TTS_ENDPOINT}?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      input: { text },
      voice: {
        languageCode: 'ko-KR',
        name: 'ko-KR-Wavenet-A',
        ssmlGender: 'FEMALE',
      },
      audioConfig: { audioEncoding: 'MP3' },
    }),
  });

  if (!res.ok) {
    throw new Error('TTS API error');
  }

  const data = await res.json();
  const audioBuffer = Buffer.from(data.audioContent, 'base64');

  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, audioBuffer);
}

export async function generateAllNarrations(
  narrations: string[],
  jobId: string
): Promise<string[]> {
  const paths: string[] = [];
  for (let i = 0; i < narrations.length; i++) {
    const outputPath = path.join('tmp', 'renders', jobId, `narration_${i}.mp3`);
    await generateNarration(narrations[i], outputPath);
    paths.push(outputPath);
  }
  return paths;
}
```

- [ ] **Step 4: 테스트 통과 확인**

```bash
npx jest src/lib/__tests__/tts.test.ts
```

Expected: PASS (3 tests)

- [ ] **Step 5: 커밋**

```bash
git add src/lib/tts.ts src/lib/__tests__/tts.test.ts
git commit -m "feat: add Google TTS narration generation via REST API"
```

---

## Task 6: Remotion Root + MotivationalVideo

**Files:**
- Create: `src/remotion/Root.tsx`
- Create: `src/remotion/MotivationalVideo.tsx`

- [ ] **Step 1: Root.tsx 작성**

`src/remotion/Root.tsx`:
```typescript
import { Composition, registerRoot } from 'remotion';
import { MotivationalVideo } from './MotivationalVideo';
import type { Script } from '../types';

const DEFAULT_SCRIPT: Script = {
  topic: '동기부여',
  quotes: [
    { text: '시작하라', narration: '모든 위대한 여정은 첫 발걸음에서 시작됩니다.' },
    { text: '포기 금지', narration: '힘들고 지칠 때야말로 당신이 성장하는 순간입니다.' },
    { text: '오늘이 기회', narration: '지금 이 순간이 바로 변화의 시작입니다.' },
  ],
  bgmMood: 'epic',
};

const FPS = 30;
const INTRO = 5 * FPS;
const QUOTE = 15 * FPS;
const OUTRO = 5 * FPS;
const TOTAL = INTRO + QUOTE * 3 + OUTRO;

const RemotionRoot = () => (
  <Composition
    id="MotivationalVideo"
    component={MotivationalVideo}
    durationInFrames={TOTAL}
    fps={FPS}
    width={1080}
    height={1920}
    defaultProps={{
      script: DEFAULT_SCRIPT,
      narrationPaths: [],
      bgmPath: '',
    }}
  />
);

registerRoot(RemotionRoot);
```

- [ ] **Step 2: MotivationalVideo.tsx 작성**

`src/remotion/MotivationalVideo.tsx`:
```typescript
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
```

- [ ] **Step 3: 타입 확인**

```bash
npx tsc --noEmit
```

Expected: 오류 없음

- [ ] **Step 4: 커밋**

```bash
git add src/remotion/Root.tsx src/remotion/MotivationalVideo.tsx
git commit -m "feat: add Remotion Root and MotivationalVideo composition"
```

---

## Task 7: Remotion IntroScene

**Files:**
- Create: `src/remotion/scenes/IntroScene.tsx`

- [ ] **Step 1: IntroScene 작성**

`src/remotion/scenes/IntroScene.tsx`:
```typescript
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
      {/* 황금빛 글로우 */}
      <div
        style={{
          position: 'absolute',
          width: 400,
          height: 400,
          borderRadius: '50%',
          background: `radial-gradient(circle, rgba(255,215,0,${glowOpacity}) 0%, transparent 70%)`,
        }}
      />

      {/* 주제 텍스트 */}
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
```

- [ ] **Step 2: 타입 확인**

```bash
npx tsc --noEmit
```

Expected: 오류 없음

- [ ] **Step 3: 커밋**

```bash
git add src/remotion/scenes/IntroScene.tsx
git commit -m "feat: add Remotion IntroScene with spring animation"
```

---

## Task 8: Remotion QuoteScene

**Files:**
- Create: `src/remotion/scenes/QuoteScene.tsx`

- [ ] **Step 1: QuoteScene 작성**

`src/remotion/scenes/QuoteScene.tsx`:
```typescript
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
  // 끝부분 페이드아웃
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

      {/* 배경 글로우 */}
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

      {/* 명언 텍스트 */}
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
```

- [ ] **Step 2: 타입 확인**

```bash
npx tsc --noEmit
```

Expected: 오류 없음

- [ ] **Step 3: 커밋**

```bash
git add src/remotion/scenes/QuoteScene.tsx
git commit -m "feat: add Remotion QuoteScene with narration audio support"
```

---

## Task 9: Remotion OutroScene

**Files:**
- Create: `src/remotion/scenes/OutroScene.tsx`

- [ ] **Step 1: OutroScene 작성**

`src/remotion/scenes/OutroScene.tsx`:
```typescript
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
```

- [ ] **Step 2: 타입 확인**

```bash
npx tsc --noEmit
```

Expected: 오류 없음

- [ ] **Step 3: 커밋**

```bash
git add src/remotion/scenes/OutroScene.tsx
git commit -m "feat: add Remotion OutroScene with channel name support"
```

---

## Task 10: Remotion Renderer (TDD)

**Files:**
- Create: `src/lib/__tests__/renderer.test.ts`
- Create: `src/lib/renderer.ts`

- [ ] **Step 1: 테스트 작성**

`src/lib/__tests__/renderer.test.ts`:
```typescript
import { renderVideo } from '../renderer';
import type { Script } from '@/types';

jest.mock('@remotion/bundler', () => ({
  bundle: jest.fn().mockResolvedValue('http://localhost:3999'),
}));

jest.mock('@remotion/renderer', () => ({
  selectComposition: jest.fn().mockResolvedValue({
    id: 'MotivationalVideo',
    durationInFrames: 1650,
    fps: 30,
    width: 1080,
    height: 1920,
    defaultProps: {},
  }),
  renderMedia: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('fs/promises', () => ({
  mkdir: jest.fn().mockResolvedValue(undefined),
}));

const testScript: Script = {
  topic: '테스트',
  quotes: [
    { text: '명언 1', narration: '나레이션 1' },
    { text: '명언 2', narration: '나레이션 2' },
    { text: '명언 3', narration: '나레이션 3' },
  ],
  bgmMood: 'epic',
};

describe('renderVideo', () => {
  it('returns an output path containing jobId and output.mp4', async () => {
    const result = await renderVideo('job-xyz', testScript, [], '');
    expect(result).toContain('job-xyz');
    expect(result).toContain('output.mp4');
  });

  it('calls renderMedia with h264 codec', async () => {
    const { renderMedia } = require('@remotion/renderer');
    await renderVideo('job-xyz', testScript, [], '');
    expect(renderMedia).toHaveBeenCalledWith(
      expect.objectContaining({ codec: 'h264' })
    );
  });
});
```

- [ ] **Step 2: 테스트 실패 확인**

```bash
npx jest src/lib/__tests__/renderer.test.ts
```

Expected: FAIL — `Cannot find module '../renderer'`

- [ ] **Step 3: renderer.ts 구현**

`src/lib/renderer.ts`:
```typescript
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import fs from 'fs/promises';
import path from 'path';
import type { Script } from '@/types';

export async function renderVideo(
  jobId: string,
  script: Script,
  narrationPaths: string[],
  bgmPath: string
): Promise<string> {
  const outputDir = path.join(
    process.env.RENDER_OUTPUT_DIR ?? 'tmp/renders',
    jobId
  );
  const outputPath = path.join(outputDir, 'output.mp4');

  await fs.mkdir(outputDir, { recursive: true });

  const entryPoint = path.resolve(process.cwd(), 'src/remotion/Root.tsx');
  const bundled = await bundle({
    entryPoint,
    webpackOverride: (config) => config,
  });

  const inputProps = {
    script,
    narrationPaths: narrationPaths.map((p) => path.resolve(p)),
    bgmPath: bgmPath ? path.resolve(bgmPath) : '',
  };

  const composition = await selectComposition({
    serveUrl: bundled,
    id: 'MotivationalVideo',
    inputProps,
  });

  await renderMedia({
    composition,
    serveUrl: bundled,
    codec: 'h264',
    outputLocation: outputPath,
    inputProps,
  });

  return outputPath;
}
```

- [ ] **Step 4: 테스트 통과 확인**

```bash
npx jest src/lib/__tests__/renderer.test.ts
```

Expected: PASS (2 tests)

- [ ] **Step 5: 커밋**

```bash
git add src/lib/renderer.ts src/lib/__tests__/renderer.test.ts
git commit -m "feat: add Remotion renderer wrapper with TDD"
```

---

## Task 11: POST /api/generate (TDD)

**Files:**
- Create: `src/lib/__tests__/generate.test.ts`
- Create: `src/app/api/generate/route.ts`

- [ ] **Step 1: 테스트 작성**

`src/lib/__tests__/generate.test.ts`:
```typescript
import { POST } from '@/app/api/generate/route';
import { NextRequest } from 'next/server';
import { getJob } from '@/lib/jobStore';

jest.mock('@/lib/claude', () => ({
  generateScript: jest.fn().mockResolvedValue({
    topic: '테스트',
    quotes: [
      { text: 'q1', narration: 'n1' },
      { text: 'q2', narration: 'n2' },
      { text: 'q3', narration: 'n3' },
    ],
    bgmMood: 'epic',
  }),
}));

jest.mock('@/lib/tts', () => ({
  generateAllNarrations: jest.fn().mockResolvedValue([]),
}));

jest.mock('@/lib/renderer', () => ({
  renderVideo: jest.fn().mockResolvedValue('tmp/renders/job/output.mp4'),
}));

jest.mock('fs', () => ({
  existsSync: jest.fn().mockReturnValue(false),
  readdirSync: jest.fn().mockReturnValue([]),
}));

function makeRequest(body: object) {
  return new NextRequest('http://localhost/api/generate', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('POST /api/generate', () => {
  it('returns 400 when topic is empty', async () => {
    const res = await POST(makeRequest({ topic: '' }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBeTruthy();
  });

  it('returns 400 when topic is missing', async () => {
    const res = await POST(makeRequest({}));
    expect(res.status).toBe(400);
  });

  it('returns jobId for valid topic', async () => {
    const res = await POST(makeRequest({ topic: '동기부여' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(typeof body.jobId).toBe('string');
    expect(body.jobId.length).toBeGreaterThan(0);
  });

  it('creates a job that can be retrieved', async () => {
    const res = await POST(makeRequest({ topic: '성공' }));
    const { jobId } = await res.json();
    const job = getJob(jobId);
    expect(job).toBeDefined();
    expect(job?.topic).toBe('성공');
  });
});
```

- [ ] **Step 2: 테스트 실패 확인**

```bash
npx jest src/lib/__tests__/generate.test.ts
```

Expected: FAIL — `Cannot find module '@/app/api/generate/route'`

- [ ] **Step 3: route.ts 구현**

`src/app/api/generate/route.ts`:
```typescript
import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { createJob, updateJob } from '@/lib/jobStore';
import { generateScript } from '@/lib/claude';
import { generateAllNarrations } from '@/lib/tts';
import { renderVideo } from '@/lib/renderer';
import type { BgmMood } from '@/types';

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const topic = typeof body.topic === 'string' ? body.topic.trim() : '';

  if (!topic) {
    return NextResponse.json({ error: '주제를 입력해주세요' }, { status: 400 });
  }

  const job = createJob(topic);
  runPipeline(job.id, topic);

  return NextResponse.json({ jobId: job.id });
}

async function runPipeline(jobId: string, topic: string) {
  try {
    updateJob(jobId, { status: 'generating_script', progress: 10 });
    const script = await generateScript(topic);
    updateJob(jobId, { script, progress: 35 });

    updateJob(jobId, { status: 'generating_tts', progress: 40 });
    let narrationPaths: string[] = [];
    try {
      narrationPaths = await generateAllNarrations(
        script.quotes.map((q) => q.narration),
        jobId
      );
    } catch {
      // TTS 실패 시 나레이션 없이 계속 진행
    }
    updateJob(jobId, { narrationPaths, progress: 60 });

    updateJob(jobId, { status: 'rendering', progress: 65 });
    const bgmPath = selectBgm(script.bgmMood);
    const outputPath = await renderVideo(jobId, script, narrationPaths, bgmPath);

    updateJob(jobId, { status: 'completed', progress: 100, outputPath });
  } catch (err) {
    updateJob(jobId, {
      status: 'failed',
      error: err instanceof Error ? err.message : '알 수 없는 오류',
    });
  }
}

function selectBgm(mood: BgmMood): string {
  const bgmDir = path.join(process.cwd(), 'public', 'bgm');
  const moodFile = path.join(bgmDir, `${mood}.mp3`);
  if (fs.existsSync(moodFile)) return moodFile;

  if (!fs.existsSync(bgmDir)) return '';
  const files = fs.readdirSync(bgmDir).filter((f) => f.endsWith('.mp3'));
  return files.length > 0 ? path.join(bgmDir, files[0]) : '';
}
```

- [ ] **Step 4: 테스트 통과 확인**

```bash
npx jest src/lib/__tests__/generate.test.ts
```

Expected: PASS (4 tests)

- [ ] **Step 5: 커밋**

```bash
git add src/app/api/generate/route.ts src/lib/__tests__/generate.test.ts
git commit -m "feat: add POST /api/generate pipeline route with TDD"
```

---

## Task 12: GET /api/status/[id] SSE (TDD)

**Files:**
- Create: `src/lib/__tests__/status.test.ts`
- Create: `src/app/api/status/[id]/route.ts`

- [ ] **Step 1: 테스트 작성**

`src/lib/__tests__/status.test.ts`:
```typescript
import { GET } from '@/app/api/status/[id]/route';
import { NextRequest } from 'next/server';
import { createJob } from '@/lib/jobStore';

function makeRequest(id: string) {
  return new NextRequest(`http://localhost/api/status/${id}`);
}

describe('GET /api/status/[id]', () => {
  it('returns 404 for non-existent job', async () => {
    const res = await GET(makeRequest('no-such-id'), {
      params: { id: 'no-such-id' },
    });
    expect(res.status).toBe(404);
  });

  it('returns SSE response for existing job', async () => {
    const job = createJob('상태 테스트');
    const res = await GET(makeRequest(job.id), { params: { id: job.id } });
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('text/event-stream');
  });
});
```

- [ ] **Step 2: 테스트 실패 확인**

```bash
npx jest src/lib/__tests__/status.test.ts
```

Expected: FAIL — `Cannot find module '@/app/api/status/[id]/route'`

- [ ] **Step 3: route.ts 구현**

`src/app/api/status/[id]/route.ts`:
```typescript
import { NextRequest } from 'next/server';
import { getJob } from '@/lib/jobStore';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  const job = getJob(params.id);
  if (!job) {
    return new Response('Job not found', { status: 404 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      function send() {
        const current = getJob(params.id);
        if (!current) {
          controller.close();
          return;
        }

        const payload = JSON.stringify({
          status: current.status,
          progress: current.progress,
          error: current.error ?? null,
        });
        controller.enqueue(encoder.encode(`data: ${payload}\n\n`));

        if (current.status === 'completed' || current.status === 'failed') {
          controller.close();
          return;
        }

        setTimeout(send, 1000);
      }

      send();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}
```

- [ ] **Step 4: 테스트 통과 확인**

```bash
npx jest src/lib/__tests__/status.test.ts
```

Expected: PASS (2 tests)

- [ ] **Step 5: 커밋**

```bash
git add "src/app/api/status/[id]/route.ts" src/lib/__tests__/status.test.ts
git commit -m "feat: add SSE status streaming route with TDD"
```

---

## Task 13: GET /api/download/[id] (TDD)

**Files:**
- Create: `src/lib/__tests__/download.test.ts`
- Create: `src/app/api/download/[id]/route.ts`

- [ ] **Step 1: 테스트 작성**

`src/lib/__tests__/download.test.ts`:
```typescript
import { GET } from '@/app/api/download/[id]/route';
import { NextRequest } from 'next/server';
import { createJob, updateJob } from '@/lib/jobStore';

const mockExistsSync = jest.fn();
const mockReadFileSync = jest.fn();
jest.mock('fs', () => ({
  existsSync: (...args: unknown[]) => mockExistsSync(...args),
  readFileSync: (...args: unknown[]) => mockReadFileSync(...args),
}));

function makeRequest(id: string) {
  return new NextRequest(`http://localhost/api/download/${id}`);
}

describe('GET /api/download/[id]', () => {
  it('returns 404 for non-existent job', async () => {
    const res = await GET(makeRequest('no-id'), { params: { id: 'no-id' } });
    expect(res.status).toBe(404);
  });

  it('returns 404 when job is not completed', async () => {
    const job = createJob('다운로드 테스트');
    const res = await GET(makeRequest(job.id), { params: { id: job.id } });
    expect(res.status).toBe(404);
  });

  it('returns 404 when output file does not exist', async () => {
    const job = createJob('파일 없음');
    updateJob(job.id, { status: 'completed', outputPath: 'tmp/no-file.mp4' });
    mockExistsSync.mockReturnValue(false);
    const res = await GET(makeRequest(job.id), { params: { id: job.id } });
    expect(res.status).toBe(404);
  });

  it('returns mp4 file when job is completed and file exists', async () => {
    const job = createJob('정상 다운로드');
    updateJob(job.id, { status: 'completed', outputPath: 'tmp/renders/job/output.mp4' });
    mockExistsSync.mockReturnValue(true);
    mockReadFileSync.mockReturnValue(Buffer.from('fake mp4 data'));
    const res = await GET(makeRequest(job.id), { params: { id: job.id } });
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('video/mp4');
    expect(res.headers.get('Content-Disposition')).toContain('attachment');
  });
});
```

- [ ] **Step 2: 테스트 실패 확인**

```bash
npx jest src/lib/__tests__/download.test.ts
```

Expected: FAIL — `Cannot find module '@/app/api/download/[id]/route'`

- [ ] **Step 3: route.ts 구현**

`src/app/api/download/[id]/route.ts`:
```typescript
import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import { getJob } from '@/lib/jobStore';

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  const job = getJob(params.id);

  if (!job || job.status !== 'completed' || !job.outputPath) {
    return NextResponse.json({ error: 'Video not ready' }, { status: 404 });
  }

  if (!fs.existsSync(job.outputPath)) {
    return NextResponse.json({ error: 'File not found' }, { status: 404 });
  }

  const fileBuffer = fs.readFileSync(job.outputPath);
  const safeTopic = job.topic.slice(0, 20).replace(/[^a-zA-Z0-9가-힣]/g, '_');
  const filename = `motivation-${safeTopic}.mp4`;

  return new Response(fileBuffer, {
    headers: {
      'Content-Type': 'video/mp4',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
      'Content-Length': fileBuffer.length.toString(),
    },
  });
}
```

- [ ] **Step 4: 테스트 통과 확인**

```bash
npx jest src/lib/__tests__/download.test.ts
```

Expected: PASS (4 tests)

- [ ] **Step 5: 전체 테스트 통과 확인**

```bash
npx jest
```

Expected: PASS (전체 테스트)

- [ ] **Step 6: 커밋**

```bash
git add "src/app/api/download/[id]/route.ts" src/lib/__tests__/download.test.ts
git commit -m "feat: add MP4 download route with TDD"
```

---

## Task 14: 홈 페이지 UI

**Files:**
- Modify: `src/app/page.tsx`
- Modify: `src/app/globals.css`

- [ ] **Step 1: globals.css 업데이트**

`src/app/globals.css`:
```css
@tailwind base;
@tailwind components;
@tailwind utilities;

* {
  box-sizing: border-box;
}

body {
  background-color: #0a0a0a;
  color: white;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
}

input::placeholder {
  color: rgba(255, 255, 255, 0.3);
}

input:focus {
  outline: none;
  border-color: rgba(255, 215, 0, 0.6) !important;
}
```

- [ ] **Step 2: 홈 페이지 작성**

`src/app/page.tsx`:
```typescript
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
```

- [ ] **Step 3: 개발 서버에서 확인**

```bash
npm run dev
```

`http://localhost:3000` 열어서 홈 화면이 렌더링되는지 확인. 예시 태그 클릭 시 input에 텍스트 채워지는지 확인.

- [ ] **Step 4: 커밋**

```bash
git add src/app/page.tsx src/app/globals.css
git commit -m "feat: add home page UI with topic input form"
```

---

## Task 15: 결과 페이지 UI

**Files:**
- Create: `src/app/result/[id]/page.tsx`

- [ ] **Step 1: 결과 페이지 작성**

`src/app/result/[id]/page.tsx`:
```typescript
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
```

- [ ] **Step 2: 타입 확인**

```bash
npx tsc --noEmit
```

Expected: 오류 없음

- [ ] **Step 3: 커밋**

```bash
git add "src/app/result/[id]/page.tsx"
git commit -m "feat: add result page with SSE progress and download"
```

---

## Task 16: BGM 파일 추가 + .env.local 설정 + 통합 테스트

**Files:**
- Create: `public/bgm/.gitkeep` (파일 플레이스홀더)
- Create: `.env.local.example`

- [ ] **Step 1: .env.local.example 작성**

`.env.local.example`:
```
ANTHROPIC_API_KEY=sk-ant-...
GOOGLE_TTS_API_KEY=AIza...
RENDER_OUTPUT_DIR=./tmp/renders
NEXT_PUBLIC_CHANNEL_NAME=
```

- [ ] **Step 2: .env.local 생성**

```bash
cp .env.local.example .env.local
```

`.env.local`을 편집하여 실제 API 키 입력:
- `ANTHROPIC_API_KEY`: Anthropic 콘솔에서 발급
- `GOOGLE_TTS_API_KEY`: Google Cloud Console → API & Services → Credentials에서 Cloud Text-to-Speech API가 활성화된 키

- [ ] **Step 3: BGM 파일 추가**

`public/bgm/`에 저작권 Free mp3 파일 3개 추가:
- `epic.mp3` — 웅장한 분위기 (예: Pixabay에서 "epic motivational" 검색)
- `calm.mp3` — 차분한 분위기
- `uplifting.mp3` — 희망적 분위기

파일 없을 경우 빈 폴더도 동작함(BGM 없이 렌더링).

- [ ] **Step 4: tmp/renders 디렉터리 생성**

```bash
mkdir -p tmp/renders
echo "" > tmp/renders/.gitkeep
```

- [ ] **Step 5: 전체 테스트 통과 확인**

```bash
npx jest
```

Expected: PASS (전체 테스트)

- [ ] **Step 6: 개발 서버 실행 및 통합 테스트**

```bash
npm run dev
```

1. `http://localhost:3000` 접속
2. "포기하지 마라" 입력 후 생성 버튼 클릭
3. `/result/[id]` 페이지에서 3단계 진행상태 확인
4. 완료 후 MP4 다운로드 버튼 클릭하여 파일 다운로드 확인

- [ ] **Step 7: 최종 커밋**

```bash
git add .env.local.example public/bgm/.gitkeep tmp/renders/.gitkeep
git commit -m "feat: add BGM setup, env template, and complete integration"
```

---

## 전체 테스트 목록

```bash
npx jest  # 전체 실행
npx jest --coverage  # 커버리지 포함
```

커버된 파일:
- `src/lib/jobStore.ts` — 5 tests
- `src/lib/claude.ts` — 4 tests
- `src/lib/tts.ts` — 3 tests
- `src/lib/renderer.ts` — 2 tests
- `src/app/api/generate/route.ts` — 4 tests
- `src/app/api/status/[id]/route.ts` — 2 tests
- `src/app/api/download/[id]/route.ts` — 4 tests

**Total: 24 tests**
