export function hearthSound(onBlocked: () => void) {
  const recording = new Audio();
  recording.src = recording.canPlayType("audio/ogg; codecs=vorbis") ? "/fireplace.ogg" : "/fireplace.wav";
  recording.loop = true;
  recording.volume = 0.27;
  return {
    set(enabled: boolean) {
      if (enabled) void recording.play().catch(onBlocked);
      else recording.pause();
    },
    dispose() {
      recording.pause();
      recording.removeAttribute("src");
      recording.load();
    },
  };
}
