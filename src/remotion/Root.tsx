import { Composition, registerRoot } from 'remotion';
import { MotivationalVideo } from './MotivationalVideo';
import type { Script } from '../types';

const DEFAULT_SCRIPT: Script = {
  topic: '동기부여',
  quotes: [
    { text: '시작하라', narration: '모든 위대한 여정은 첫 발걸음에서 시작됩니다.' },
    { text: '포기 금지', narration: '힘들고 지칠 때야말로 당신이 성장하는 순간입니다.' },
    { text: '오늘이 기회', narration: '지금 이 순간이 바로 변화의 시작입니다.' },
  ],
  bgmMood: 'epic',
};

const FPS = 30;
const INTRO = 5 * FPS;
const QUOTE = 15 * FPS;
const OUTRO = 5 * FPS;
const TOTAL = INTRO + QUOTE * 3 + OUTRO;

const RemotionRoot = () => (
  <Composition
    id="MotivationalVideo"
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    component={MotivationalVideo as any}
    durationInFrames={TOTAL}
    fps={FPS}
    width={1080}
    height={1920}
    defaultProps={{
      script: DEFAULT_SCRIPT,
      narrationPaths: [],
      bgmPath: '',
    }}
  />
);

registerRoot(RemotionRoot);
