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
