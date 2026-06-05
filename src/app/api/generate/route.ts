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
