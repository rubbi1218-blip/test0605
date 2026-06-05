import Anthropic from '@anthropic-ai/sdk';
import type { Script } from '@/types';

function getClient() {
  return new Anthropic();
}

async function attempt(topic: string): Promise<Script> {
  const client = getClient();
  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 1024,
    messages: [
      {
        role: 'user',
        content: `주제: "${topic}"

아래 JSON 형식으로 한국어 동기부여 영상 스크립트를 작성하세요. JSON만 반환하세요.
{
  "topic": "주제",
  "quotes": [
    { "text": "명언 (10자 이내, 강렬하게)", "narration": "나레이션 (50자 내외, 15초 분량)" },
    { "text": "...", "narration": "..." },
    { "text": "...", "narration": "..." }
  ],
  "bgmMood": "epic" | "calm" | "uplifting"
}`,
      },
    ],
  });

  const text =
    response.content[0].type === 'text' ? response.content[0].text : '';
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Failed to parse script JSON');

  return JSON.parse(jsonMatch[0]) as Script;
}

export async function generateScript(topic: string): Promise<Script> {
  let lastError: Error = new Error('unknown');
  for (let i = 0; i < 3; i++) {
    try {
      return await attempt(topic);
    } catch (err) {
      lastError = err as Error;
    }
  }
  throw lastError;
}
