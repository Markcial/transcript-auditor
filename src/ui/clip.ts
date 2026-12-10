// Minimal surface of an HTMLMediaElement that clip playback needs (keeps clip.ts testable).
export interface MediaLike {
  currentTime: number;
  play(): Promise<void> | void;
  pause(): void;
  addEventListener(type: "timeupdate", listener: () => void): void;
  removeEventListener(type: "timeupdate", listener: () => void): void;
}

// Play the cited clip: seek to its start, play, and pause once playback reaches the end
//. Nothing is cut or re-encoded.
export function playClip(media: MediaLike, startSec: number, endSec: number): void {
  media.currentTime = startSec;
  const onUpdate = () => {
    if (media.currentTime >= endSec) {
      media.pause();
      media.removeEventListener("timeupdate", onUpdate);
    }
  };
  media.addEventListener("timeupdate", onUpdate);
  void media.play();
}
