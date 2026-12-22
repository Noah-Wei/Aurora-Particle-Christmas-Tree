import './styles.css';
import { CrystalMusicBox } from './audioEngine';
import { CARD_CONFIG, type CardConfig, type SongId } from './cardConfig';
import { ChristmasScene } from './scene/ChristmasScene';
import { generateCardSnapshot } from './snapshot';
import { CardUI } from './ui';

function bootstrap(): void {
  const canvasRoot = document.getElementById('canvas-root');
  const uiRoot = document.getElementById('ui-root');
  if (!canvasRoot || !uiRoot) return;

  let currentConfig: CardConfig = { ...CARD_CONFIG };
  const audio = new CrystalMusicBox(currentConfig.song);

  let ui: CardUI;

  const scene = new ChristmasScene(canvasRoot, false, {
    onOrnamentClick: ({ wishIndex }) => {
      audio.playOrnamentChime(wishIndex);
      ui.showWishSlip(wishIndex);
    },
    onTopStarClick: () => {
      audio.playStarFirework();
      ui.showToast('树顶星为你绽放了星光烟花 ✦');
    },
    onSkyClick: () => {
      audio.playShootingStar();
    },
    onMorphToggleByGesture: (isNebula) => {
      audio.playMorphSwoosh(isNebula);
      ui.setNebulaState(isNebula);
      ui.showToast(isNebula ? '已化作漫天冬夜星河 ✦' : '星尘重新凝聚为圣诞树 ✦');
    },
  });

  ui = new CardUI(uiRoot, currentConfig, {
    onLightUp: () => {
      audio.playLightUpChord();
      audio.unlockAndStart(currentConfig.song);
      scene.lightUpTree();
    },
    onToggleMusic: () => audio.togglePlay(),
    onSelectSong: (song: SongId) => {
      currentConfig = { ...currentConfig, song };
      audio.setSong(song);
      if (!audio.isPlaying()) {
        audio.unlockAndStart(song);
      }
    },
    onToggleNebula: () => {
      const next = scene.toggleNebulaMode();
      audio.playMorphSwoosh(next);
      return next;
    },
    onCaptureSnapshot: async () => {
      const frameUrl = scene.captureFrameDataUrl();
      return generateCardSnapshot(frameUrl, currentConfig);
    },
  });

  window.addEventListener('beforeunload', () => {
    audio.dispose();
    scene.dispose();
  });
}

bootstrap();
