import './styles.css';
import { CrystalMusicBox } from './audioEngine';
import { CARD_CONFIG, type CardConfig, type SongId } from './cardConfig';
import { HandGestureController } from './gestureController';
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

  const scene = new ChristmasScene(canvasRoot, currentConfig, {
    onOrnamentClick: ({ wishIndex }) => {
      audio.playOrnamentChime(wishIndex);
      ui.showWishSlip(wishIndex);
    },
    onTopStarClick: () => {
      audio.playStarFirework();
      ui.showToast('八角晶星为你绽放了星光烟花 ✦');
    },
    onSkyFirework: () => {
      audio.playStarFirework();
    },
    onMorphToggleByGesture: (isNebula) => {
      audio.playMorphSwoosh(isNebula);
      ui.setNebulaState(isNebula);
      ui.showToast(isNebula ? '已化作漫天冬夜星河 ✦' : '星尘重新凝聚为圣诞树 ✦');
    },
    onHarbinEggClick: () => {
      audio.playHarbinChime();
      ui.showHarbinEasterEgg();
    },
    onStoryStarburst: () => {
      audio.playStarburstBloom();
    },
    onStoryReconverge: () => {
      if (audio.isPlaying()) {
        audio.playMorphSwoosh(false);
      }
    },
  });

  const gestures = new HandGestureController({
    onStatusChange: (status, message) => {
      ui.setGestureStatus(status, message);
    },
    onPinch: (screenX, screenY) => {
      scene.triggerInteractionAtScreen(screenX, screenY, true);
    },
    onToggleFreeze: () => {
      const frozen = scene.toggleFrozen();
      ui.setFrozenState(frozen);
      ui.showToast(frozen ? '双掌定格 · 可自由环视欣赏' : '双掌唤醒 · 恢复动态旋转');
    },
    onOrbitDelta: (dx, dy) => {
      scene.applyGestureOrbit(dx, dy);
    },
    onCursorUpdate: (cursor) => {
      ui.updateGestureCursor(cursor);
    },
  });

  ui = new CardUI(uiRoot, currentConfig, {
    onStartExperience: ({ withMusic, withGesture }) => {
      if (withMusic) {
        audio.playLightUpChord();
        audio.unlockAndStart(currentConfig.song);
      }
      scene.lightUpTree();
      if (withGesture) {
        void gestures.enable();
      }
    },
    onToggleMusic: () => audio.togglePlay(),
    onSelectSong: (song: SongId) => {
      currentConfig = { ...currentConfig, song };
      audio.setSong(song);
      if (!audio.isPlaying()) {
        audio.unlockAndStart(song);
      }
    },
    onToggleTheme: () => scene.toggleTheme(),
    onToggleGesture: () => gestures.toggle(),
    onToggleNebula: () => {
      const next = scene.toggleNebulaMode();
      audio.playMorphSwoosh(next);
      return next;
    },
    onToggleFreeze: () => scene.toggleFrozen(),
    onReplay: () => {
      if (audio.isPlaying()) {
        audio.playLightUpChord();
      }
      scene.replay();
    },
    onCaptureSnapshot: async () => {
      const frameUrl = scene.captureFrameDataUrl();
      return generateCardSnapshot(frameUrl, currentConfig, scene.getTheme());
    },
    onTriggerHarbinEgg: () => {
      scene.activateHarbinEasterEgg();
      audio.playHarbinChime();
      ui.showHarbinEasterEgg();
    },
    onToggleImagingMode: () => {
      const active = scene.toggleImagingMode();
      audio.playImagingScanChime(active);
      return active;
    },
    onSetImagingMode: (active: boolean) => {
      scene.setImagingMode(active);
      audio.playImagingScanChime(active);
    },
  });

  window.addEventListener('beforeunload', () => {
    gestures.dispose();
    audio.dispose();
    scene.dispose();
  });
}

bootstrap();
