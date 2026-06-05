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
