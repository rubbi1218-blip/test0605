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
