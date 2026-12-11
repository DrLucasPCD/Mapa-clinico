import { useEffect, useRef, useState } from 'react';

export function useBrainNarration(url: string, inactive: boolean) {
  const audio = useRef<HTMLAudioElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{ key: string; unavailable: boolean }>();
  const key = version + ':' + url;
  useEffect(() => {
    const player = audio.current;
    if (!player || !enabled || inactive) return;
    let cancelled = false;
    let watchdog = 0;
    function settle(unavailable: boolean) {
      if (cancelled) return;
      window.clearTimeout(watchdog);
      setResult({ key, unavailable });
    }
    const done = () => settle(false);
    const error = () => settle(true);
    const buffered = () => window.clearTimeout(watchdog);
    player.addEventListener('ended', done);
    player.addEventListener('error', error);
    player.addEventListener('playing', buffered);
    watchdog = window.setTimeout(() => {
      if (!cancelled) { player.pause(); settle(true); }
    }, 12_000);
    player.play().catch(error);
    return () => {
      cancelled = true;
      window.clearTimeout(watchdog);
      player.removeEventListener('ended', done);
      player.removeEventListener('error', error);
      player.removeEventListener('playing', buffered);
      player.pause();
    };
  }, [enabled, inactive, key, url]);

  function start() {
    const player = audio.current;
    if (player) {
      player.currentTime = 0;
      // Unlock audio at the user's gesture; the effect observes the same player.
      player.play().catch(() => {});
    }
    setVersion(value => value + 1);
  }
  return {
    audio, enabled,
    unavailable: enabled && result?.key === key && result.unavailable,
    waiting: enabled && !inactive && result?.key !== key,
    toggle: () => {
      if (enabled) audio.current?.pause(); else start();
      setEnabled(!enabled);
    },
    replay: start,
  };
}
