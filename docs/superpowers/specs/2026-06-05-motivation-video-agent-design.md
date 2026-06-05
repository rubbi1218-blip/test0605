---
name: motivation-video-agent
description: Remotion 기반 AI 동기부여 유튜브 쇼츠 영상 자동 생성 에이전트 설계
metadata:
  type: project
---

# Motivation Video Agent — 설계 문서

## 개요

주제(키워드)를 입력하면 Claude API가 한국어 스크립트를 생성하고, Google TTS로 나레이션을 만들고, Remotion이 시네마틱 다크 스타일의 9:16 쇼츠 영상(최대 60초)을 렌더링해 MP4로 다운로드할 수 있는 웹 에이전트.

## 요구사항 요약

| 항목 | 결정 |
|---|---|
| 콘텐츠 유형 | 동기부여 영상 |
| 콘텐츠 소스 | AI 자동 생성 (주제만 입력) |
| 비주얼 스타일 | 시네마틱 다크 (검은 배경, 황금빛 텍스트) |
| 포맷 | 쇼츠 9:16, 최대 60초 |
| 오디오 | AI TTS 나레이션 + BGM |
| 언어 | 한국어 |
| 실행 방식 | 웹 UI |
| 출력 | MP4 다운로드 (유튜브 자동 업로드 없음) |
| AI 모델 | Claude claude-sonnet-4-6 (스크립트), Google Cloud TTS ko-KR Wavenet (나레이션) |

## 아키텍처

**접근 방식: Next.js + Remotion 통합형**

단일 Next.js App Router 앱 안에 웹 UI, API Routes, Remotion 렌더러를 모두 통합한다. 단일 코드베이스로 관리가 간단하고 배포가 용이하다.

### 파이프라인 흐름

```
사용자 주제 입력
    → POST /api/generate
        → Claude API: 한국어 스크립트 + 명언 3개 + bgmMood 생성 (JSON)
        → Google TTS: 나레이션 MP3 생성
        → BGM 풀에서 mood에 맞는 파일 선택
        → Remotion renderMedia(): MP4 합성
    → GET /api/status/[id] (SSE 폴링으로 진행상태 수신)
    → GET /api/download/[id]: MP4 다운로드
```

### Claude 스크립트 출력 형식

```json
{
  "topic": "실패를 두려워하지 마라",
  "quotes": [
    { "text": "실패는 끝이 아니라 시작이다", "narration": "실패를 두려워하는 순간..." },
    { "text": "넘어져도 다시 일어나라", "narration": "인생은 넘어지고 일어서는..." },
    { "text": "오늘의 고통이 내일의 힘이 된다", "narration": "지금 이 순간의 어려움이..." }
  ],
  "bgmMood": "epic"
}
```

## Remotion 영상 구성

### 타임라인

| 씬 | 시간 | 길이 |
|---|---|---|
| IntroScene | 0s | 5s |
| QuoteScene (1번째) | 5s | 15s |
| QuoteScene (2번째) | 20s | 15s |
| QuoteScene (3번째) | 35s | 15s |
| OutroScene | 50s | 5s |
| **총합** | | **55초** |

### 컴포넌트 트리

```
<MotivationalVideo>
  ├─ <AudioTrack>         BGM + 나레이션 믹스
  ├─ <IntroScene>         주제 텍스트 spring 애니메이션, 파티클 페이드인
  ├─ <QuoteScene quote={quotes[0]}>
  ├─ <QuoteScene quote={quotes[1]}>
  ├─ <QuoteScene quote={quotes[2]}>
  └─ <OutroScene>         구독 유도 텍스트, BGM 페이드아웃
```

### 씬별 애니메이션

**IntroScene:** 검은 화면에서 황금빛 파티클 페이드인 → 주제 텍스트 글자별 순차 등장 (spring animation) → BGM 페이드인

**QuoteScene:** 슬라이드 트랜지션 진입 → 명언 텍스트 줄별 등장 + 나레이션 시작 → 텍스트 홀드 → 페이드아웃. 배경에 미묘한 파티클/빛 산란 효과(CSS 기반).

**OutroScene:** 채널명/구독 유도 텍스트 등장 → BGM 볼륨 페이드아웃 → 블랙 페이드

## 웹 UI

### 페이지 구성

**`/` (홈):** 주제 입력창, BGM 분위기 선택(epic/calm/uplifting), 영상 길이 옵션(자동/30초/60초), 예시 주제 태그, 생성 버튼

**`/result/[id]` (결과):** 단계별 진행 표시 (스크립트 생성 → TTS 생성 → 영상 렌더링) → 완료 시 썸네일 미리보기 + MP4 다운로드 버튼 + 새 영상 만들기 링크

### API Routes

| 메서드 | 경로 | 역할 |
|---|---|---|
| POST | `/api/generate` | 파이프라인 전체 실행, jobId 반환 |
| GET | `/api/status/[id]` | SSE로 진행상태 스트리밍 |
| GET | `/api/download/[id]` | 완성된 MP4 파일 응답 |

## 프로젝트 구조

```
motivation-agent/
├─ src/
│  ├─ app/
│  │  ├─ page.tsx                  홈 (주제 입력)
│  │  ├─ result/[id]/page.tsx      결과 페이지
│  │  └─ api/
│  │     ├─ generate/route.ts      파이프라인 실행
│  │     ├─ status/[id]/route.ts   SSE 진행상태
│  │     └─ download/[id]/route.ts MP4 다운로드
│  ├─ remotion/
│  │  ├─ Root.tsx
│  │  ├─ MotivationalVideo.tsx
│  │  ├─ scenes/
│  │  │  ├─ IntroScene.tsx
│  │  │  ├─ QuoteScene.tsx
│  │  │  └─ OutroScene.tsx
│  │  └─ components/               파티클, 텍스트 애니메이션 등
│  └─ lib/
│     ├─ claude.ts                 스크립트 생성
│     ├─ tts.ts                    나레이션 생성
│     ├─ renderer.ts               Remotion 렌더 실행
│     └─ jobStore.ts               인메모리 작업 상태 관리
├─ public/bgm/                     BGM 파일 풀 (mp3, 저작권 Free)
├─ tmp/renders/                    렌더링된 MP4 임시 저장
└─ .env.local                      API 키
```

## 에러 처리

| 단계 | 에러 상황 | 처리 방식 |
|---|---|---|
| Claude API | Rate limit / 응답 오류 | 3회 재시도 후 UI에 에러 메시지 |
| TTS | 오디오 생성 실패 | 나레이션 없이 BGM만으로 렌더 진행 (폴백) |
| Remotion | 렌더 타임아웃 (>5분) | 작업 취소 + UI에 재시도 버튼 |
| 입력값 | 빈 주제 / 부적절한 내용 | 프론트엔드 유효성 검사 + Claude 프롬프트 가드 |

## 환경변수

```
ANTHROPIC_API_KEY=sk-ant-...
GOOGLE_TTS_API_KEY=AIza...
RENDER_OUTPUT_DIR=./tmp/renders
```

## 기술 스택

| 역할 | 기술 |
|---|---|
| 프레임워크 | Next.js 14+ (App Router) |
| 영상 렌더링 | Remotion 4+ |
| 언어 | TypeScript |
| 스타일링 | Tailwind CSS |
| AI 스크립트 | @anthropic-ai/sdk (claude-sonnet-4-6) |
| TTS 나레이션 | @google-cloud/text-to-speech (ko-KR Wavenet) |
| BGM | 로컬 mp3 파일 풀 (저작권 Free) |
