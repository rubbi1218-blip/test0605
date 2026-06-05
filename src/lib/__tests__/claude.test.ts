jest.mock('@anthropic-ai/sdk');

import Anthropic from '@anthropic-ai/sdk';
import { generateScript } from '../claude';

const mockCreate = jest.fn();

(Anthropic as jest.MockedClass<typeof Anthropic>).mockImplementation(() => ({
  messages: { create: mockCreate },
} as any));

const validScriptJson = JSON.stringify({
  topic: '테스트 주제',
  quotes: [
    { text: '명언 1', narration: '나레이션 1' },
    { text: '명언 2', narration: '나레이션 2' },
    { text: '명언 3', narration: '나레이션 3' },
  ],
  bgmMood: 'epic',
});

describe('generateScript', () => {
  beforeEach(() => {
    mockCreate.mockClear();
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: validScriptJson }],
    });
  });

  it('returns a valid Script object', async () => {
    const script = await generateScript('테스트 주제');
    expect(script.topic).toBe('테스트 주제');
    expect(script.quotes).toHaveLength(3);
    expect(script.quotes[0]).toHaveProperty('text');
    expect(script.quotes[0]).toHaveProperty('narration');
    expect(['epic', 'calm', 'uplifting']).toContain(script.bgmMood);
  });

  it('extracts JSON when wrapped in markdown code block', async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: `\`\`\`json\n${validScriptJson}\n\`\`\`` }],
    });
    const script = await generateScript('주제');
    expect(script.quotes).toHaveLength(3);
  });

  it('throws when response contains no JSON', async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: '죄송합니다, 처리할 수 없습니다.' }],
    });
    await expect(generateScript('주제')).rejects.toThrow('Failed to parse script JSON');
  });

  it('retries on failure and throws after 3 attempts', async () => {
    mockCreate.mockRejectedValue(new Error('rate limit'));
    await expect(generateScript('주제')).rejects.toThrow('rate limit');
    expect(mockCreate).toHaveBeenCalledTimes(3);
  });
});
