import { SONGS, WISH_SLIPS, getSongMeta, type CardConfig, type SongId } from './cardConfig';

export interface UIActions {
  onLightUp: () => void;
  onToggleMusic: () => boolean;
  onSelectSong: (song: SongId) => void;
  onToggleNebula: () => boolean;
  onCaptureSnapshot: () => Promise<string>;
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
  private isPure = false;
  private isExpanded = false;
  private musicPopoverOpen = false;
  private openedWishes = new Set<number>();

  private toastTimer: number | null = null;
  private latestSnapshotUrl = '';

  private openingEl!: HTMLElement;
  private hudEl!: HTMLElement;
  private topRecipientEl!: HTMLElement;
  private greetingBodyEl!: HTMLElement;
  private greetingFromEl!: HTMLElement;
  private greetingExpandBtn!: HTMLButtonElement;
  private musicBtn!: HTMLButtonElement;
  private nebulaBtn!: HTMLButtonElement;
  private musicPopoverEl!: HTMLElement;
  private musicTogglePill!: HTMLButtonElement;
  private wishModalEl!: HTMLElement;
  private wishTagEl!: HTMLElement;
  private wishTitleEl!: HTMLElement;
  private wishTextEl!: HTMLElement;
  private wishProgressEl!: HTMLElement;
  private snapshotModalEl!: HTMLElement;
  private snapshotImgEl!: HTMLImageElement;
  private toastEl!: HTMLElement;

  constructor(root: HTMLElement, initialConfig: CardConfig, actions: UIActions) {
    this.root = root;
    this.config = { ...initialConfig };
    this.actions = actions;

    this.render();
    this.bindEvents();
    this.syncContent();
  }

  private render(): void {
    this.root.innerHTML = `
      <!-- Opening Ritual Overlay -->
      <div class="opening-overlay" id="opening-overlay">
        <div class="opening-card">
          <div class="opening-star">✦</div>
          <h1 class="opening-kicker">Merry Christmas</h1>
          <p class="opening-to" id="opening-to">致 ${escapeHtml(this.config.to)}</p>
          <p class="opening-desc">漫天银蓝雪晶与暖金星尘已为你凝结，轻触点亮极光冬夜里的 3D 圣诞树。</p>
          <button class="lightup-btn" id="lightup-btn" type="button">
            <span>✦</span>
            <span>点击点亮圣诞树</span>
          </button>
          <p class="opening-audio-note">建议开启声音 · 附带冬夜八音盒旋律</p>
        </div>
      </div>

      <!-- Main HUD -->
      <div class="hud-layer" id="hud-layer">
        <header class="top-header">
          <h1 class="top-title">Merry Christmas</h1>
          <div class="top-recipient">
            <span class="star-dot">✦</span>
            <span id="top-recipient-text"></span>
            <span class="star-dot">✦</span>
          </div>
        </header>

        <!-- Compact Glass Icon Dock -->
        <nav class="action-dock" aria-label="贺卡控制工具栏">
          <button class="dock-btn is-active" id="btn-music" type="button" aria-label="圣诞八音盒">
            <svg viewBox="0 0 24 24" class="music-icon">
              <path d="M9 18V5l12-2v13" />
              <circle cx="6" cy="18" r="3" />
              <circle cx="18" cy="16" r="3" />
            </svg>
            <span class="dock-tip">八音盒与切歌</span>
          </button>

          <button class="dock-btn" id="btn-nebula" type="button" aria-label="星云变换">
            <svg viewBox="0 0 24 24">
              <path d="M12 3l1.9 5.3L19 10.2l-5.1 1.9L12 17.4l-1.9-5.3L5 10.2l5.1-1.9z" />
              <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" />
            </svg>
            <span class="dock-tip">星云散开 / 聚合</span>
          </button>

          <button class="dock-btn" id="btn-snapshot" type="button" aria-label="保存贺卡纪念图">
            <svg viewBox="0 0 24 24">
              <path d="M4 7h4l2-2h4l2 2h4v12H4z" />
              <circle cx="12" cy="13" r="3.5" />
            </svg>
            <span class="dock-tip">保存纪念图</span>
          </button>

          <button class="dock-btn" id="btn-pure" type="button" aria-label="纯净赏树模式">
            <svg viewBox="0 0 24 24">
              <path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z" />
              <circle cx="12" cy="12" r="2.8" />
            </svg>
            <span class="dock-tip">纯净赏树</span>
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

        <!-- Bottom Minimalist Translucent Greeting Card -->
        <section class="greeting-wrap" aria-label="圣诞祝福语">
          <div class="interaction-hint" id="interaction-hint">
            拖拽旋转 · 双击化作星河 · 点击树顶星或微光挂球
          </div>
          <div class="greeting-card">
            <p class="greeting-body" id="greeting-body"></p>
            <div class="greeting-footer">
              <button class="greeting-expand-btn" id="greeting-expand-btn" type="button" hidden>展开全文</button>
              <span class="greeting-from" id="greeting-from"></span>
            </div>
          </div>
        </section>

        <!-- Pure Mode Restore Button -->
        <button class="pure-restore-btn" id="pure-restore-btn" type="button">✦ 恢复界面</button>
      </div>

      <!-- Wish Slip Modal -->
      <div class="modal-backdrop" id="wish-modal" role="dialog" aria-modal="true">
        <div class="modal-sheet wish-sheet" id="wish-sheet">
          <button class="modal-close" type="button" data-close="wish-modal" aria-label="关闭">✕</button>
          <span class="wish-tag" id="wish-tag"></span>
          <h2 class="wish-title" id="wish-title"></h2>
          <p class="wish-text" id="wish-text"></p>
          <p class="wish-progress" id="wish-progress"></p>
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
    this.topRecipientEl = this.root.querySelector('#top-recipient-text')!;
    this.greetingBodyEl = this.root.querySelector('#greeting-body')!;
    this.greetingFromEl = this.root.querySelector('#greeting-from')!;
    this.greetingExpandBtn = this.root.querySelector('#greeting-expand-btn')!;
    this.musicBtn = this.root.querySelector('#btn-music')!;
    this.nebulaBtn = this.root.querySelector('#btn-nebula')!;
    this.musicPopoverEl = this.root.querySelector('#music-popover')!;
    this.musicTogglePill = this.root.querySelector('#music-toggle-pill')!;
    this.wishModalEl = this.root.querySelector('#wish-modal')!;
    this.wishTagEl = this.root.querySelector('#wish-tag')!;
    this.wishTitleEl = this.root.querySelector('#wish-title')!;
    this.wishTextEl = this.root.querySelector('#wish-text')!;
    this.wishProgressEl = this.root.querySelector('#wish-progress')!;
    this.snapshotModalEl = this.root.querySelector('#snapshot-modal')!;
    this.snapshotImgEl = this.root.querySelector('#snapshot-img')!;
    this.toastEl = this.root.querySelector('#toast')!;
  }

  private bindEvents(): void {
    this.root.querySelector('#lightup-btn')!.addEventListener('click', () => {
      if (this.isLit) return;
      this.isLit = true;
      this.isPlaying = true;
      this.openingEl.classList.add('is-hidden');
      this.hudEl.classList.add('is-visible');
      this.syncMusicState();
      this.actions.onLightUp();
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

    this.nebulaBtn.addEventListener('click', () => {
      this.setMusicPopoverOpen(false);
      const next = this.actions.onToggleNebula();
      this.setNebulaState(next);
      this.showToast(next ? '已化作漫天冬夜星河 ✦' : '星尘重新凝聚为圣诞树 ✦');
    });

    this.root.querySelector('#btn-snapshot')!.addEventListener('click', async () => {
      this.setMusicPopoverOpen(false);
      this.showToast('正在定格星光纪念图…');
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

    this.root.querySelector('#btn-pure')!.addEventListener('click', () => {
      this.setMusicPopoverOpen(false);
      this.isPure = true;
      this.hudEl.classList.add('is-pure');
    });

    this.root.querySelector('#pure-restore-btn')!.addEventListener('click', () => {
      this.isPure = false;
      this.hudEl.classList.remove('is-pure');
    });

    this.greetingExpandBtn.addEventListener('click', () => {
      this.isExpanded = !this.isExpanded;
      this.greetingBodyEl.classList.toggle('is-clamped', !this.isExpanded);
      this.greetingExpandBtn.textContent = this.isExpanded ? '收起' : '展开全文';
    });

    this.root.querySelectorAll<HTMLElement>('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.close!;
        this.root.querySelector(`#${id}`)?.classList.remove('is-open');
      });
    });

    [this.wishModalEl, this.snapshotModalEl].forEach((modal) => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          modal.classList.remove('is-open');
        }
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.wishModalEl.classList.remove('is-open');
        this.snapshotModalEl.classList.remove('is-open');
        this.setMusicPopoverOpen(false);
        if (this.isPure) {
          this.isPure = false;
          this.hudEl.classList.remove('is-pure');
        }
      }
    });
  }

  private setMusicPopoverOpen(open: boolean): void {
    this.musicPopoverOpen = open;
    this.musicPopoverEl.classList.toggle('is-open', open);
  }

  public syncContent(): void {
    const toText = `致 ${this.config.to}`;
    const openingTo = this.root.querySelector('#opening-to');
    if (openingTo) openingTo.textContent = toText;
    this.topRecipientEl.textContent = toText;

    this.greetingBodyEl.textContent = this.config.msg;
    this.greetingFromEl.textContent = this.config.from ? `—— ${this.config.from}` : '';

    // Show the concise 2-line greeting cleanly in full without needing expand/collapse
    this.isExpanded = true;
    this.greetingBodyEl.classList.remove('is-clamped');
    this.greetingExpandBtn.hidden = true;

    document.title = `Merry Christmas · ${toText}`;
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

  public setNebulaState(isNebula: boolean): void {
    this.isNebula = isNebula;
    this.nebulaBtn.classList.toggle('is-active', this.isNebula);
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

  public showToast(message: string): void {
    this.toastEl.textContent = message;
    this.toastEl.classList.add('is-show');
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
    }
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('is-show');
    }, 2400);
  }
}
