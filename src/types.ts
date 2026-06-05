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
