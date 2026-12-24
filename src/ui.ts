import { SONGS, WISH_SLIPS, getSongMeta, type CardConfig, type SongId } from './cardConfig';
import type { GestureCursorState } from './gestureController';
import type { TreeTheme } from './scene/treeGeometry';

export interface UIActions {
  onStartExperience: (options: { withMusic: boolean; withGesture: boolean }) => void;
  onToggleMusic: () => boolean;
  onSelectSong: (song: SongId) => void;
  onToggleTheme: () => TreeTheme;
  onToggleGesture: () => Promise<boolean>;
  onToggleNebula: () => boolean;
  onToggleFreeze: () => boolean;
  onReplay: () => void;
  onCaptureSnapshot: () => Promise<string>;
  onTriggerHarbinEgg: () => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export class CardUI {
  private root: HTMLElement;
  private config: CardConfig;
  private actions: UIActions;

  private isLit = false;
  private isPlaying = false;
  private isNebula = false;
  private isFrozen = false;
  private isPure = false;
  private gestureActive = false;
  private theme: TreeTheme = 'emerald';
  private musicPopoverOpen = false;
  private openedWishes = new Set<number>();

  private toastTimer: number | null = null;
  private latestSnapshotUrl = '';

  private openingEl!: HTMLElement;
  private hudEl!: HTMLElement;
  private musicBtn!: HTMLButtonElement;
  private themeBtn!: HTMLButtonElement;
  private gestureBtn!: HTMLButtonElement;
  private gesturePillBtn!: HTMLButtonElement;
  private nebulaBtn!: HTMLButtonElement;
  private freezeBtn!: HTMLButtonElement;
  private bottomHintEl!: HTMLElement;
  private gestureCursorEl!: HTMLElement;
  private musicPopoverEl!: HTMLElement;
  private musicTogglePill!: HTMLButtonElement;
  private wishModalEl!: HTMLElement;
  private wishTagEl!: HTMLElement;
  private wishTitleEl!: HTMLElement;
  private wishTextEl!: HTMLElement;
  private wishProgressEl!: HTMLElement;
  private harbinModalEl!: HTMLElement;
  private snapshotModalEl!: HTMLElement;
  private snapshotImgEl!: HTMLImageElement;
  private toastEl!: HTMLElement;

  constructor(root: HTMLElement, initialConfig: CardConfig, actions: UIActions) {
    this.root = root;
    this.config = { ...initialConfig };
    this.actions = actions;

    this.render();
    this.bindEvents();
    this.syncAll();
  }

  private render(): void {
    this.root.innerHTML = `
      <!-- Opening Ritual Card (stardust-christmas style) -->
      <div class="opening-overlay" id="opening-overlay">
        <div class="opening-card">
          <div class="opening-star">✦</div>
          <h1 class="opening-kicker">A Christmas Wish</h1>
          <p class="opening-to">致 ${escapeHtml(this.config.to)}</p>
          <p class="opening-desc">为你点亮一棵极光冬夜里的 3D 粒子圣诞树，附带 8 枚可点击的星光寄语签。</p>
          <div class="opening-actions">
            <button class="lightup-btn" id="btn-open-sound" type="button">
              <span>✦</span>
              <span>拆开礼物 · 听原声</span>
            </button>
            <div class="opening-sub-row">
              <button class="opening-secondary-btn" id="btn-open-muted" type="button">静音观看</button>
              <button class="opening-secondary-btn" id="btn-open-gesture" type="button">✦ 开启手势</button>
            </div>
          </div>
          <p class="opening-privacy-note">手势识别 100% 本地运行 · 相机画面不上传</p>
        </div>
      </div>

      <!-- Cinema Minimalist HUD -->
      <div class="hud-layer" id="hud-layer">
        <header class="brand-corner">
          <button class="brand-trigger" id="btn-harbin-egg" type="button" title="发现隐藏彩蛋 ❄">
            <span class="brand-title">Noah</span>
            <span class="brand-sub">星尘圣诞夜 <span class="harbin-flake" aria-hidden="true">❄</span></span>
          </button>
        </header>

        <!-- Top-Right Compact Glass Dock -->
        <nav class="action-dock" aria-label="贺卡控制工具栏">
          <button class="dock-btn" id="btn-music" type="button" aria-label="冬夜八音盒">
            <svg viewBox="0 0 24 24">
              <path d="M9 18V5l12-2v13" />
              <circle cx="6" cy="18" r="3" />
              <circle cx="18" cy="16" r="3" />
            </svg>
            <span class="dock-tip">八音盒与切歌</span>
          </button>

          <button class="dock-btn" id="btn-theme" type="button" aria-label="切换松绿与银蓝主题">
            <svg viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="8" />
              <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" opacity="0.45" />
            </svg>
            <span class="dock-tip" id="tip-theme">切换银蓝冰雪风</span>
          </button>

          <button class="dock-btn" id="btn-gesture" type="button" aria-label="开启或关闭摄像头手势">
            <svg viewBox="0 0 24 24">
              <path d="M18 11V6a2 2 0 0 0-4 0v4" />
              <path d="M14 10V4a2 2 0 0 0-4 0v6" />
              <path d="M10 10.5V5a2 2 0 0 0-4 0v8" />
              <path d="M6 12v-1a2 2 0 0 0-4 0v3a8 8 0 0 0 16 0v-3a2 2 0 0 0-4 0" />
            </svg>
            <span class="dock-tip" id="tip-gesture">开启摄像头手势</span>
          </button>

          <button class="dock-btn" id="btn-nebula" type="button" aria-label="星云散开或聚合">
            <svg viewBox="0 0 24 24">
              <path d="M12 3l1.9 5.3L19 10.2l-5.1 1.9L12 17.4l-1.9-5.3L5 10.2l5.1-1.9z" />
              <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" />
            </svg>
            <span class="dock-tip">星云散开 / 聚合</span>
          </button>

          <button class="dock-btn" id="btn-freeze" type="button" aria-label="定格或继续">
            <svg viewBox="0 0 24 24" id="icon-freeze">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
            <span class="dock-tip" id="tip-freeze">定格画面 (Space)</span>
          </button>

          <button class="dock-btn" id="btn-replay" type="button" aria-label="重播演出">
            <svg viewBox="0 0 24 24">
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            <span class="dock-tip">重播点亮演出 (R)</span>
          </button>

          <button class="dock-btn" id="btn-snapshot" type="button" aria-label="保存贺卡纪念图">
            <svg viewBox="0 0 24 24">
              <path d="M4 7h4l2-2h4l2 2h4v12H4z" />
              <circle cx="12" cy="13" r="3.5" />
            </svg>
            <span class="dock-tip">保存高清纪念图</span>
          </button>

          <button class="dock-btn" id="btn-pure" type="button" aria-label="纯净赏树">
            <svg viewBox="0 0 24 24">
              <path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z" />
              <circle cx="12" cy="12" r="2.8" />
            </svg>
            <span class="dock-tip">净屏赏树 (H)</span>
          </button>
        </nav>

        <!-- Music Track Popover -->
        <div class="music-popover" id="music-popover">
          <div class="music-popover-head">
            <span class="music-popover-title">✦ 冬夜八音盒</span>
            <button class="music-toggle-pill" id="music-toggle-pill" type="button">暂停</button>
          </div>
          <div class="song-list" id="song-list">
            ${SONGS.map(
              (s) => `
              <button class="song-item" type="button" data-song="${s.id}">
                <span class="song-item-name">${escapeHtml(s.shortTitle)} · ${escapeHtml(s.title)}</span>
                <span class="song-item-sub">${escapeHtml(s.subtitle)}</span>
              </button>
            `
            ).join('')}
          </div>
        </div>

        <!-- Bottom Whisper-Light Hint Bar (Unobstructed Tree & Reflective Lake!) -->
        <footer class="bottom-hint-bar">
          <button class="gesture-pill-btn" id="btn-gesture-pill" type="button">✦ 开启手势</button>
          <div class="bottom-hint-text" id="bottom-hint-text">
            拖动环视 · 点击放烟花或拆星光签 · 空格定格 · H 净屏
          </div>
        </footer>

        <!-- Pure Mode Restore Pill -->
        <button class="pure-restore-btn" id="pure-restore-btn" type="button">✦ 恢复界面</button>
      </div>

      <!-- Air-Pinch Fingertip Starlight Cursor -->
      <div class="gesture-cursor" id="gesture-cursor" data-mode="idle"></div>

      <!-- Wish Slip Modal (8 Starlight Blessings) -->
      <div class="modal-backdrop" id="wish-modal" role="dialog" aria-modal="true">
        <div class="modal-sheet wish-sheet">
          <button class="modal-close" type="button" data-close="wish-modal" aria-label="关闭">✕</button>
          <span class="wish-tag" id="wish-tag"></span>
          <h2 class="wish-title" id="wish-title"></h2>
          <p class="wish-text" id="wish-text"></p>
          <p class="wish-progress" id="wish-progress"></p>
        </div>
      </div>

      <!-- Harbin Winter Night Hidden Easter Egg Keepsake Modal -->
      <div class="modal-backdrop" id="harbin-modal" role="dialog" aria-modal="true">
        <div class="modal-sheet harbin-sheet">
          <button class="modal-close" type="button" data-close="harbin-modal" aria-label="关闭">✕</button>
          <div class="harbin-emblem" aria-hidden="true">
            <svg viewBox="0 0 220 92" fill="none" xmlns="http://www.w3.org/2000/svg">
              <!-- Delicate St. Sophia Cathedral onion domes line art -->
              <g stroke="url(#harbinGold)" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
                <!-- Horizon line -->
                <path d="M18 82H202" opacity="0.45" />
                <!-- Central grand onion dome & spire -->
                <path d="M110 8V18M106 12H114" />
                <path d="M110 18C101 25 96 34 100 42H120C124 34 119 25 110 18Z" fill="rgba(255,217,140,0.12)" />
                <path d="M98 42L92 58H128L122 42" />
                <path d="M90 58V82M130 58V82" />
                <!-- Arched glowing central window -->
                <path d="M105 82V69A5 5 0 0 1 115 69V82" fill="rgba(255,198,104,0.28)" />
                <!-- Left & right flanking onion domes -->
                <path d="M72 30V36M69.5 33H74.5" />
                <path d="M72 36C66.5 40.5 64 46 66.5 51H77.5C80 46 77.5 40.5 72 36Z" fill="rgba(196,228,255,0.14)" />
                <path d="M64 51V82M80 51V82M64 60H90" />
                <path d="M148 30V36M145.5 33H150.5" />
                <path d="M148 36C142.5 40.5 140 46 142.5 51H153.5C156 46 153.5 40.5 148 36Z" fill="rgba(196,228,255,0.14)" />
                <path d="M140 51V82M156 51V82M130 60H156" />
              </g>
              <!-- Adorable tiny red-scarf Harbin snowman beside cathedral -->
              <g transform="translate(173, 56)">
                <circle cx="0" cy="18" r="8.5" fill="rgba(240,248,255,0.88)" />
                <circle cx="0" cy="5.5" r="5.8" fill="rgba(248,252,255,0.94)" />
                <path d="M-5.5 10.5C-2 12.5 2 12.5 5.5 10.5" stroke="#e03646" stroke-width="2.6" stroke-linecap="round" />
                <path d="M3.2 11.4L4.5 18.2" stroke="#e03646" stroke-width="2.2" stroke-linecap="round" />
                <path d="M-4.6 1.2L0 -5.5L4.6 1.2Z" fill="#e03646" />
                <circle cx="0" cy="-6" r="1.7" fill="#ffffff" />
              </g>
              <!-- Subtle twinkling snowflakes -->
              <circle cx="38" cy="24" r="1.4" fill="#d8eeff" opacity="0.85" />
              <circle cx="52" cy="14" r="1.1" fill="#ffe6b2" opacity="0.75" />
              <circle cx="176" cy="20" r="1.4" fill="#d8eeff" opacity="0.85" />
              <circle cx="192" cy="34" r="1.1" fill="#ffe6b2" opacity="0.7" />
              <defs>
                <linearGradient id="harbinGold" x1="18" y1="8" x2="202" y2="82" gradientUnits="userSpaceOnUse">
                  <stop stop-color="#c8e6ff" />
                  <stop offset="0.5" stop-color="#ffe2a8" />
                  <stop offset="1" stop-color="#c8e6ff" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          <span class="harbin-tag">❄ 冰城限定 · 哈尔滨冬夜彩蛋 ❄</span>
          <h2 class="wish-title">从松花江畔，到你眼底的星光</h2>
          <p class="harbin-text">中央大街的面包石接住了冬天的第一场雪，
圣索菲亚教堂在暮色里亮起温柔的暖灯，
音乐长廊的大雪人系着红围巾，替北方的风守着浪漫。

愿哈尔滨这一整季清澈又炽热的雪色，
还有马迭尔般恰到好处的甜，
都穿过漫天星尘，轻轻落在${escapeHtml(this.config.to)}身边。</p>
          <p class="harbin-coord">✦ 远方地平线已为你点亮圣索菲亚教堂星光剪影 · 45.75°N, 126.63°E ✦</p>
        </div>
      </div>

      <!-- Snapshot Poster Modal -->
      <div class="modal-backdrop" id="snapshot-modal" role="dialog" aria-modal="true">
        <div class="modal-sheet snapshot-sheet">
          <button class="modal-close" type="button" data-close="snapshot-modal" aria-label="关闭">✕</button>
          <h2 class="share-heading">专属圣诞纪念图</h2>
          <div class="snapshot-img-wrap">
            <img id="snapshot-img" alt="致小铄同学的 3D 圣诞树贺卡纪念图" />
          </div>
          <p class="snapshot-tip">手机 / 微信内请长按上方图片即可保存到相册</p>
          <button class="btn-primary" id="btn-download-snapshot" type="button">下载高清 PNG 图片</button>
        </div>
      </div>

      <div class="toast" id="toast" role="status" aria-live="polite"></div>
    `;

    this.openingEl = this.root.querySelector('#opening-overlay')!;
    this.hudEl = this.root.querySelector('#hud-layer')!;
    this.musicBtn = this.root.querySelector('#btn-music')!;
    this.themeBtn = this.root.querySelector('#btn-theme')!;
    this.gestureBtn = this.root.querySelector('#btn-gesture')!;
    this.gesturePillBtn = this.root.querySelector('#btn-gesture-pill')!;
    this.nebulaBtn = this.root.querySelector('#btn-nebula')!;
    this.freezeBtn = this.root.querySelector('#btn-freeze')!;
    this.bottomHintEl = this.root.querySelector('#bottom-hint-text')!;
    this.gestureCursorEl = this.root.querySelector('#gesture-cursor')!;
    this.musicPopoverEl = this.root.querySelector('#music-popover')!;
    this.musicTogglePill = this.root.querySelector('#music-toggle-pill')!;
    this.wishModalEl = this.root.querySelector('#wish-modal')!;
    this.wishTagEl = this.root.querySelector('#wish-tag')!;
    this.wishTitleEl = this.root.querySelector('#wish-title')!;
    this.wishTextEl = this.root.querySelector('#wish-text')!;
    this.wishProgressEl = this.root.querySelector('#wish-progress')!;
    this.harbinModalEl = this.root.querySelector('#harbin-modal')!;
    this.snapshotModalEl = this.root.querySelector('#snapshot-modal')!;
    this.snapshotImgEl = this.root.querySelector('#snapshot-img')!;
    this.toastEl = this.root.querySelector('#toast')!;
  }

  private startWithOptions(withMusic: boolean, withGesture: boolean): void {
    if (this.isLit) return;
    this.isLit = true;
    this.isPlaying = withMusic;
    this.openingEl.classList.add('is-hidden');
    this.hudEl.classList.add('is-visible');
    this.syncMusicState();
    this.actions.onStartExperience({ withMusic, withGesture });
  }

  private bindEvents(): void {
    this.root.querySelector('#btn-open-sound')!.addEventListener('click', () => {
      this.startWithOptions(true, false);
    });
    this.root.querySelector('#btn-open-muted')!.addEventListener('click', () => {
      this.startWithOptions(false, false);
    });
    this.root.querySelector('#btn-open-gesture')!.addEventListener('click', () => {
      this.startWithOptions(true, true);
    });

    this.musicBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setMusicPopoverOpen(!this.musicPopoverOpen);
    });

    this.musicTogglePill.addEventListener('click', (e) => {
      e.stopPropagation();
      this.isPlaying = this.actions.onToggleMusic();
      this.syncMusicState();
      this.showToast(this.isPlaying ? '冬夜八音盒已开启 ♪' : '已暂停背景音乐');
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-song]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const songId = btn.dataset.song as SongId;
        this.config.song = songId;
        this.isPlaying = true;
        this.actions.onSelectSong(songId);
        this.syncMusicState();
        this.showToast(`正在播放《${getSongMeta(songId).shortTitle}》♪`);
      });
    });

    document.addEventListener('pointerdown', (e) => {
      if (!this.musicPopoverOpen) return;
      const target = e.target as Node;
      if (!this.musicPopoverEl.contains(target) && !this.musicBtn.contains(target)) {
        this.setMusicPopoverOpen(false);
      }
    });

    this.themeBtn.addEventListener('click', () => {
      this.setMusicPopoverOpen(false);
      this.theme = this.actions.onToggleTheme();
      this.syncThemeState();
      this.showToast(this.theme === 'emerald' ? '已切换：翡翠松绿鎏金风 ✦' : '已切换：浪漫银蓝冰雪风 ✦');
    });

    const handleGestureToggle = async (): Promise<void> => {
      this.setMusicPopoverOpen(false);
      await this.actions.onToggleGesture();
    };
    this.gestureBtn.addEventListener('click', handleGestureToggle);
    this.gesturePillBtn.addEventListener('click', handleGestureToggle);

    this.nebulaBtn.addEventListener('click', () => {
      this.setMusicPopoverOpen(false);
      const next = this.actions.onToggleNebula();
      this.setNebulaState(next);
      this.showToast(next ? '已化作漫天冬夜星河 ✦' : '星尘重新凝聚为圣诞树 ✦');
    });

    this.freezeBtn.addEventListener('click', () => {
      this.setMusicPopoverOpen(false);
      const frozen = this.actions.onToggleFreeze();
      this.setFrozenState(frozen);
      this.showToast(frozen ? '已定格当前画面 · 可自由环视缩放' : '已恢复灵动旋转');
    });

    this.root.querySelector('#btn-replay')!.addEventListener('click', () => {
      this.setMusicPopoverOpen(false);
      this.setFrozenState(false);
      this.setNebulaState(false);
      this.actions.onReplay();
      this.showToast('重新为你点亮整棵圣诞树 ✦');
    });

    this.root.querySelector('#btn-snapshot')!.addEventListener('click', async () => {
      this.setMusicPopoverOpen(false);
      this.showToast('正在定格高清纪念图…');
      try {
        const dataUrl = await this.actions.onCaptureSnapshot();
        this.latestSnapshotUrl = dataUrl;
        this.snapshotImgEl.src = dataUrl;
        this.snapshotModalEl.classList.add('is-open');
      } catch {
        this.showToast('生成图片失败，请直接截屏留念');
      }
    });

    this.root.querySelector('#btn-download-snapshot')!.addEventListener('click', () => {
      if (!this.latestSnapshotUrl) return;
      const a = document.createElement('a');
      a.href = this.latestSnapshotUrl;
      a.download = `christmas-card-${this.config.to}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      this.showToast('已开始下载纪念图 ✦');
    });

    this.root.querySelector('#btn-harbin-egg')!.addEventListener('click', () => {
      this.setMusicPopoverOpen(false);
      this.actions.onTriggerHarbinEgg();
    });

    this.root.querySelector('#btn-pure')!.addEventListener('click', () => {
      this.setMusicPopoverOpen(false);
      this.setPureMode(true);
    });

    this.root.querySelector('#pure-restore-btn')!.addEventListener('click', () => {
      this.setPureMode(false);
    });

    this.root.querySelectorAll<HTMLElement>('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.close!;
        this.root.querySelector(`#${id}`)?.classList.remove('is-open');
      });
    });

    [this.wishModalEl, this.harbinModalEl, this.snapshotModalEl].forEach((modal) => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          modal.classList.remove('is-open');
        }
      });
    });

    // Keyboard shortcuts matching stardust-christmas (Space = freeze, H = clean screen, R = replay)
    document.addEventListener('keydown', (e) => {
      if (!this.isLit) return;
      if (e.key === 'Escape') {
        this.wishModalEl.classList.remove('is-open');
        this.harbinModalEl.classList.remove('is-open');
        this.snapshotModalEl.classList.remove('is-open');
        this.setMusicPopoverOpen(false);
        if (this.isPure) this.setPureMode(false);
        return;
      }

      if (
        this.wishModalEl.classList.contains('is-open') ||
        this.harbinModalEl.classList.contains('is-open') ||
        this.snapshotModalEl.classList.contains('is-open')
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        const frozen = this.actions.onToggleFreeze();
        this.setFrozenState(frozen);
        this.showToast(frozen ? '已定格当前画面' : '已恢复继续');
      } else if (e.key === 'h' || e.key === 'H') {
        this.setPureMode(!this.isPure);
      } else if (e.key === 'r' || e.key === 'R') {
        this.setFrozenState(false);
        this.setNebulaState(false);
        this.actions.onReplay();
        this.showToast('重新点亮圣诞树 ✦');
      }
    });
  }

  private setMusicPopoverOpen(open: boolean): void {
    this.musicPopoverOpen = open;
    this.musicPopoverEl.classList.toggle('is-open', open);
  }

  private setPureMode(pure: boolean): void {
    this.isPure = pure;
    this.hudEl.classList.toggle('is-pure', pure);
  }

  private syncAll(): void {
    document.title = `Merry Christmas · 致${this.config.to}`;
    this.syncMusicState();
    this.syncThemeState();
    this.syncHintText();
  }

  public syncMusicState(): void {
    this.musicBtn.classList.toggle('is-active', this.isPlaying);
    const svg = this.musicBtn.querySelector('svg');
    if (svg) svg.classList.toggle('music-spin', this.isPlaying);
    this.musicTogglePill.textContent = this.isPlaying ? '暂停' : '继续播放';

    this.root.querySelectorAll<HTMLButtonElement>('[data-song]').forEach((btn) => {
      btn.classList.toggle('is-selected', btn.dataset.song === this.config.song);
    });
  }

  public syncThemeState(): void {
    const tip = this.root.querySelector('#tip-theme');
    if (tip) {
      tip.textContent = this.theme === 'emerald' ? '切换银蓝冰雪风' : '切换翡翠松绿风';
    }
    this.themeBtn.classList.toggle('is-active', this.theme === 'frost');
  }

  public setNebulaState(isNebula: boolean): void {
    this.isNebula = isNebula;
    this.nebulaBtn.classList.toggle('is-active', this.isNebula);
  }

  public setFrozenState(frozen: boolean): void {
    this.isFrozen = frozen;
    this.freezeBtn.classList.toggle('is-active', frozen);
    const icon = this.root.querySelector('#icon-freeze');
    const tip = this.root.querySelector('#tip-freeze');
    if (icon) {
      icon.innerHTML = frozen
        ? '<polygon points="7,5 19,12 7,19" fill="currentColor" stroke="none" />'
        : '<rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" />';
    }
    if (tip) {
      tip.textContent = frozen ? '恢复动态 (Space)' : '定格画面 (Space)';
    }
    this.syncHintText();
  }

  public setGestureStatus(status: 'off' | 'loading' | 'active' | 'error', message?: string): void {
    this.gestureActive = status === 'active';
    this.gestureBtn.classList.toggle('is-active', status === 'active');
    this.gestureBtn.classList.toggle('is-loading', status === 'loading');
    this.gesturePillBtn.classList.toggle('is-active', status === 'active');

    const tip = this.root.querySelector('#tip-gesture');
    if (status === 'loading') {
      this.gesturePillBtn.textContent = '✦ 加载手势模型…';
      if (tip) tip.textContent = '正在加载手势…';
    } else if (status === 'active') {
      this.gesturePillBtn.textContent = '✦ 手势已开启 · 点击关闭';
      if (tip) tip.textContent = '关闭摄像头手势';
    } else {
      this.gesturePillBtn.textContent = '✦ 开启手势';
      if (tip) tip.textContent = '开启摄像头手势';
    }

    if (message) {
      this.showToast(message);
    }
    this.syncHintText();
  }

  public updateGestureCursor(cursor: GestureCursorState): void {
    this.gestureCursorEl.classList.toggle('is-visible', cursor.visible);
    this.gestureCursorEl.dataset.mode = cursor.mode;
    if (cursor.visible) {
      this.gestureCursorEl.style.transform = `translate3d(${cursor.x.toFixed(1)}px, ${cursor.y.toFixed(1)}px, 0)`;
    }
  }

  private syncHintText(): void {
    if (this.isFrozen) {
      this.bottomHintEl.textContent = this.gestureActive
        ? '已定格 · 拖动环视 · 滚轮穿行 · 放下再张开双掌继续'
        : '已定格 · 拖动环视 · 滚轮穿行 · 按空格继续';
      return;
    }
    if (this.gestureActive) {
      this.bottomHintEl.textContent = '捏合指尖放烟花或拆星光签 · 单掌轻移旋转 · 双掌张开定格';
      return;
    }
    this.bottomHintEl.textContent = '拖动环视 · 点击放烟花或拆星光签 · 空格定格 · H 净屏';
  }

  public showWishSlip(wishIndex: number): void {
    this.setMusicPopoverOpen(false);
    const slip = WISH_SLIPS[Math.abs(wishIndex) % WISH_SLIPS.length];
    this.openedWishes.add(slip.id);
    this.wishTagEl.textContent = `✦ ${slip.tag} · 第 ${slip.id} 枚星光签 ✦`;
    this.wishTitleEl.textContent = slip.title;
    this.wishTextEl.textContent = slip.text;
    this.wishProgressEl.textContent =
      this.openedWishes.size >= WISH_SLIPS.length
        ? '你已集齐全部 8 枚圣诞星光签文，愿好运整年相伴 ✦'
        : `已点亮 ${this.openedWishes.size} / ${WISH_SLIPS.length} 枚圣诞星光签文`;
    this.wishModalEl.classList.add('is-open');
  }

  public showHarbinEasterEgg(): void {
    this.setMusicPopoverOpen(false);
    this.harbinModalEl.classList.add('is-open');
  }

  public showToast(message: string): void {
    this.toastEl.textContent = message;
    this.toastEl.classList.add('is-show');
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
    }
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('is-show');
    }, 2600);
  }
}
