import { randomUUID } from 'crypto';
import type { Job } from '@/types';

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
