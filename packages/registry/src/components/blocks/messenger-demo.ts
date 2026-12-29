import type { Chat, ChatMessage, MessengerLive, Person } from "@/registry/components/blocks/messenger";

/*
 * People, chats and a pretend server, so the Messenger block does something
 * before you connect it. Once you pass `chats` and `people` of your own, delete
 * this file and the lines in messenger.tsx that import it.
 */

/** Where the sample story is up to. Its clock runs on from here. */
export const demoStart = Date.UTC(2026, 11, 29, 18, 42);
const ago = (days: number, hours: number, minutes = 0) => demoStart - ((days * 24 + hours) * 60 + minutes) * 60_000;

/* --------------------------------------------------------------- photos -- */

interface View {
  sky: string[];
  /** Where the sun or moon is, how large, and its color. */
  sun: [x: number, y: number, r: number, color: string];
  /** From the far hills to the near ones. */
  hills: string[];
  water?: string;
  stars?: boolean;
}

/** The same numbers every time, so the server and the browser paint the same picture. */
function dice(seed: number) {
  let state = seed * 7919 + 13;
  return () => (state = (state * 48271) % 2147483647) / 2147483647;
}

/** Hills behind hills, painted as an SVG, standing in for a photo. */
function paint({ sky, sun, hills, water, stars }: View, seed: number) {
  const roll = dice(seed);
  const shore = water ? 640 : 900;
  const stops = sky.map((color, i) => `<stop offset="${i / (sky.length - 1)}" stop-color="${color}"/>`).join("");
  const [x, y, r, light] = sun;

  const layers = hills.map((color, i) => {
    const near = (i + 1) / hills.length;
    const base = 330 + near * (shore - 380);
    const [a, b, c, tall] = [roll() * 6, roll() * 6, roll() * 6, 110 - near * 60];
    const ridge = (at: number) => base - tall * (Math.sin(at / 210 + a) * 0.6 + Math.sin(at / 90 + b) * 0.28 + Math.sin(at / 37 + c) * 0.12);
    let path = `M0 900V${ridge(0).toFixed(0)}`;
    for (let at = 40; at <= 1200; at += 40) path += `L${at} ${ridge(at).toFixed(0)}`;
    let trees = "";
    if (i === hills.length - 1) {
      for (let at = -10; at < 1200; at += 14 + roll() * 26) {
        const [height, half] = [34 + roll() * 58, 8 + roll() * 7];
        trees += `M${(at - half).toFixed(0)} ${(ridge(at) + 14).toFixed(0)}l${half.toFixed(0)}-${height.toFixed(0)} ${half.toFixed(0)} ${height.toFixed(0)}z`;
      }
    }
    return `<path fill="${color}" d="${path}V900z${trees}"/>`;
  });

  let shimmer = "";
  if (water) {
    for (let i = 0; i < 16; i++) {
      const wide = 26 + roll() * (60 + i * 9);
      shimmer += `<rect x="${(x - wide / 2 + (roll() - 0.5) * 60).toFixed(0)}" y="${660 + i * 14}" width="${wide.toFixed(0)}" height="${(2 + i * 0.35).toFixed(1)}" rx="2" fill="${light}" opacity="${(0.75 - i * 0.035).toFixed(2)}"/>`;
    }
  }
  const night = stars ? Array.from({ length: 60 }, () => `<circle cx="${(roll() * 1200).toFixed(0)}" cy="${(roll() * 380).toFixed(0)}" r="${(0.8 + roll() * 1.8).toFixed(1)}" fill="#fff" opacity="${(0.3 + roll() * 0.7).toFixed(2)}"/>`).join("") : "";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900"><defs><linearGradient id="s" x2="0" y2="1">${stops}</linearGradient><radialGradient id="g"><stop stop-color="${light}" stop-opacity=".75"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></radialGradient><filter id="n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="${seed}"/><feColorMatrix values="0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .9 -.28"/></filter></defs><rect width="1200" height="900" fill="url(#s)"/>${night}<circle cx="${x}" cy="${y}" r="${r * 5}" fill="url(#g)"/><circle cx="${x}" cy="${y}" r="${r}" fill="${light}"/>${layers.join("")}${water ? `<path fill="${water}" d="M0 640h1200v260H0z"/>${shimmer}` : ""}<rect width="1200" height="900" filter="url(#n)" opacity=".28"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const photo = (alt: string, view: View, seed: number) => ({ alt, src: paint(view, seed) });

const morning = [
  photo("The sun coming up over the lake, with mist between the hills", { sky: ["#3d5a80", "#e88f6b", "#ffd9a0"], sun: [760, 420, 38, "#fff0c9"], hills: ["#c98a83", "#94687a", "#5d4a66", "#2e2b47"], water: "#c07f74" }, 3),
  photo("Rows of green hills in the haze", { sky: ["#a9cfe0", "#dcecdf", "#f7f1d6"], sun: [300, 250, 34, "#fffbe6"], hills: ["#b9d3c0", "#8db79d", "#5d9478", "#2f6a56", "#17443c"] }, 11),
  photo("The lake at noon, blue all the way", { sky: ["#3f8fd0", "#8cc4ea", "#d9f0f7"], sun: [930, 190, 40, "#ffffff"], hills: ["#8fb3cf", "#5f8fa8", "#3b6f72", "#1f4c45"], water: "#4c93b8" }, 23),
  photo("A path into the pines", { sky: ["#f3d9b1", "#f0b98a", "#d98a6a"], sun: [540, 330, 30, "#fff4d8"], hills: ["#d08d6c", "#a5644f", "#6f3f3f", "#3b2430"] }, 31),
  photo("The first stars over the far shore", { sky: ["#0e1638", "#2f3568", "#8a5a86"], sun: [320, 200, 26, "#f6f1dc"], hills: ["#5a4a78", "#3d3763", "#232548", "#11142c"], water: "#2a2f5a", stars: true }, 47),
];

/* --------------------------------------------------------- a whistled tune -- */

/** [semitones above A5, beats] */
const tune: Array<[number, number]> = [
  [-2, 1], [-5, 1], [-2, 1], [3, 3], [2, 1], [0, 1], [-2, 1], [0, 3],
  [-4, 1], [-7, 1], [-4, 1], [2, 2], [0, 1], [-2, 1], [-4, 1], [-5, 1], [-2, 4],
];
const BEAT = 0.23;
const LENGTH = tune.reduce((sum, [, beats]) => sum + beats * BEAT, 0.3);

/** The pitch at a moment, in Hz, and how loud it is. */
function whistleAt(time: number) {
  let start = 0.12;
  for (let i = 0; i < tune.length; i++) {
    const [note, beats] = tune[i]!;
    const long = beats * BEAT;
    if (time < start + long) {
      const into = time - start;
      // Slides up from the note before, and wavers once it's there.
      const slide = i ? (tune[i - 1]![0] - note) * Math.exp(-into / 0.022) : 0;
      const waver = into > 0.18 ? Math.sin(into * 36) * 0.22 : 0;
      const loud = into < 0 ? 0 : Math.min(into / 0.05, 1) * Math.min(Math.max((long - into) / 0.07, 0.25), 1);
      return { hz: 880 * 2 ** ((note + slide + waver) / 12), loud: loud * (0.75 + 0.25 * Math.sin(i * 1.7 + 1)) };
    }
    start += long;
  }
  return { hz: 880, loud: 0 };
}

const levels = Array.from({ length: Math.ceil(LENGTH * 10) }, (_, i) => whistleAt(i / 10 + 0.05).loud);

let recording: string | undefined;

/** Whistles it into a WAV file, once. */
function whistle() {
  if (recording) return recording;
  const rate = 16_000;
  const count = Math.floor(LENGTH * rate);
  const data = new DataView(new ArrayBuffer(44 + count * 2));
  const write = (at: number, text: string) => [...text].forEach((char, i) => data.setUint8(at + i, char.charCodeAt(0)));
  write(0, "RIFF");
  data.setUint32(4, 36 + count * 2, true);
  write(8, "WAVEfmt ");
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true);
  data.setUint16(22, 1, true);
  data.setUint32(24, rate, true);
  data.setUint32(28, rate * 2, true);
  data.setUint16(32, 2, true);
  data.setUint16(34, 16, true);
  write(36, "data");
  data.setUint32(40, count * 2, true);
  let phase = 0;
  let breath = 0;
  for (let i = 0; i < count; i++) {
    const { hz, loud } = whistleAt(i / rate);
    phase += (hz * Math.PI * 2) / rate;
    breath += (Math.random() * 2 - 1 - breath) * 0.3;
    data.setInt16(44 + i * 2, (Math.sin(phase) * 0.3 + breath * 0.05) * loud * 32_767, true);
  }
  return (recording = URL.createObjectURL(new Blob([data.buffer], { type: "audio/wav" })));
}

/* --------------------------------------------------------- people, chats -- */

export const demoMe: Person = { id: "me", name: "Robin Aldana", shape: "cookie-7", presence: "online" };

export const demoPeople: Person[] = [
  { id: "amara", name: "Amara Okoye", about: "Late, but with snacks", phone: "+44 7700 900142", color: "#7a5cf0", shape: "flower", presence: "online" },
  { id: "bea", name: "Bea Castellano", about: "Plants, mostly", phone: "+39 055 0100 482", color: "#1f9d5b", shape: "clover-8", presence: ago(3, 2) },
  { id: "dental", name: "Fern Street Dental", about: "Mon to Fri, 08:00 to 17:00", phone: "+44 1632 960018", color: "#00a0a0", shape: "pentagon", presence: "online" },
  { id: "ines", name: "Ines Duarte", about: "Trumpet. Sorry, neighbours", phone: "+351 21 000 0193", color: "#d9468f", shape: "cookie-9", presence: "online" },
  { id: "kofi", name: "Kofi Mensah", about: "At the workshop", phone: "+233 30 000 0117", color: "#2f7de1", shape: "gem", presence: ago(0, 5, 12) },
  { id: "mum", name: "Mum", about: "Hi! I am using this app now", phone: "+44 1632 960731", color: "#e8604c", shape: "heart", presence: "online" },
  { id: "oskar", name: "Oskar Lind", about: "Building a boat. Still", phone: "+46 8 000 0164", color: "#7aa000", shape: "soft-burst", presence: ago(0, 0, 38) },
  { id: "rafi", name: "Rafi Haddad", about: "Tuba, van, dog", phone: "+44 7700 900877", color: "#3aa7e0", shape: "sunny", presence: "online" },
  { id: "theo", name: "Theo Lindqvist", about: "Probably rowing", phone: "+46 8 000 0129", color: "#2f7de1", shape: "clover-4", presence: "online" },
  { id: "yuki", name: "Yuki Tanabe", about: "Up before you", phone: "+81 3 0000 0158", color: "#00a0a0", shape: "puffy", presence: ago(0, 1, 4) },
];

const setList = ["January set", "", "1  Harbour Lights (Ines counts in)", "2  Slow Boat, no repeats", "3  The one Rafi wrote", "4  Tango for Four Left Feet", "5  Harbour Lights again, faster", ""].join("\n");

export const demoChats: Chat[] = [
  {
    id: "lake",
    name: "Lake weekend",
    icon: "🛶",
    shape: "clover-4",
    color: "#1f9d5b",
    people: ["theo", "ines", "yuki"],
    pinned: true,
    messages: [
      { id: "l0", from: "theo", at: ago(1, 3, 10), note: "Theo made this group" },
      { id: "l1", from: "theo", at: ago(1, 3, 8), text: "The key is under the blue pot. Not the green one. We learned that." },
      { id: "l2", from: "me", at: ago(1, 3, 2), text: "What happened with the green one?" },
      { id: "l3", from: "theo", at: ago(1, 3, 1), text: "Wasps.", replyTo: "l2", reactions: { ines: "laugh", me: "wow" } },
      { id: "l4", from: "yuki", at: ago(0, 9, 24), media: morning, text: "Up early. You all missed this.", reactions: { theo: "love", ines: "love", me: "wow" } },
      { id: "l5", from: "me", at: ago(0, 9, 2), text: "That can’t be the same lake.", replyTo: "l4", status: "seen" },
      {
        id: "l6",
        from: "theo",
        at: ago(0, 2, 30),
        poll: {
          question: "Which way tomorrow?",
          options: [
            { id: "ridge", label: "Over the ridge, 9 km", votes: ["yuki"] },
            { id: "shore", label: "Along the shore, 6 km", votes: ["theo"] },
            { id: "cake", label: "Stay in, there’s cake", votes: ["ines"] },
          ],
        },
      },
      { id: "l7", from: "ines", at: ago(0, 0, 9), voice: { src: whistle, duration: LENGTH, levels } },
      { id: "l8", from: "ines", at: ago(0, 0, 8), text: "This has been in my head since the boat. Name it and I’ll do the dishes, @Robin Aldana." },
    ],
  },
  {
    id: "amara",
    people: ["amara"],
    pinned: true,
    unread: 2,
    messages: [
      { id: "a1", from: "me", at: ago(0, 2, 12), text: "Is seven still good?", status: "seen" },
      { id: "a2", from: "amara", at: ago(0, 2, 6), text: "Seven is perfect. Seven thirty is realistic." },
      { id: "a3", from: "me", at: ago(0, 2, 5), text: "I’ll bring the chairs.", status: "seen", reactions: { amara: "love" } },
      { id: "a4", from: "me", at: ago(0, 1, 50), call: { kind: "voice", seconds: 252 } },
      { id: "a5", from: "amara", at: ago(0, 0, 14), text: "Door’s open, just come up." },
      { id: "a6", from: "amara", at: ago(0, 0, 13), text: "Mind the bike." },
    ],
  },
  {
    id: "mum",
    people: ["mum"],
    pinned: true,
    messages: [
      { id: "m1", from: "mum", at: ago(1, 6), text: "Did you eat?" },
      { id: "m2", from: "me", at: ago(1, 5, 41), text: "Yes, Mum.", status: "seen" },
      { id: "m3", from: "mum", at: ago(1, 5, 40), text: "A proper meal?" },
      { id: "m4", from: "me", at: ago(1, 5, 22), text: "There was a vegetable in it.", status: "seen", reactions: { mum: "love" } },
      { id: "m5", from: "mum", at: ago(0, 7, 22), call: { kind: "video" } },
      { id: "m6", from: "mum", at: ago(0, 7, 21), text: "Nothing urgent. Call me when you can. Or now." },
    ],
  },
  {
    id: "brass",
    name: "Tuesday Brass",
    icon: "🎺",
    shape: "sunny",
    color: "#2f7de1",
    people: ["rafi", "ines", "amara", "kofi"],
    muted: true,
    unread: 3,
    messages: [
      { id: "b1", from: "me", at: ago(1, 1), text: "Here’s the set for January.", files: [{ name: "set list january.txt", size: setList.length, url: `data:text/plain;charset=utf-8,${encodeURIComponent(setList)}` }], status: "seen" },
      { id: "b2", from: "ines", at: ago(1, 0, 48), text: "Harbour Lights twice?", replyTo: "b1" },
      { id: "b3", from: "me", at: ago(1, 0, 45), text: "People like it twice.", status: "seen", reactions: { rafi: "like", kofi: "laugh" } },
      { id: "b4", from: "kofi", at: ago(0, 1, 40), text: "The hall is cold again. Bring a scarf." },
      { id: "b5", from: "amara", at: ago(0, 1, 32), text: "And a spare one for the tuba." },
      { id: "b6", from: "rafi", at: ago(0, 1, 30), text: "Rehearsal moves to 19:30, the choir has the hall until then." },
    ],
  },
  {
    id: "dental",
    people: ["dental"],
    unread: 1,
    messages: [{ id: "d1", from: "dental", at: ago(0, 3, 40), text: "Your check-up is on Wednesday 6 January at 08:40. Does that still work for you?", answers: ["Yes, see you then", "Find another time"] }],
  },
  {
    id: "oskar",
    people: ["oskar"],
    draft: "About the boat. How much would",
    messages: [
      { id: "o1", from: "oskar", at: ago(1, 9), text: "She floats!" },
      { id: "o2", from: "me", at: ago(1, 8, 50), text: "🎉", status: "seen" },
      { id: "o3", from: "oskar", at: ago(1, 8, 31), text: "Mostly." },
    ],
  },
  {
    id: "rafi",
    people: ["rafi"],
    messages: [
      { id: "r1", from: "rafi", at: ago(2, 4), text: "Can the dog come on Tuesday?" },
      { id: "r2", from: "me", at: ago(2, 3, 50), text: "The dog has better timing than Ines.", status: "delivered", reactions: { rafi: "laugh" } },
      { id: "r3", from: "rafi", at: ago(2, 3, 2), call: { kind: "voice", seconds: 731 } },
    ],
  },
  {
    id: "bea",
    people: ["bea"],
    archived: true,
    messages: [
      { id: "e1", from: "bea", at: ago(9, 2), text: "The fern needs water twice a week. It will tell you if you forget." },
      { id: "e2", from: "me", at: ago(9, 1), text: "How?", status: "seen" },
      { id: "e3", from: "bea", at: ago(9, 0, 50), text: "Dramatically." },
    ],
  },
];

/* --------------------------------------------------- the pretend server -- */

interface Answer {
  from: string;
  text?: string;
  /** Reacts to what you sent. */
  reaction?: string;
}

/** What they write back, one turn for each message you send. After that they only react. */
const answers: Record<string, Answer[][]> = {
  lake: [
    [{ from: "ines", text: "That’s what I said, and Theo laughed." }, { from: "theo", text: "I laughed because she was right.", reaction: "laugh" }],
    [{ from: "yuki", reaction: "love" }, { from: "yuki", text: "Boots on by eight, then." }],
    [{ from: "theo", text: "Eight?!" }, { from: "ines", text: "👀" }],
  ],
  amara: [[{ from: "amara", reaction: "love" }, { from: "amara", text: "Perfect. I’ll put the kettle on." }], [{ from: "amara", text: "Also, there may be a cat now. Long story." }]],
  mum: [[{ from: "mum", reaction: "love" }, { from: "mum", text: "Good. Wear a coat." }], [{ from: "mum", text: "The warm one." }]],
  brass: [[{ from: "rafi", reaction: "like" }, { from: "rafi", text: "Noted. The dog is in the van already." }], [{ from: "kofi", text: "Who has the key to the hall?" }]],
  dental: [[{ from: "dental", text: "Thank you, we’ve noted that. We’ll send a reminder the day before." }]],
  oskar: [[{ from: "oskar", reaction: "wow" }, { from: "oskar", text: "Come and see her first. Bring a bucket." }]],
  rafi: [[{ from: "rafi", text: "He says yes. He’s bringing his own bowl." }]],
  bea: [[{ from: "bea", text: "I knew it. The fern told me." }]],
};

export function createDemo() {
  let live: MessengerLive | undefined;
  const turns = new Map<string, number>();
  const timers = new Set<number>();
  let count = 0;

  const after = (ms: number, run: () => void) => {
    const timer = window.setTimeout(() => {
      timers.delete(timer);
      run();
    }, ms);
    timers.add(timer);
  };
  /** Typing, for as long as the words take, and then the words. */
  const write = (chat: string, from: string, text: string, delay: number) => {
    after(delay, () => live?.typing(chat, from, true));
    const done = delay + 900 + text.length * 26;
    after(done, () => live?.message(chat, { id: `demo-${++count}`, from, text }));
    return done;
  };

  return {
    connect(next: MessengerLive) {
      live = next;
      // The rest of the world goes on.
      after(4500, () => live?.person("oskar", { presence: "online" }));
      write("rafi", "rafi", "Found your scarf in the van. The dog is wearing it.", 6500);
      after(16_000, () => live?.person("yuki", { presence: "online" }));
      return () => {
        live = undefined;
        timers.forEach(clearTimeout);
        timers.clear();
      };
    },
    send(chat: string, message: ChatMessage, people: string[]) {
      after(1500, () => live?.status(chat, message.id, "delivered"));
      after(2500, () => live?.status(chat, message.id, "seen"));
      const turn = turns.get(chat) ?? 0;
      turns.set(chat, turn + 1);
      const answer = answers[chat]?.[turn] ?? [{ from: people[turn % people.length]!, reaction: "like" }];
      let at = 3000;
      for (const { from, text, reaction } of answer) {
        if (reaction) after(at, () => live?.reaction(chat, message.id, from, reaction));
        if (text) at = write(chat, from, text, at + 500) + 400;
      }
      return new Promise<void>((resolve) => after(650, resolve));
    },
  };
}
