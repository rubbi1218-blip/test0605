import { generateNarration, generateAllNarrations } from '../tts';

const mockFetch = jest.fn();
global.fetch = mockFetch;

const mockMkdir = jest.fn();
const mockWriteFile = jest.fn();
jest.mock('fs/promises', () => ({
  mkdir: (...args: unknown[]) => mockMkdir(...args),
  writeFile: (...args: unknown[]) => mockWriteFile(...args),
}));

const fakeAudioBase64 = Buffer.from('fake audio').toString('base64');

describe('generateNarration', () => {
  beforeEach(() => {
    mockFetch.mockClear();
    mockMkdir.mockClear();
    mockWriteFile.mockClear();
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ audioContent: fakeAudioBase64 }),
    });
    mockMkdir.mockResolvedValue(undefined);
    mockWriteFile.mockResolvedValue(undefined);
  });

  it('writes mp3 file to outputPath', async () => {
    await generateNarration('테스트 텍스트', 'tmp/renders/job1/narration_0.mp3');
    expect(mockWriteFile).toHaveBeenCalledWith(
      'tmp/renders/job1/narration_0.mp3',
      expect.any(Buffer)
    );
  });

  it('throws when TTS API returns error', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      json: async () => ({ error: { message: 'API key invalid' } }),
    });
    await expect(
      generateNarration('텍스트', 'tmp/test.mp3')
    ).rejects.toThrow('TTS API error');
  });
});

describe('generateAllNarrations', () => {
  beforeEach(() => {
    mockFetch.mockClear();
    mockMkdir.mockClear();
    mockWriteFile.mockClear();
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ audioContent: fakeAudioBase64 }),
    });
    mockMkdir.mockResolvedValue(undefined);
    mockWriteFile.mockResolvedValue(undefined);
  });

  it('generates one file per narration and returns paths', async () => {
    const paths = await generateAllNarrations(
      ['나레이션 1', '나레이션 2', '나레이션 3'],
      'job-abc'
    );
    expect(paths).toHaveLength(3);
    expect(paths[0]).toContain('narration_0.mp3');
    expect(paths[1]).toContain('narration_1.mp3');
    expect(paths[2]).toContain('narration_2.mp3');
  });
});
