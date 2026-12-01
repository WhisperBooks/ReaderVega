// ReaderVega - epubunum's reader for Vega Fire TV.

import {AudioPlayer} from '@amazon-devices/react-native-w3cmedia';
import {errorText, log} from './Log';

/** What the player is doing, for the screen and the book. */
export interface SoundState {
  /** A player exists. */
  loaded: boolean;
  /** It plays. */
  playing: boolean;
  /** Where it is, seconds. */
  time: number;
  /** How long it is, seconds (0 = not known yet). */
  duration: number;
  /** The speed (playbackRate - it works on Vega 2.0, 2026-12-01). */
  rate: number;
  /** The time is where it was asked to be (false between a load and its first seek). */
  settled: boolean;
  /** It came to its end. */
  ended: boolean;
}

/** Told at every timeupdate and change. */
export type SoundListener = (state: SoundState) => void;

/** A seek not seen in currentTime by then is taken as done anyway, ms (a new file plays in ~0.6 s; a seek far into it takes longer). */
const SETTLE_MS = 8000;

/** The state when there is no player. */
const NONE: SoundState = {
  loaded: false,
  playing: false,
  time: 0,
  duration: 0,
  rate: 1,
  settled: true,
  ended: false,
};

/**
 * The book's sound: one w3cmedia AudioPlayer at a time on an address (the
 * zip 02 - 04 probes: BookManager's http /slice plays with the manifest's
 * cleartext policy; timeupdate every 250 ms; seeking by currentTime;
 * playbackRate 1.25 keeps the voice natural). A clip in the file already
 * loaded is a seek; another file is a new player.
 */
export class Sound {
  /** The player (null when none). */
  private player: AudioPlayer | null = null;
  /** Its address ('' when none). */
  private address = '';
  /** A time to go to once the new player has its metadata (-1 = none). */
  private pendingSeek = -1;
  /** When the pending seek was asked (ms) - settled anyway after SETTLE_MS. */
  private pendingSince = 0;
  /** The player has its metadata (a seek can be made now). */
  private ready = false;
  /** The player's initialize() and src, done ('' when none). */
  private loading: Promise<void> | null = null;
  /** Play once the metadata has come and the seek is set - never before, or the file's start is heard first (zip 31). */
  private playWhenReady = false;
  /** Who is told. */
  private listeners = new Set<SoundListener>();
  /** The state, replaced at every change. */
  private state: SoundState = NONE;

  /**
   * Listens; returns the call that stops listening.
   * @param listener told at every change.
   * @returns a function that removes it.
   */
  listen(listener: SoundListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** The address loaded ('' = none). */
  get url(): string {
    return this.address;
  }

  /** The state now. */
  get current(): SoundState {
    return this.state;
  }

  /**
   * Replaces the state and tells the listeners.
   * @param next the new state.
   */
  private set(next: SoundState): void {
    this.state = next;
    this.listeners.forEach((l) => l(next));
  }

  /**
   * Plays an address from a time: a seek when it is the one loaded, else a
   * new player (the one before let go).
   * @param url the address (BookManager's /slice).
   * @param at seconds into it.
   * @param rate the speed.
   */
  async playFrom(url: string, at: number, rate: number): Promise<void> {
    const p = this.player as any;
    if (p && url === this.address) {
      // the file loaded (or being loaded - a player prepared at an open)
      if (this.loading) {
        await this.loading;
      }
      if (this.player !== p) {
        return;
      }
      try {
        this.pendingSeek = at;
        this.pendingSince = Date.now();
        this.set({...this.state, ended: false, settled: false});
        if (this.ready) {
          p.currentTime = at;
          if (p.paused) {
            p.play();
          }
        } else {
          // the metadata not here yet: played by seekNow, after its seek
          this.playWhenReady = true;
        }
        this.setRate(rate);
      } catch (e) {
        log('sound: seek - ' + errorText(e));
      }
      return;
    }
    await this.load(url, at, rate, true);
  }

  /**
   * Loads an address and seeks it to a time, without playing - at a book's
   * open, so that Play then starts at once (zip 17).
   * @param url the address.
   * @param at seconds into it.
   * @param rate the speed.
   */
  async prepare(url: string, at: number, rate: number): Promise<void> {
    if (this.player && url === this.address) {
      return;
    }
    log(`sound: prepared at ${at.toFixed(2)} s`);
    await this.load(url, at, rate, false);
  }

  /**
   * A new player on an address (the one before let go), sought to a time
   * once it has its metadata.
   * @param url the address.
   * @param at seconds into it.
   * @param rate the speed.
   * @param play play at once (else wait for playFrom).
   */
  private async load(url: string, at: number, rate: number, play: boolean): Promise<void> {
    await this.stop();
    const player = new AudioPlayer();
    this.player = player;
    this.address = url;
    this.ready = false;
    this.pendingSeek = at > 0.05 ? at : -1;
    this.pendingSince = Date.now();
    const q = player as any;
    const update = () => {
      if (this.player !== player) {
        return;
      }
      const time = Number(q.currentTime) || 0;
      let settled = this.pendingSeek < 0;
      if (!settled && (Math.abs(time - this.pendingSeek) < 1.5 || Date.now() - this.pendingSince > SETTLE_MS)) {
        this.pendingSeek = -1;
        settled = true;
      }
      this.set({
        loaded: true,
        playing: !q.paused,
        time,
        duration: Number(q.duration) || 0,
        rate: this.state.rate,
        settled,
        ended: Boolean(q.ended),
      });
    };
    const seekNow = () => {
      if (this.player !== player) {
        return;
      }
      this.ready = true;
      if (this.pendingSeek >= 0) {
        log(`sound: to ${this.pendingSeek.toFixed(2)} s`);
        try {
          q.currentTime = this.pendingSeek;
        } catch (e) {
          log('sound: seek - ' + errorText(e));
        }
      }
      if (this.playWhenReady) {
        this.playWhenReady = false;
        try {
          player.play();
        } catch (e) {
          log('sound: play - ' + errorText(e));
        }
      }
    };
    q.addEventListener('loadedmetadata', seekNow);
    for (const name of ['loadedmetadata', 'playing', 'pause', 'seeked', 'ended', 'timeupdate']) {
      q.addEventListener(name, update);
    }
    // the player's own play / pause - also when not asked by the reader
    // (the system's media keys?) - zip 23, to read in the log
    q.addEventListener('pause', () => {
      if (this.player === player) {
        log(`sound: the player paused at ${(Number(q.currentTime) || 0).toFixed(2)} s`);
      }
    });
    q.addEventListener('playing', () => {
      if (this.player === player) {
        log(`sound: the player plays at ${(Number(q.currentTime) || 0).toFixed(2)} s`);
      }
    });
    for (const name of ['loadedmetadata', 'ended', 'waiting', 'stalled']) {
      q.addEventListener(name, () => {
        if (this.player === player) {
          log(`sound: ${name} at ${(Number(q.currentTime) || 0).toFixed(2)} s`);
        }
      });
    }
    q.addEventListener('error', () => {
      log(`sound: ERROR code ${q.error?.code ?? '?'} ${q.error?.message ?? ''}`);
    });
    this.set({...NONE, rate: this.state.rate, loaded: true, settled: this.pendingSeek < 0});
    const loading = (async () => {
      try {
        await player.initialize();
        if (this.player !== player) {
          return;
        }
        // never autoplay: the start of the file would be heard before the
        // seek - seekNow plays once the metadata is here (zip 31)
        q.autoplay = false;
        this.playWhenReady = play;
        q.src = url;
        this.setRate(rate);
      } catch (e) {
        log('sound: ' + errorText(e));
      }
    })();
    this.loading = loading;
    await loading;
    if (this.loading === loading) {
      this.loading = null;
    }
  }

  /** Pauses. */
  pause(): void {
    const p = this.player as any;
    this.playWhenReady = false;
    if (p && !p.paused) {
      p.pause();
    }
  }

  /**
   * The speed.
   * @param rate 0.5 - 2.0.
   */
  setRate(rate: number): void {
    const p = this.player as any;
    this.set({...this.state, rate});
    if (p) {
      try {
        p.playbackRate = rate;
      } catch (e) {
        log('sound: rate - ' + errorText(e));
      }
    }
  }

  /** Stops and lets go of the player. */
  async stop(): Promise<void> {
    const player = this.player;
    this.player = null;
    this.address = '';
    this.pendingSeek = -1;
    this.ready = false;
    this.playWhenReady = false;
    this.loading = null;
    this.set({...NONE, rate: this.state.rate});
    if (!player) {
      return;
    }
    try {
      player.pause();
      await (player as any).deinitialize();
    } catch (e) {
      log('sound: stop - ' + errorText(e));
    }
  }
}
