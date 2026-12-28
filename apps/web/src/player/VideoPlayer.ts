import type { EpisodeDetail, SubtitleTrack, VideoSource } from '../shared/types';
import { esc, formatTime, ICONS } from '../shared/utils';

interface SubtitleCue {
  start: number;
  end: number;
  text: string;
}

function parseTimestamp(raw: string): number {
  const clean = raw.trim().replace(',', '.');
  const parts = clean.split(':').map(Number);
  if (parts.length === 3) {
    return (parts[0] ?? 0) * 3600 + (parts[1] ?? 0) * 60 + (parts[2] ?? 0);
  }
  if (parts.length === 2) {
    return (parts[0] ?? 0) * 60 + (parts[1] ?? 0);
  }
  return 0;
}

export function parseVttCues(rawText: string): SubtitleCue[] {
  const normalized = rawText
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');
  const blocks = normalized.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];

  for (const block of blocks) {
    const lines = block.trim().split('\n');
    if (lines.length === 0) continue;
    if (lines[0]?.startsWith('WEBVTT') || lines[0]?.startsWith('NOTE')) continue;

    let timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;
    const timeLine = lines[timeLineIdx]!;
    const [startRaw, endRaw] = timeLine.split('-->');
    if (!startRaw || !endRaw) continue;

    const start = parseTimestamp(startRaw.trim().split(/\s+/)[0] ?? '0');
    const end = parseTimestamp(endRaw.trim().split(/\s+/)[0] ?? '0');
    const text = lines
      .slice(timeLineIdx + 1)
      .join('\n')
      .replace(/<[^>]+>/g, '')
      .trim();
    if (text && end > start) {
      cues.push({ start, end, text });
    }
  }
  return cues;
}

export interface PlayerCallbacks {
  onProgress: (positionSeconds: number, durationSeconds: number, completed: boolean) => void;
  onPrevEpisode?: () => void;
  onNextEpisode?: () => void;
  onSourceChange?: (source: VideoSource) => void;
}

export class DongStreamPlayer {
  container: HTMLElement;
  episode: EpisodeDetail;
  callbacks: PlayerCallbacks;

  video!: HTMLVideoElement;
  shell!: HTMLElement;
  subLayer!: HTMLElement;
  scrubInput!: HTMLInputElement;
  scrubPlayed!: HTMLElement;
  scrubBuffered!: HTMLElement;
  timeLabel!: HTMLElement;
  playBtn!: HTMLButtonElement;
  centerBtn!: HTMLButtonElement;
  muteBtn!: HTMLButtonElement;
  volSlider!: HTMLInputElement;
  subBtn!: HTMLButtonElement;
  noticeEl!: HTMLElement;
  resumePill!: HTMLElement;
  autoNextOverlay!: HTMLElement;

  sources: VideoSource[];
  subtitles: SubtitleTrack[];
  currentSource: VideoSource | null = null;
  activeSubtitleId: number | null = null;
  subtitleSize: 'sm' | 'md' | 'lg' = 'md';
  cueCache = new Map<number, SubtitleCue[]>();
  activeCues: SubtitleCue[] = [];
  playbackRate = 1;
  initialResumeSeconds = 0;
  lastProgressSyncAt = 0;
  hideControlsTimer: number | null = null;
  autoNextEnabled = true;
  autoNextTimer: number | null = null;
  autoNextCountdown = 0;
  failedSourceIds = new Set<number>();
  keyHandler: (e: KeyboardEvent) => void;
  destroyed = false;

  constructor(
    container: HTMLElement,
    episode: EpisodeDetail,
    initialResumeSeconds: number,
    callbacks: PlayerCallbacks
  ) {
    this.container = container;
    this.episode = episode;
    this.callbacks = callbacks;
    this.sources = episode.sources;
    this.subtitles = episode.subtitles;
    this.initialResumeSeconds = initialResumeSeconds;

    // Pick default source (prefer default MP4 if HLS isn't natively supported)
    const defaultSrc =
      this.sources.find((s) => s.isDefault) ??
      this.sources.find((s) => s.format === 'mp4') ??
      this.sources[0] ??
      null;
    this.currentSource = defaultSrc;

    // Pick default subtitle
    const defaultSub =
      this.subtitles.find((t) => t.isDefault) ??
      this.subtitles.find((t) => t.language === 'id') ??
      this.subtitles[0] ??
      null;
    this.activeSubtitleId = defaultSub ? defaultSub.id : null;

    this.keyHandler = (e: KeyboardEvent) => this.handleKeydown(e);
    this.mount();
  }

  mount(): void {
    const poster = this.episode.thumbnailUrl || this.episode.series.bannerUrl || this.episode.series.posterUrl;
    this.container.innerHTML = `
      <div class="player-shell" id="ds-player-shell" tabindex="0">
        <video
          class="player-video"
          id="ds-video"
          playsinline
          preload="metadata"
          controlsList="nodownload noremoteplayback"
          disableRemotePlayback
          poster="${esc(poster)}"
          crossorigin="anonymous"
        ></video>

        <div class="subtitle-layer" id="ds-sub-layer" aria-live="off"></div>

        <div class="player-resume-pill" id="ds-resume-pill" hidden></div>
        <div class="player-notice" id="ds-player-notice" hidden></div>
        <div class="player-autonext-overlay" id="ds-autonext-overlay" hidden></div>

        <button class="player-center-btn" id="ds-center-play" aria-label="Putar video">
          ${ICONS.play}
        </button>

        <div class="player-controls" id="ds-controls">
          <div class="scrub-wrap">
            <div class="scrub-bar">
              <div class="scrub-buffered" id="ds-buffered" style="width:0%"></div>
              <div class="scrub-played" id="ds-played" style="width:0%"></div>
            </div>
            <input
              type="range"
              id="ds-scrub"
              class="scrub-input"
              min="0"
              max="1000"
              value="0"
              aria-label="Posisi pemutaran video"
            />
          </div>
          <div class="controls-row">
            <div class="controls-left">
              <button class="ctrl-btn" id="ds-play-btn" title="Putar / Jeda (Spasi)" aria-label="Putar atau jeda">
                ${ICONS.play}
              </button>
              <button class="ctrl-btn" id="ds-rw-btn" title="Mundur 10 detik (←)" aria-label="Mundur 10 detik">
                ${ICONS.rewind}
              </button>
              <button class="ctrl-btn" id="ds-fw-btn" title="Maju 10 detik (→)" aria-label="Maju 10 detik">
                ${ICONS.forward}
              </button>
              <button class="ctrl-btn" id="ds-mute-btn" title="Bisukan (M)" aria-label="Bisukan suara">
                ${ICONS.vol}
              </button>
              <input
                type="range"
                id="ds-vol"
                class="vol-slider"
                min="0"
                max="1"
                step="0.05"
                value="1"
                aria-label="Volume suara"
              />
              <span class="ctrl-time" id="ds-time">00:00 / 00:00</span>
            </div>
            <div class="controls-right">
              <button class="ctrl-btn ctrl-btn-text" id="ds-skip-btn" title="Lewati intro">Skip Intro</button>
              ${
                this.subtitles.length > 0
                  ? `<button class="ctrl-btn ${this.activeSubtitleId ? 'active' : ''}" id="ds-sub-btn" title="Subtitle (C)">CC</button>`
                  : ''
              }
              <button class="ctrl-btn" id="ds-rate-btn" title="Kecepatan putar">1x</button>
              ${
                document.pictureInPictureEnabled
                  ? `<button class="ctrl-btn" id="ds-pip-btn" title="Picture-in-Picture" aria-label="Picture in Picture">${ICONS.pip}</button>`
                  : ''
              }
              <button class="ctrl-btn" id="ds-fs-btn" title="Layar penuh (F)" aria-label="Layar penuh">
                ${ICONS.fullscreen}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.shell = this.container.querySelector('#ds-player-shell')!;
    this.video = this.container.querySelector('#ds-video')!;
    this.subLayer = this.container.querySelector('#ds-sub-layer')!;
    this.scrubInput = this.container.querySelector('#ds-scrub')!;
    this.scrubPlayed = this.container.querySelector('#ds-played')!;
    this.scrubBuffered = this.container.querySelector('#ds-buffered')!;
    this.timeLabel = this.container.querySelector('#ds-time')!;
    this.playBtn = this.container.querySelector('#ds-play-btn')!;
    this.centerBtn = this.container.querySelector('#ds-center-play')!;
    this.muteBtn = this.container.querySelector('#ds-mute-btn')!;
    this.volSlider = this.container.querySelector('#ds-vol')!;
    this.subBtn = this.container.querySelector('#ds-sub-btn') as HTMLButtonElement;
    this.noticeEl = this.container.querySelector('#ds-player-notice')!;
    this.resumePill = this.container.querySelector('#ds-resume-pill')!;
    this.autoNextOverlay = this.container.querySelector('#ds-autonext-overlay')!;

    this.bindEvents();
    window.addEventListener('keydown', this.keyHandler);

    if (this.currentSource) {
      this.loadSource(this.currentSource, this.initialResumeSeconds, false);
      if (this.initialResumeSeconds >= 1 && this.initialResumeSeconds < this.episode.durationSeconds - 1) {
        this.showResumePill(this.initialResumeSeconds);
      }
    } else {
      this.showNotice('Belum ada sumber video yang tersedia untuk episode ini.');
    }

    if (this.activeSubtitleId != null) {
      const sub = this.subtitles.find((s) => s.id === this.activeSubtitleId);
      if (sub) void this.loadSubtitleTrack(sub);
    }
  }

  bindEvents(): void {
    const togglePlay = () => {
      if (this.video.paused) {
        void this.video.play().catch(() => {});
      } else {
        this.video.pause();
      }
    };

    this.playBtn.addEventListener('click', togglePlay);
    this.centerBtn.addEventListener('click', togglePlay);
    this.video.addEventListener('click', togglePlay);

    this.container.querySelector('#ds-rw-btn')?.addEventListener('click', () => {
      this.seekRelative(-10);
    });
    this.container.querySelector('#ds-fw-btn')?.addEventListener('click', () => {
      this.seekRelative(10);
    });
    this.container.querySelector('#ds-skip-btn')?.addEventListener('click', () => {
      const dur =
        Number.isFinite(this.video.duration) && this.video.duration > 0
          ? this.video.duration
          : this.episode.durationSeconds;
      const skipSec = Math.min(85, Math.max(5, Math.floor(dur * 0.25)));
      this.seekRelative(skipSec);
      this.showNotice(`Lewati intro +${skipSec} detik`);
    });

    this.muteBtn.addEventListener('click', () => {
      this.video.muted = !this.video.muted;
      this.syncVolumeUi();
    });

    this.volSlider.addEventListener('input', () => {
      const v = Number(this.volSlider.value);
      this.video.volume = v;
      this.video.muted = v === 0;
      this.syncVolumeUi();
    });

    this.scrubInput.addEventListener('input', () => {
      if (!Number.isFinite(this.video.duration) || this.video.duration <= 0) return;
      const ratio = Number(this.scrubInput.value) / 1000;
      this.video.currentTime = ratio * this.video.duration;
      this.updateTimeUi();
    });

    this.subBtn?.addEventListener('click', () => {
      if (this.activeSubtitleId != null) {
        this.setSubtitle(null);
      } else if (this.subtitles[0]) {
        this.setSubtitle(this.subtitles[0].id);
      }
    });

    const rateBtn = this.container.querySelector('#ds-rate-btn') as HTMLButtonElement;
    const rates = [0.5, 0.75, 1, 1.25, 1.5, 2];
    rateBtn?.addEventListener('click', () => {
      const nextIdx = (rates.indexOf(this.playbackRate) + 1) % rates.length;
      this.setPlaybackRate(rates[nextIdx] ?? 1);
      rateBtn.textContent = `${this.playbackRate}x`;
    });

    this.container.querySelector('#ds-pip-btn')?.addEventListener('click', () => {
      if (document.pictureInPictureElement) {
        void document.exitPictureInPicture().catch(() => {});
      } else {
        void this.video.requestPictureInPicture().catch(() => {});
      }
    });

    this.container.querySelector('#ds-fs-btn')?.addEventListener('click', () => {
      this.toggleFullscreen();
    });

    this.video.addEventListener('play', () => {
      this.cancelAutoNext();
      this.shell.classList.add('playing');
      this.playBtn.innerHTML = ICONS.pause;
      this.scheduleHideControls();
    });

    this.video.addEventListener('pause', () => {
      this.shell.classList.remove('playing');
      this.shell.classList.remove('controls-hidden');
      this.playBtn.innerHTML = ICONS.play;
      this.emitProgress(false, true);
    });

    this.video.addEventListener('ended', () => {
      this.shell.classList.remove('playing');
      this.shell.classList.remove('controls-hidden');
      this.playBtn.innerHTML = ICONS.play;
      this.emitProgress(true, true);
      if (this.autoNextEnabled && this.callbacks.onNextEpisode) {
        this.startAutoNextCountdown();
      }
    });

    this.video.addEventListener('timeupdate', () => {
      this.updateTimeUi();
      this.renderSubtitleCue();
      this.emitProgress(false, false);
    });

    this.video.addEventListener('progress', () => {
      this.updateBufferedUi();
    });

    this.video.addEventListener('loadedmetadata', () => {
      this.updateTimeUi();
      this.renderSubtitleCue();
    });

    this.video.addEventListener('error', () => {
      if (this.destroyed) return;
      if (this.currentSource) {
        this.failedSourceIds.add(this.currentSource.id);
      }
      const fallback =
        this.sources.find((s) => s.format === 'mp4' && !this.failedSourceIds.has(s.id)) ??
        this.sources.find((s) => !this.failedSourceIds.has(s.id));
      if (fallback) {
        const resumeAt = this.video.currentTime || 0;
        this.showNotice(
          `Server bermasalah, beralih otomatis ke ${fallback.serverName} (${fallback.quality.toUpperCase()})...`
        );
        this.loadSource(fallback, resumeAt, true);
        return;
      }
      this.showNotice(
        'Format atau server ini gagal diputar di browser Anda. Silakan pilih Server ID-1 (MP4 HD).'
      );
    });

    this.shell.addEventListener('contextmenu', (e) => e.preventDefault());
    this.shell.addEventListener('mousemove', () => this.scheduleHideControls());
    this.shell.addEventListener('touchstart', () => this.scheduleHideControls(), { passive: true });
    this.shell.addEventListener('mouseleave', () => {
      if (!this.video.paused) this.shell.classList.add('controls-hidden');
    });
  }

  handleKeydown(e: KeyboardEvent): void {
    if (this.destroyed) return;
    const target = e.target as HTMLElement | null;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

    if (e.code === 'Space' || e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (this.video.paused) void this.video.play().catch(() => {});
      else this.video.pause();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      this.seekRelative(-10);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      this.seekRelative(10);
    } else if (e.key.toLowerCase() === 'm') {
      this.video.muted = !this.video.muted;
      this.syncVolumeUi();
    } else if (e.key.toLowerCase() === 'f') {
      this.toggleFullscreen();
    } else if (e.key.toLowerCase() === 'c') {
      if (this.activeSubtitleId != null) this.setSubtitle(null);
      else if (this.subtitles[0]) this.setSubtitle(this.subtitles[0].id);
    }
  }

  seekRelative(delta: number): void {
    if (!Number.isFinite(this.video.duration)) return;
    this.video.currentTime = Math.max(0, Math.min(this.video.duration, this.video.currentTime + delta));
    this.updateTimeUi();
    this.renderSubtitleCue();
  }

  toggleFullscreen(): void {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void this.shell.requestFullscreen().catch(() => {});
    }
  }

  scheduleHideControls(): void {
    this.shell.classList.remove('controls-hidden');
    if (this.hideControlsTimer) window.clearTimeout(this.hideControlsTimer);
    if (!this.video.paused) {
      this.hideControlsTimer = window.setTimeout(() => {
        if (!this.video.paused && !this.destroyed) {
          this.shell.classList.add('controls-hidden');
        }
      }, 2800);
    }
  }

  syncVolumeUi(): void {
    this.muteBtn.innerHTML = this.video.muted || this.video.volume === 0 ? ICONS.mute : ICONS.vol;
    this.volSlider.value = this.video.muted ? '0' : String(this.video.volume);
  }

  updateTimeUi(): void {
    const cur = this.video.currentTime || 0;
    const dur = Number.isFinite(this.video.duration) && this.video.duration > 0
      ? this.video.duration
      : this.episode.durationSeconds;
    const ratio = dur > 0 ? Math.min(1, cur / dur) : 0;
    this.scrubPlayed.style.width = `${(ratio * 100).toFixed(2)}%`;
    this.scrubInput.value = String(Math.round(ratio * 1000));
    this.timeLabel.textContent = `${formatTime(cur)} / ${formatTime(dur)}`;
  }

  updateBufferedUi(): void {
    if (!Number.isFinite(this.video.duration) || this.video.duration <= 0) return;
    const b = this.video.buffered;
    if (b.length > 0) {
      const end = b.end(b.length - 1);
      const pct = Math.min(100, (end / this.video.duration) * 100);
      this.scrubBuffered.style.width = `${pct.toFixed(1)}%`;
    }
  }

  showNotice(msg: string | null): void {
    if (!msg) {
      this.noticeEl.hidden = true;
      this.noticeEl.textContent = '';
      return;
    }
    this.noticeEl.textContent = msg;
    this.noticeEl.hidden = false;
    window.setTimeout(() => {
      if (!this.destroyed && this.noticeEl.textContent === msg) {
        this.noticeEl.hidden = true;
      }
    }, 5500);
  }

  showResumePill(seconds: number): void {
    this.resumePill.innerHTML = `${ICONS.clock} <span>Melanjutkan dari ${formatTime(seconds)}</span>`;
    this.resumePill.hidden = false;
    window.setTimeout(() => {
      if (!this.destroyed) this.resumePill.hidden = true;
    }, 4500);
  }

  loadSource(source: VideoSource, seekToSeconds = 0, autoPlay = true): void {
    let active = source;
    this.showNotice(null);

    if (source.format === 'hls') {
      const canNativeHls =
        this.video.canPlayType('application/vnd.apple.mpegurl') !== '' ||
        this.video.canPlayType('application/x-mpegURL') !== '';
      if (!canNativeHls) {
        const mp4Fallback =
          this.sources.find((s) => s.format === 'mp4' && s.quality === '1080p') ??
          this.sources.find((s) => s.format === 'mp4' && s.quality === '720p') ??
          this.sources.find((s) => s.format === 'mp4');
        if (mp4Fallback) {
          active = mp4Fallback;
          this.showNotice(
            'Browser ini memutar otomatis via MP4 HD langsung di dalam player (bebas embed & tanpa keluar halaman).'
          );
        } else {
          this.showNotice(
            'Browser ini tidak mendukung HLS native. Silakan pilih sumber MP4 langsung di bawah.'
          );
        }
      }
    }

    this.currentSource = active;

    const wasMuted = this.video.muted;
    const savedVol = this.video.volume;

    this.video.src = active.url;
    this.video.load();
    this.video.playbackRate = this.playbackRate;
    this.video.volume = savedVol;
    this.video.muted = wasMuted;

    const onReady = () => {
      if (this.destroyed) return;
      if (seekToSeconds > 0 && Number.isFinite(this.video.duration)) {
        this.video.currentTime = Math.min(seekToSeconds, Math.max(0, this.video.duration - 0.3));
      }
      this.updateTimeUi();
      this.renderSubtitleCue();
      if (autoPlay) {
        void this.video.play().catch(() => {});
      }
    };

    if (this.video.readyState >= 1) {
      onReady();
    } else {
      this.video.addEventListener('loadedmetadata', onReady, { once: true });
    }

    this.callbacks.onSourceChange?.(active);
  }

  switchSource(source: VideoSource): void {
    this.cancelAutoNext();
    this.failedSourceIds.delete(source.id);
    const resumeTime = this.video.currentTime || 0;
    const shouldResumePlay = !this.video.paused;
    this.loadSource(source, resumeTime, shouldResumePlay);
  }

  setAutoNext(enabled: boolean): void {
    this.autoNextEnabled = enabled;
    if (!enabled) {
      this.cancelAutoNext();
    }
  }

  startAutoNextCountdown(): void {
    if (!this.callbacks.onNextEpisode || this.destroyed) return;
    this.cancelAutoNext();
    this.autoNextCountdown = 5;

    const render = () => {
      this.autoNextOverlay.hidden = false;
      this.autoNextOverlay.innerHTML = `
        <div class="player-autonext-title">Episode berikutnya dalam ${this.autoNextCountdown} detik</div>
        <div class="player-autonext-actions">
          <button class="btn btn-ghost btn-sm" id="ds-autonext-cancel">Batal</button>
          <button class="btn btn-primary btn-sm" id="ds-autonext-now">Putar Sekarang</button>
        </div>
      `;
      this.autoNextOverlay.querySelector('#ds-autonext-cancel')?.addEventListener('click', () => {
        this.cancelAutoNext();
      });
      this.autoNextOverlay.querySelector('#ds-autonext-now')?.addEventListener('click', () => {
        const goNext = this.callbacks.onNextEpisode;
        this.cancelAutoNext();
        goNext?.();
      });
    };

    render();
    this.autoNextTimer = window.setInterval(() => {
      if (this.destroyed) {
        this.cancelAutoNext();
        return;
      }
      this.autoNextCountdown -= 1;
      if (this.autoNextCountdown <= 0) {
        const goNext = this.callbacks.onNextEpisode;
        this.cancelAutoNext();
        goNext?.();
      } else {
        render();
      }
    }, 1000);
  }

  cancelAutoNext(): void {
    if (this.autoNextTimer != null) {
      window.clearInterval(this.autoNextTimer);
      this.autoNextTimer = null;
    }
    this.autoNextCountdown = 0;
    if (this.autoNextOverlay) {
      this.autoNextOverlay.hidden = true;
      this.autoNextOverlay.innerHTML = '';
    }
  }

  setPlaybackRate(rate: number): void {
    this.playbackRate = rate;
    this.video.playbackRate = rate;
    const btn = this.container.querySelector('#ds-rate-btn');
    if (btn) btn.textContent = `${rate}x`;
  }

  setSubtitleSize(size: 'sm' | 'md' | 'lg'): void {
    this.subtitleSize = size;
    this.renderSubtitleCue();
  }

  setSubtitle(subtitleId: number | null): void {
    this.activeSubtitleId = subtitleId;
    if (this.subBtn) {
      this.subBtn.classList.toggle('active', subtitleId != null);
    }
    if (subtitleId == null) {
      this.activeCues = [];
      this.subLayer.innerHTML = '';
      return;
    }
    const sub = this.subtitles.find((s) => s.id === subtitleId);
    if (sub) {
      void this.loadSubtitleTrack(sub);
    }
  }

  async loadSubtitleTrack(track: SubtitleTrack): Promise<void> {
    if (this.cueCache.has(track.id)) {
      this.activeCues = this.cueCache.get(track.id)!;
      this.renderSubtitleCue();
      return;
    }
    try {
      const res = await fetch(track.url);
      if (!res.ok) return;
      const text = await res.text();
      const cues = parseVttCues(text);
      this.cueCache.set(track.id, cues);
      if (this.activeSubtitleId === track.id && !this.destroyed) {
        this.activeCues = cues;
        this.renderSubtitleCue();
      }
    } catch {
      // ignore subtitle fetch error gracefully
    }
  }

  renderSubtitleCue(): void {
    if (this.activeSubtitleId == null || this.activeCues.length === 0) {
      this.subLayer.innerHTML = '';
      return;
    }
    const t = this.video.currentTime || 0;
    const cue = this.activeCues.find((c) => t >= c.start && t <= c.end);
    if (!cue) {
      this.subLayer.innerHTML = '';
      return;
    }
    const lines = esc(cue.text).replace(/\n/g, '<br />');
    this.subLayer.innerHTML = `<span class="subtitle-cue size-${this.subtitleSize}">${lines}</span>`;
  }

  emitProgress(completed: boolean, force: boolean): void {
    const now = Date.now();
    if (!force && now - this.lastProgressSyncAt < 5000) return;
    const pos = this.video.currentTime || 0;
    const dur = Number.isFinite(this.video.duration) && this.video.duration > 0
      ? this.video.duration
      : this.episode.durationSeconds;
    if (dur <= 0 || (pos < 0.5 && !completed)) return;
    this.lastProgressSyncAt = now;
    this.callbacks.onProgress(pos, dur, completed || pos / dur >= 0.9);
  }

  destroy(): void {
    this.destroyed = true;
    this.cancelAutoNext();
    this.emitProgress(false, true);
    if (this.hideControlsTimer) window.clearTimeout(this.hideControlsTimer);
    window.removeEventListener('keydown', this.keyHandler);
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.load();
  }
}
