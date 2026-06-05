import fs from 'fs/promises';
import path from 'path';

const TTS_ENDPOINT =
  'https://texttospeech.googleapis.com/v1/text:synthesize';

export async function generateNarration(
  text: string,
  outputPath: string
): Promise<void> {
  const apiKey = process.env.GOOGLE_TTS_API_KEY;
  const res = await fetch(`${TTS_ENDPOINT}?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      input: { text },
      voice: {
        languageCode: 'ko-KR',
        name: 'ko-KR-Wavenet-A',
        ssmlGender: 'FEMALE',
      },
      audioConfig: { audioEncoding: 'MP3' },
    }),
  });

  if (!res.ok) {
    throw new Error('TTS API error');
  }

  const data = await res.json();
  const audioBuffer = Buffer.from(data.audioContent, 'base64');

  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, audioBuffer);
}

export async function generateAllNarrations(
  narrations: string[],
  jobId: string
): Promise<string[]> {
  const paths: string[] = [];
  for (let i = 0; i < narrations.length; i++) {
    const outputPath = path.join('tmp', 'renders', jobId, `narration_${i}.mp3`);
    await generateNarration(narrations[i], outputPath);
    paths.push(outputPath);
  }
  return paths;
}
