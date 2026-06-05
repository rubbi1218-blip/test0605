import { renderVideo } from '../renderer';
import type { Script } from '@/types';

jest.mock('@remotion/bundler', () => ({
  bundle: jest.fn().mockResolvedValue('http://localhost:3999'),
}));

jest.mock('@remotion/renderer', () => ({
  selectComposition: jest.fn().mockResolvedValue({
    id: 'MotivationalVideo',
    durationInFrames: 1650,
    fps: 30,
    width: 1080,
    height: 1920,
    defaultProps: {},
  }),
  renderMedia: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('fs/promises', () => ({
  mkdir: jest.fn().mockResolvedValue(undefined),
}));

const testScript: Script = {
  topic: '테스트',
  quotes: [
    { text: '명언 1', narration: '나레이션 1' },
    { text: '명언 2', narration: '나레이션 2' },
    { text: '명언 3', narration: '나레이션 3' },
  ],
  bgmMood: 'epic',
};

describe('renderVideo', () => {
  it('returns an output path containing jobId and output.mp4', async () => {
    const result = await renderVideo('job-xyz', testScript, [], '');
    expect(result).toContain('job-xyz');
    expect(result).toContain('output.mp4');
  });

  it('calls renderMedia with h264 codec', async () => {
    const { renderMedia } = require('@remotion/renderer');
    await renderVideo('job-xyz', testScript, [], '');
    expect(renderMedia).toHaveBeenCalledWith(
      expect.objectContaining({ codec: 'h264' })
    );
  });
});
