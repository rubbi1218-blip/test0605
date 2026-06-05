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
