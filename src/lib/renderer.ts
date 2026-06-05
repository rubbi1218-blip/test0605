import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import fs from 'fs/promises';
import path from 'path';
import type { Script } from '@/types';

export async function renderVideo(
  jobId: string,
  script: Script,
  narrationPaths: string[],
  bgmPath: string
): Promise<string> {
  const outputDir = path.join(
    process.env.RENDER_OUTPUT_DIR ?? 'tmp/renders',
    jobId
  );
  const outputPath = path.join(outputDir, 'output.mp4');

  await fs.mkdir(outputDir, { recursive: true });

  const entryPoint = path.resolve(process.cwd(), 'src/remotion/Root.tsx');
  const bundled = await bundle({
    entryPoint,
    webpackOverride: (config) => config,
  });

  const inputProps = {
    script,
    narrationPaths: narrationPaths.map((p) => path.resolve(p)),
    bgmPath: bgmPath ? path.resolve(bgmPath) : '',
  };

  const composition = await selectComposition({
    serveUrl: bundled,
    id: 'MotivationalVideo',
    inputProps,
  });

  await renderMedia({
    composition,
    serveUrl: bundled,
    codec: 'h264',
    outputLocation: outputPath,
    inputProps,
  });

  return outputPath;
}
