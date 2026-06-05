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
