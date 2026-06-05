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
