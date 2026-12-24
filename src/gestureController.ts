export type GestureCursorMode = 'idle' | 'orbit' | 'pinch' | 'freeze';

export interface GestureCursorState {
  visible: boolean;
  x: number;
  y: number;
  mode: GestureCursorMode;
}

export interface GestureCallbacks {
  onStatusChange: (status: 'off' | 'loading' | 'active' | 'error', message?: string) => void;
  onPinch: (screenX: number, screenY: number) => void;
  onToggleFreeze: () => void;
  onOrbitDelta: (dx: number, dy: number) => void;
  onCursorUpdate: (cursor: GestureCursorState) => void;
}

interface LandmarkPoint {
  x: number;
  y: number;
  z: number;
}

interface LandmarkerLike {
  detectForVideo(video: HTMLVideoElement, timestampMs: number): { landmarks?: LandmarkPoint[][] };
  close(): void;
}

function dist2D(a: LandmarkPoint, b: LandmarkPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Classify a single 21-point MediaPipe hand skeleton into 'pinch', 'open', or 'other'.
 */
function classifyHand(lm: LandmarkPoint[]): {
  pose: 'pinch' | 'open' | 'other';
  indexTip: LandmarkPoint;
  palmCenter: LandmarkPoint;
} {
  const wrist = lm[0];
  const scale = Math.max(0.02, dist2D(wrist, lm[9]));
  const pinchRatio = dist2D(lm[4], lm[8]) / scale;

  // Count how many non-thumb fingers are extended beyond their MCP knuckle
  const fingerPairs: Array<[number, number]> = [
    [8, 5],
    [12, 9],
    [16, 13],
    [20, 17],
  ];
  let extended = 0;
  for (const [tipIdx, mcpIdx] of fingerPairs) {
    if (dist2D(lm[tipIdx], wrist) > dist2D(lm[mcpIdx], wrist) * 1.18) {
      extended++;
    }
  }

  let pose: 'pinch' | 'open' | 'other' = 'other';
  if (pinchRatio < 0.39) {
    pose = 'pinch';
  } else if (extended >= 4 && pinchRatio > 0.5) {
    pose = 'open';
  }

  return {
    pose,
    indexTip: lm[8],
    palmCenter: lm[9],
  };
}

/**
 * Debounced latch gate (inspired by stardust-christmas's gestureGate.js):
 * Requires continuous hold (`holdMs`) to fire once, then requires `releaseMs` without pose to re-arm.
 */
class DebounceGestureGate {
  private holdStart = 0;
  private lastSeen = 0;
  private latched = false;

  constructor(
    private readonly holdMs: number,
    private readonly releaseMs: number
  ) {}

  public update(active: boolean, now: number): boolean {
    if (active) {
      this.lastSeen = now;
      if (!this.latched) {
        if (this.holdStart === 0) {
          this.holdStart = now;
        } else if (now - this.holdStart >= this.holdMs) {
          this.latched = true;
          return true;
        }
      }
      return false;
    }

    this.holdStart = 0;
    if (this.latched && now - this.lastSeen >= this.releaseMs) {
      this.latched = false;
    }
    return false;
  }

  public reset(): void {
    this.holdStart = 0;
    this.lastSeen = 0;
    this.latched = false;
  }
}

/**
 * Lazy-loaded, 100% local MediaPipe HandLandmarker webcam controller.
 * Loads WASM and model assets strictly from `./mediapipe/` only when the user opts in.
 */
export class HandGestureController {
  private callbacks: GestureCallbacks;
  private active = false;
  private loading = false;

  private stream: MediaStream | null = null;
  private video: HTMLVideoElement | null = null;
  private landmarker: LandmarkerLike | null = null;
  private pollTimer: number | null = null;

  private pinchGate = new DebounceGestureGate(75, 320);
  private freezeGate = new DebounceGestureGate(110, 420);

  private smoothX = window.innerWidth * 0.5;
  private smoothY = window.innerHeight * 0.5;
  private lastOrbitPalm: { x: number; y: number } | null = null;

  constructor(callbacks: GestureCallbacks) {
    this.callbacks = callbacks;
  }

  public isActive(): boolean {
    return this.active;
  }

  public isLoading(): boolean {
    return this.loading;
  }

  public async toggle(): Promise<boolean> {
    if (this.loading) return this.active;
    if (this.active) {
      this.disable();
      return false;
    }
    return this.enable();
  }

  public async enable(): Promise<boolean> {
    if (this.active || this.loading) return this.active;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const hint = window.isSecureContext
        ? '当前浏览器不支持摄像头手势识别'
        : '摄像头手势需要在 HTTPS 或本机 localhost 环境下开启';
      this.callbacks.onStatusChange('error', hint);
      return false;
    }

    this.loading = true;
    this.callbacks.onStatusChange('loading', '正在加载本地手势模型…');

    try {
      // 1. Request webcam stream (processed 100% locally, never uploaded)
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });

      this.video = document.createElement('video');
      this.video.srcObject = this.stream;
      this.video.muted = true;
      this.video.playsInline = true;
      await this.video.play();

      // 2. Lazily initialize local MediaPipe HandLandmarker from ./mediapipe/
      if (!this.landmarker) {
        const vision = await import('@mediapipe/tasks-vision');
        const wasmRoot = new URL('./mediapipe/wasm', window.location.href).href;
        const modelAssetPath = new URL('./mediapipe/hand_landmarker.task', window.location.href).href;
        const fileset = await vision.FilesetResolver.forVisionTasks(wasmRoot);

        try {
          this.landmarker = await vision.HandLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath, delegate: 'GPU' },
            runningMode: 'VIDEO',
            numHands: 2,
            minHandDetectionConfidence: 0.55,
            minHandPresenceConfidence: 0.5,
            minTrackingConfidence: 0.5,
          });
        } catch {
          // Graceful CPU fallback when GPU WebGL delegate is unavailable
          this.landmarker = await vision.HandLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath, delegate: 'CPU' },
            runningMode: 'VIDEO',
            numHands: 2,
            minHandDetectionConfidence: 0.55,
            minHandPresenceConfidence: 0.5,
            minTrackingConfidence: 0.5,
          });
        }
      }

      this.active = true;
      this.loading = false;
      this.pinchGate.reset();
      this.freezeGate.reset();
      this.lastOrbitPalm = null;

      this.callbacks.onStatusChange('active', '手势已开启 · 捏合放烟花/拆签 · 单掌旋转 · 双掌定格');
      this.startPolling();
      return true;
    } catch (err) {
      this.loading = false;
      this.stopStreamOnly();
      const name = err instanceof Error ? err.name : '';
      let msg = '无法开启摄像头手势，请检查摄像头权限或本地模型文件';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        msg = '未授予摄像头权限，可继续使用触屏/鼠标互动';
      } else if (name === 'NotFoundError') {
        msg = '未检测到可用摄像头设备';
      }
      this.callbacks.onStatusChange('error', msg);
      return false;
    }
  }

  public disable(): void {
    this.active = false;
    this.loading = false;
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.stopStreamOnly();
    this.pinchGate.reset();
    this.freezeGate.reset();
    this.lastOrbitPalm = null;
    this.callbacks.onCursorUpdate({ visible: false, x: 0, y: 0, mode: 'idle' });
    this.callbacks.onStatusChange('off', '已关闭摄像头手势');
  }

  private stopStreamOnly(): void {
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    if (this.video) {
      this.video.pause();
      this.video.srcObject = null;
      this.video = null;
    }
  }

  private startPolling(): void {
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
    }

    let lastVideoTime = -1;
    this.pollTimer = window.setInterval(() => {
      if (!this.active || !this.video || !this.landmarker || document.hidden) return;
      if (this.video.readyState < 2 || this.video.currentTime === lastVideoTime) return;
      lastVideoTime = this.video.currentTime;

      const now = performance.now();
      let result: { landmarks?: LandmarkPoint[][] };
      try {
        result = this.landmarker.detectForVideo(this.video, now);
      } catch {
        return;
      }

      const hands = result.landmarks ?? [];
      if (hands.length === 0) {
        this.pinchGate.update(false, now);
        this.freezeGate.update(false, now);
        this.lastOrbitPalm = null;
        this.callbacks.onCursorUpdate({ visible: false, x: this.smoothX, y: this.smoothY, mode: 'idle' });
        return;
      }

      const classified = hands.map((lm) => classifyHand(lm));
      const openHands = classified.filter((h) => h.pose === 'open');
      const pinchHand = classified.find((h) => h.pose === 'pinch');

      // 1. Both hands open palm -> Toggle Freeze / Resume
      const bothOpen = classified.length >= 2 && openHands.length >= 2;
      if (this.freezeGate.update(bothOpen, now)) {
        this.callbacks.onToggleFreeze();
      }
      if (bothOpen) {
        this.pinchGate.update(false, now);
        this.lastOrbitPalm = null;
        const midX = (1 - (openHands[0].palmCenter.x + openHands[1].palmCenter.x) * 0.5) * window.innerWidth;
        const midY = ((openHands[0].palmCenter.y + openHands[1].palmCenter.y) * 0.5) * window.innerHeight;
        this.callbacks.onCursorUpdate({ visible: true, x: midX, y: midY, mode: 'freeze' });
        return;
      }

      // 2. Single-hand Pinch -> Aim fingertip to open wish bauble or burst firework
      const primary = pinchHand ?? classified[0];
      const rawX = (1 - primary.indexTip.x) * window.innerWidth;
      const rawY = primary.indexTip.y * window.innerHeight;
      this.smoothX += (rawX - this.smoothX) * 0.42;
      this.smoothY += (rawY - this.smoothY) * 0.42;

      const isPinching = Boolean(pinchHand);
      if (this.pinchGate.update(isPinching, now)) {
        this.callbacks.onPinch(this.smoothX, this.smoothY);
      }

      if (isPinching) {
        this.lastOrbitPalm = null;
        this.callbacks.onCursorUpdate({
          visible: true,
          x: this.smoothX,
          y: this.smoothY,
          mode: 'pinch',
        });
        return;
      }

      // 3. Single-hand Open Palm gentle glide -> smoothly orbit the 3D Christmas tree
      if (classified.length === 1 && openHands.length === 1) {
        const palm = openHands[0].palmCenter;
        const mirroredX = 1 - palm.x;
        const mirroredY = palm.y;
        if (this.lastOrbitPalm) {
          const dx = mirroredX - this.lastOrbitPalm.x;
          const dy = mirroredY - this.lastOrbitPalm.y;
          if (Math.hypot(dx, dy) > 0.004) {
            this.callbacks.onOrbitDelta(dx, dy);
          }
        }
        this.lastOrbitPalm = { x: mirroredX, y: mirroredY };
        this.callbacks.onCursorUpdate({
          visible: true,
          x: this.smoothX,
          y: this.smoothY,
          mode: 'orbit',
        });
        return;
      }

      this.lastOrbitPalm = null;
      this.callbacks.onCursorUpdate({
        visible: true,
        x: this.smoothX,
        y: this.smoothY,
        mode: 'idle',
      });
    }, 68);
  }

  public dispose(): void {
    this.disable();
    if (this.landmarker) {
      this.landmarker.close();
      this.landmarker = null;
    }
  }
}
