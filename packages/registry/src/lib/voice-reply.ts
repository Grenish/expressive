export interface VoiceReply {
  text: string;
  /** A browser-decodable recording. Cross-origin URLs must allow CORS. */
  audioUrl?: string;
}

interface Recording extends VoiceReply {
  clockParts?: number[];
}

const samples = {
  plan: "Start with one thing you’d like to finish today. Give it 25 uninterrupted minutes, take a short walk, then decide what deserves your next hour.",
  story:
    "Every night, a lighthouse keeper sent a flash toward the moon. After forty years, she retired. On her first night home, the moon blinked twice.",
  fact: "An octopus has three hearts. Two pump blood through its gills, and the third sends it around the rest of its body.",
  welcome:
    "Hi, I’m Sona. I can help you plan your day, tell you a short story, or share a surprising fact. What sounds good?",
  help: "I can help with a few things in this demo. Try asking for a story, a surprising fact, the time, or a plan for your day.",
};

// Kokoro af_heart, rendered offline. The clock recording contains 12 hours,
// 60 minutes and AM/PM, in order. Offsets in milliseconds include the end.
const clock = [
  40, 909, 1821, 2776, 3688, 4643, 5597, 6573, 7485, 8419, 9352, 10349, 11304, 12173, 13021, 13848, 14696, 15587, 16499,
  17453, 18429, 19299, 20211, 20995, 21843, 22669, 23603, 24493, 25405, 26403, 27443, 28333, 29245, 30093, 31027, 31981,
  32936, 33933, 34931, 35971, 37032, 37965, 38963, 39811, 40808, 41805, 42803, 43779, 44797, 45880, 46920, 47917, 48957,
  49784, 50781, 51757, 52733, 53752, 54771, 55811, 56872, 57869, 58888, 59715, 60669, 61688, 62728, 63725, 64765, 65869,
  66952, 67992, 69032, 70179, 71389,
];

export function sampleReply(text: string, base: string | null, name: string): Recording {
  const clip = (id: keyof typeof samples) => ({ text: samples[id], audioUrl: base ? `${base}/${id}.mp3` : undefined });
  if (/\b(plan|focus|day)\b/i.test(text)) return clip("plan");
  if (/\b(story|tale)\b/i.test(text)) return clip("story");
  if (/\b(surprise|fact|ocean)\b/i.test(text)) return clip("fact");
  if (/\btime\b/i.test(text)) {
    const now = new Date();
    const hour = now.getHours() % 12 || 12;
    const minute = now.getMinutes();
    const am = now.getHours() < 12;
    return {
      text: `It’s ${hour}:${String(minute).padStart(2, "0")} ${am ? "AM" : "PM"}.`,
      audioUrl: base ? `${base}/clock.mp3` : undefined,
      clockParts: [hour - 1, 12 + minute, am ? 72 : 73],
    };
  }
  if (name === "Sona" && /\b(hi|hello|hey|sona)\b/i.test(text)) return clip("welcome");
  return clip("help");
}

interface Playback {
  signal: AbortSignal;
  lang: string;
  start: (analyser?: AnalyserNode) => void;
  end: (failed: boolean) => void;
}

/** Some platforms expose the speech API without a functioning speech engine. */
function synthesize(text: string, { signal, lang, start, end }: Playback) {
  if (signal.aborted) return;
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return end(true);
  const voice = new SpeechSynthesisUtterance(text);
  voice.lang = lang;
  const timeout = window.setTimeout(() => end(true), 4000);
  const cancel = () => {
    clearTimeout(timeout);
    window.speechSynthesis.cancel();
  };
  const finish = (failed: boolean) => {
    clearTimeout(timeout);
    signal.removeEventListener("abort", cancel);
    if (!signal.aborted) end(failed);
  };
  signal.addEventListener("abort", cancel, { once: true });
  voice.onstart = () => {
    clearTimeout(timeout);
    if (!signal.aborted) start();
  };
  voice.onend = () => finish(false);
  voice.onerror = () => finish(true);
  try {
    window.speechSynthesis.speak(voice);
  } catch {
    finish(true);
  }
}

export async function playReply({ text, audioUrl, clockParts }: Recording, playback: Playback) {
  const { signal, start, end } = playback;
  if (!audioUrl || !window.AudioContext) return synthesize(text, playback);

  // Resume synchronously in the user's gesture. Cancel stalled loads as well
  // as scheduled audio when the listener stops or leaves the conversation.
  const load = new AbortController();
  const timeout = window.setTimeout(() => load.abort(), 8000);
  let context: AudioContext | undefined;
  const close = () => {
    clearTimeout(timeout);
    load.abort();
    if (context) void context.close();
    context = undefined;
  };
  signal.addEventListener("abort", close, { once: true });
  try {
    const audio = new AudioContext();
    context = audio;
    await Promise.race([
      audio.resume(),
      new Promise<never>((_, reject) =>
        load.signal.addEventListener("abort", () => reject(load.signal.reason), { once: true }),
      ),
    ]);
    const response = await fetch(audioUrl, { signal: load.signal });
    if (!response.ok) throw new Error("Recording unavailable");
    const buffer = await audio.decodeAudioData(await response.arrayBuffer());
    load.signal.throwIfAborted();
    clearTimeout(timeout);
    const analyser = audio.createAnalyser();
    analyser.fftSize = 512;
    analyser.connect(audio.destination);
    let when = audio.currentTime;
    const parts = clockParts ?? [null];
    parts.forEach((part, index) => {
      const source = audio.createBufferSource();
      source.buffer = buffer;
      source.connect(analyser);
      const offset = part === null ? 0 : clock[part]! / 1000;
      const duration = part === null ? buffer.duration : clock[part + 1]! / 1000 - offset;
      if (index === parts.length - 1) source.onended = () => end(false);
      source.start(when, offset, duration);
      when += duration;
    });
    start(analyser);
  } catch {
    close();
    synthesize(text, playback);
  }
}
