import { type BlockDoc, className } from "./types";

export const musicPlayer: BlockDoc = {
  overview:
    "Music player is a self-contained audio panel with morphing artwork, a waveform scrubber, a queue, time-synced lyrics and a five-band equalizer. Use it for podcasts, music tracks, sound libraries or audio previews inside a page. If you are building a voice conversation interface use [Voice assistant](/blocks/voice-assistant), and if you need to browse files in folders use [File manager](/blocks/file-manager).",
  features: [
    "Play, pause, skip forward or back, shuffle, cycle repeat (off, all, one) and change playback speed (`0.75x`, `1x`, `1.25x`, `1.5x`).",
    "Scrub playback with the clickable waveform strip or the timeline slider, and toggle between remaining time and total duration.",
    "Filter the Up next queue to favorites, and save or remove favorites with the heart button.",
    "Follow time-synced lyrics and click any line to seek straight to that timestamp.",
    "Adjust volume or mute, pick an equalizer preset or drag the five frequency bands, and set a sleep timer (`15m`, `30m` or end of track).",
    "Listen to the built-in ambient chord synth when a track has no `audioUrl`, or turn it off with `synthPreview={false}`.",
  ],
  usage: `import {
  MusicPlayerBlock,
  type MusicTrack,
} from "@/components/expressive/blocks/music-player";

const tracks: MusicTrack[] = [
  {
    id: "dawn-loop",
    title: "Dawn Loop",
    artist: "Nora Lin",
    album: "Morning Tapes",
    duration: 192,
    audioUrl: "/audio/dawn-loop.mp3",
    coverUrl: "/covers/dawn-loop.jpg",
    shape: "flower",
    tone: "primary",
    lyrics: [
      { time: 0, text: "First light across the wooden floor" },
      { time: 24, text: "Tape reels turning quietly once more" },
    ],
  },
];

export function Player() {
  return (
    <MusicPlayerBlock
      tracks={tracks}
      defaultTrackId="dawn-loop"
      onTrackChange={(track) => console.log("Now playing:", track.id)}
      onPlayStateChange={(playing, track) => console.log(track.id, playing)}
      onToggleFavorite={(trackId, favorited) =>
        fetch(\`/api/favorites/\${trackId}\`, {
          method: favorited ? "PUT" : "DELETE",
        })
      }
    />
  );
}`,
  guides: [
    {
      title: "Play your own audio files",
      intro: [
        "Pass an array of `MusicTrack` items with `audioUrl` pointing to any audio source the browser `<audio>` element supports. When `audioUrl` is present, the built-in synth stays off and playback syncs to the HTML audio element.",
      ],
      code: `<MusicPlayerBlock
  tracks={tracks}
  synthPreview={false}
  defaultFavorites={savedFavoriteIds}
  onToggleFavorite={(trackId, favorited) => saveFavorite(trackId, favorited)}
/>`,
      tips: [
        "Leave `audioUrl` off during prototyping to test playback controls with the built-in Web Audio synth.",
        "If `tracks` is empty, the block falls back to `DEFAULT_TRACKS`.",
      ],
    },
    {
      title: "Add synced lyrics",
      intro: [
        "Include a sorted `lyrics` array on each track. The active line appears under the track title as a button that opens the Lyrics tab, and clicking any line in that tab seeks to its `time` in seconds.",
      ],
      code: `const track: MusicTrack = {
  id: "harbor-lights",
  title: "Harbor Lights",
  artist: "Kaito Mori",
  album: "Late Ferries",
  duration: 210,
  audioUrl: "/audio/harbor-lights.mp3",
  lyrics: [
    { time: 0, text: "Rain on the ferry window" },
    { time: 16, text: "Lanterns drifting down the pier" },
  ],
};`,
      tips: ["Tracks without `lyrics` show an instrumental empty state inside the Lyrics tab."],
    },
  ],
  props: {
    MusicPlayerBlock: [
      { name: "tracks", type: "MusicTrack[]", default: "DEFAULT_TRACKS", description: "Queue of tracks to play. Built-in sample has 5 tracks." },
      { name: "defaultTrackId", type: "string", default: "first track", description: "Id of the track loaded on mount." },
      { name: "defaultPlaying", type: "boolean", default: "false", description: "Start playing immediately on mount." },
      { name: "defaultFavorites", type: "string[]", default: '["calculated-motion"]', description: "Initial list of favorited track ids." },
      { name: "synthPreview", type: "boolean", default: "true", description: "Plays a soft Web Audio chord synth when a track has no `audioUrl`. Set `false` for silent timer playback." },
      { name: "onTrackChange", type: "(track: MusicTrack) => void", description: "Called when the user selects another track or skips forward or back." },
      { name: "onPlayStateChange", type: "(playing: boolean, track: MusicTrack) => void", description: "Called when the play/pause button or artwork toggles playback." },
      { name: "onToggleFavorite", type: "(trackId: string, favorited: boolean) => void", description: "Called when a track is added to or removed from favorites." },
      className,
    ],
    MusicTrack: [
      { name: "id / title / artist / album", type: "string", description: "Track identifier and display metadata." },
      { name: "duration", type: "number", description: "Track length in seconds." },
      { name: "shape", type: "MaterialShapeName", description: "Shape the artwork morphs into while playing. Defaults to `\"soft-burst\"` when no `coverUrl` is set." },
      { name: "tone", type: '"primary" | "secondary" | "tertiary"', description: "Theme color family for the artwork and ambient tint. Defaults to `\"tertiary\"`." },
      { name: "quality / musicalKey / producer", type: "string", description: "Optional badge and detail labels shown in the header and Audio tab." },
      { name: "bpm", type: "number", description: "Tempo in beats per minute, shown on the sleeve, queue and Audio tab." },
      { name: "chords", type: "number[][]", description: "MIDI chord progression for the built-in synth preview." },
      { name: "coverUrl / audioUrl", type: "string", description: "Optional album cover image URL and audio source URL." },
      { name: "lyrics", type: "LyricLine[]", description: "Optional time-synced lines (`{ time: number, text: string }`)." },
    ],
    LyricLine: [
      { name: "time", type: "number", description: "Start time in seconds when the line becomes active." },
      { name: "text", type: "string", description: "Lyric text shown in the live preview and Lyrics tab." },
    ],
  },
  accessibility: [
    "A visually hidden `aria-live=\"polite\"` region announces playing and paused state along with the track title and artist.",
    "The decorative waveform strip is `aria-hidden`, while the `Slider` directly underneath handles keyboard and screen-reader seeking.",
    "All transport buttons, volume controls, mute toggle, speed menu and equalizer sliders have explicit accessible names.",
    "The active lyric button sets `aria-current=\"true\"`.",
    "With reduced motion enabled, the equalizer bars stay still and the artwork rotation stops.",
  ],
  notes: [
    "Initial playback position starts at 38 seconds (`useState(38)`), not 0.",
    "The five-band equalizer shapes the built-in Web Audio synth only. It is not wired to the `<audio>` element when `audioUrl` is supplied.",
    "`onPlayStateChange` fires only from the play/pause toggle button and artwork button, not when a track finishes, auto-advances, stops from the sleep timer or rejects `play()`.",
    "Skipping back restarts the current track when playback is past 3 seconds.",
    "If you pass custom `tracks`, also pass `defaultFavorites` so the default sample id is not kept in the favorites set.",
  ],
};
