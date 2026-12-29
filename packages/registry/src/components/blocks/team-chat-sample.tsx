"use client";

// Sample data for Team chat. Delete this file once you pass initialSpaces.
import { useState } from "react";
import type { TeamChannel, TeamMember, TeamMessage, TeamPoll, TeamRoom, TeamSpace } from "@/registry/components/blocks/team-chat";
import { Button } from "@/registry/components/button";
import type { ReactionName } from "@/registry/components/reaction-button";

// A fixed moment so the server and browser render the same first frame, wherever they are.
export const sampleTime = new Date(Date.UTC(2026, 11, 29, 10, 40));
export const sampleUser: TeamMember = { id: "robin", name: "Robin Hale", role: "Producer", color: "secondary", presence: "online" };

export const sampleAnswers: { text: string; reaction: ReactionName }[] = [
  { text: "Noted, and underlined.", reaction: "like" },
  { text: "I’ll bring the long cable.", reaction: "laugh" },
  { text: "Thanks for the heads-up.", reaction: "love" },
  { text: "Let me check with the others.", reaction: "like" },
  { text: "I was just thinking about that.", reaction: "wow" },
  { text: "Give me a minute to catch up.", reaction: "like" },
  { text: "Glad you brought that up.", reaction: "love" },
];

function Rundown() {
  const [taken, setTaken] = useState<string[]>([]);
  const slots = [
    { time: "06:00", title: "News", host: "Aiko" },
    { time: "07:15", title: "Harbour report" },
    { time: "08:30", title: "The lighthouse keeper", host: "Inés" },
    { time: "09:40", title: "Listener calls" },
  ];

  return (
    <div className="w-full max-w-sm rounded-shape-large bg-surface-container-low p-3 text-on-surface">
      <h3 className="mb-2 text-title-medium">Tomorrow, 6 to 10</h3>
      {slots.map(({ time, title, host }) => (
        <div key={time} className="grid min-h-10 grid-cols-[auto_1fr_auto] items-center gap-2 text-body-medium">
          <span className="text-on-surface-variant tabular-nums">{time}</span>
          <span>{title}</span>
          {host || taken.includes(time) ? (
            <span>{host ?? "Robin"}</span>
          ) : (
            <Button size="sm" variant="tonal" aria-label={`Take ${title}`} onClick={() => setTaken((prev) => [...prev, time])}>Take it</Button>
          )}
        </div>
      ))}
    </div>
  );
}

const light = {
  dusk: { sky: "#574975", horizon: "#ffa277", sea: "#63577a", deep: "#363953", rock: "#24263e", sun: "#ffe29f", x: 345, y: 475 },
  night: { sky: "#0c1632", horizon: "#376382", sea: "#254867", deep: "#132c49", rock: "#09162b", sun: "#e0f6ff", x: 480, y: 98 },
  dawn: { sky: "#75b5c1", horizon: "#ffe3b0", sea: "#73a5a6", deep: "#417685", rock: "#213d50", sun: "#fff6ce", x: 245, y: 510 },
};

function lighthouse(hour: keyof typeof light) {
  const { sky, horizon, sea, deep, rock, sun, x, y } = light[hour];
  const stars = Array.from({ length: 55 }, (_, i) =>
    `<circle cx="${(i * 317) % 1200}" cy="${(i * i * 71) % 425}" r="${1 + i % 3 / 2}"/>`
  ).join("");
  const ripples = Array.from({ length: 48 }, (_, i) =>
    `<path d="M${i * 173 % 1160} ${550 + i * 47 % 246} q30 -4 ${45 + i * 29 % 103} 0"/>`
  ).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
    <defs>
      <linearGradient id="sky" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset="1" stop-color="${horizon}"/></linearGradient>
      <radialGradient id="glow"><stop stop-color="${sun}" stop-opacity=".6"/><stop offset="1" stop-color="${sun}" stop-opacity="0"/></radialGradient>
      <linearGradient id="beam"><stop stop-color="#fff5bc" stop-opacity="0"/><stop offset="1" stop-color="#fff5bc" stop-opacity=".48"/></linearGradient>
    </defs>
    <rect width="1200" height="546" fill="url(#sky)"/>
    ${hour === "night" ? `<g fill="white" opacity=".65">${stars}</g>` : ""}
    <circle cx="${x}" cy="${y}" r="240" fill="url(#glow)"/>
    <circle cx="${x}" cy="${y}" r="52" fill="${sun}"/>
    ${hour === "dawn" ? '<path stroke="#405763" stroke-width="5" fill="none" d="M380 309q20 -3 33 12q11 -22 32 -23M484 261q15 -6 26 6q7 -14 25 -15M475 350q10 -3 20 6q9 -13 22 -12"/>' : ""}
    <path fill="${sea}" d="M0 543H1200V800H0Z"/>
    <path fill="${deep}" opacity=".5" d="M0 604Q155 585 360 609T800 603T1200 592V800H0Z"/>
    <path fill="${deep}" d="M0 701Q136 729 390 687T900 701H1200V800H0Z"/>
    <g stroke="${sun}" fill="none" stroke-width="3" opacity=".28">${ripples}</g>
    <path fill="${sun}" opacity=".53" transform="translate(${x} 0)" d="M-56 553h120l-108 6zm25 17h89l-103 5zm-29 24h91l-70 5zm42 30h79l-62 4z"/>
    ${hour === "dawn" ? "" : '<path fill="url(#beam)" d="M803 221L0 110V361L803 236Z"/>'}
    <g fill="${rock}">
      <path d="M735 555L766 267H838L869 555Z" fill="${hour === "night" ? "#94a9be" : "#fff1d2"}"/>
      <path d="M759 332H845L852 397H752ZM745 462H859L866 527H738Z" fill="${hour === "night" ? "#713849" : "#bd5143"}"/>
      <path d="M804 267H838L869 555H816Z" opacity=".32"/>
      <path d="M790 555v-45a12 12 0 0 1 24 0v45M796 417h12v24h-12M796 290h12v22h-12"/>
      <path d="M744 250H860L839 274H765Z M767 205L802 179L837 205Z M800 158H804V187H800Z"/>
      <path stroke="${rock}" stroke-width="6" fill="#ffdc83" d="M775 207H829V249H775Z"/>
      <circle cx="802" cy="228" r="85" fill="url(#glow)"/>
      <path stroke="${rock}" stroke-width="3" fill="none" d="M746 250V228H858V250M760 228V250M844 228V250M792 207V249M812 207V249"/>
      <path d="M388 800L462 739L545 718L579 645L661 616L693 562L790 536L884 548L947 597L1029 611L1090 686L1200 704V800Z"/>
    </g>
    <path fill="${sea}" opacity=".44" d="M579 645L661 616L693 562L790 536L720 575L697 639L626 657L545 718ZM462 739L545 718L491 785L388 800Z"/>
  </svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
}

export function sampleSpaces(now: Date): TeamSpace[] {
  const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000);
  function say(id: string, from: string, minutes: number, text: string): TeamMessage {
    return { id, from, at: ago(minutes), text };
  }

  const members: TeamMember[] = [
    sampleUser,
    { id: "ines", name: "Inés Duarte", role: "Host", color: "tertiary", presence: "online", status: "On air until ten", timeZone: "Europe/Lisbon" },
    { id: "kofi", name: "Kofi Mensah", role: "Engineer", color: "primary", presence: "online", status: "Soldering something", timeZone: "Africa/Accra" },
    { id: "ruth", name: "Ruth Adler", role: "Station manager", color: "tertiary", presence: "busy", status: "In the budget meeting", timeZone: "Europe/Berlin" },
    { id: "tomas", name: "Tomás Rey", role: "Host", color: "tertiary", presence: "online", timeZone: "Europe/Madrid" },
    { id: "aiko", name: "Aiko Tan", role: "News", color: "secondary", presence: "online", status: "Chasing the ferry company", timeZone: "Asia/Singapore" },
    { id: "lena", name: "Lena Vogt", color: "surface", presence: "away", status: "Making tea for everyone" },
    { id: "sam", name: "Sam Okoro", color: "surface", presence: "offline" },
    { id: "rundown", name: "Rundown", app: true, role: "App", color: "primary", presence: "online", status: "Posts tomorrow’s programme" },
  ];

  const poll: TeamPoll = {
    question: "What do we play if the line drops?",
    options: [
      { label: "The foghorn recording", votes: ["ines", "kofi"] },
      { label: "Tomás reads the tide tables", votes: ["ruth", "aiko", "lena", "sam"] },
      { label: "Dead air, with dignity", votes: ["tomas"] },
    ],
  };

  const morning: TeamMessage[] = [
    { ...say("tables", "ruth", 1455, "The tide tables have moved to page two of the script. Please stop reading them out twice."), pinned: true },
    { ...say("defence", "tomas", 1440, "In my defence, the tide did come in twice."), reactions: { laugh: ["ruth", "ines", "kofi"] } },
    { id: "programme", from: "rundown", at: ago(115), content: <Rundown /> },
    say("lighthouse", "ines", 87, "The lighthouse keeper said yes. We’re going live from the gallery tomorrow."),
    {
      ...say("steps", "ines", 86, "There are 214 steps, so whoever carries the recorder should be Kofi."),
      reactions: { love: ["lena", "aiko"], laugh: ["tomas", "ruth", "kofi"] },
      replies: [
        say("count", "kofi", 84, "214 up, or 214 in total?"),
        say("up", "ines", 83, "Up."),
        say("pack", "robin", 79, "I’ll take the stand and the spare batteries."),
        say("bargain", "kofi", 76, "Deal. We’ll do the interview on the way down if I’m still out of breath."),
      ],
    },
    {
      ...say("scouting", "kofi", 58, "Scouted it last night. The cable run is fine. The phone signal is not."),
      saved: true,
      media: [
        { src: lighthouse("dusk"), alt: "A striped lighthouse on a rocky point above a peach sunset." },
        { src: lighthouse("night"), alt: "The lighthouse beam sweeping the sea under a full moon." },
        { src: lighthouse("dawn"), alt: "Gulls flying past the lighthouse in the pale morning light." },
      ],
    },
    say("backup", "tomas", 48, "I’ve got page two handy."),
    { id: "poll", from: "ruth", at: ago(43), poll },
    say("door", "lena", 17, "First shift in Studio B. Is there a trick to the door?"),
    say("lift", "ines", 15, "Lift it, then push. Then thank it."),
    say("proofread", "aiko", 3, "@Robin Hale could you read the intro before it goes out? Second paragraph, the ferry sentence."),
  ];

  const channels: TeamChannel[] = [
    { id: "morning-show", name: "morning-show", section: "Station", topic: "Weekdays from six, whatever the tide says", unread: 3, messages: morning },
    {
      id: "front-desk", name: "front-desk", section: "Station", topic: "News for everyone",
      messages: [
        say("tour", "ruth", 330, "The school tour is back on. We’ve got twelve visitors and six pairs of headphones."),
        { ...say("splitters", "robin", 285, "I found six more pairs in the library. All tested, even the pink ones."), reactions: { love: ["ruth", "lena"] } },
        say("pink", "sam", 241, "The pink ones have the best bass."),
      ],
    },
    {
      id: "gear", name: "gear", section: "Station", topic: "If it hums, it goes here", unread: 2,
      messages: [
        say("relay", "ines", 155, "Which settings did we use for the pier relay?"),
        {
          id: "stream", from: "kofi", at: ago(56),
          code: {
            title: "stream.toml", language: "toml",
            code: `[audio]
codec = "opus"
bitrate = 96000
channels = 2

[relay]
mount = "/pier"
buffer_ms = 500`,
          },
        },
        { ...say("plan", "kofi", 51, "And here’s the route that keeps us clear of the fish market."), files: [{ name: "cable-plan.pdf", size: 264192 }] },
      ],
    },
    {
      id: "newsroom", name: "newsroom", section: "Station", unread: 1,
      messages: [
        say("pier", "aiko", 97, "The ferry company says the old pier is open again."),
        say("crossing", "aiko", 12, "@Robin Hale the crossing is back to twelve minutes. I’ve changed the copy."),
      ],
    },
    {
      id: "schedule", name: "schedule", section: "Station", private: true,
      messages: [
        say("cover", "ruth", 185, "Can anyone cover Friday’s handover?"),
        say("friday", "robin", 172, "Put me down for it. I’m in for the school tour anyway."),
      ],
    },
    {
      id: "now-playing", name: "now-playing", section: "Off air",
      messages: [
        say("bells", "tomas", 74, "Is that a bell in the background of the weather report?"),
        say("bicycle", "ines", 72, "That’s the post bike. It’s on three of our jingles too."),
      ],
    },
    {
      id: "lunch-table", name: "lunch-table", section: "Off air", muted: true, unread: 4,
      messages: [
        say("soup", "lena", 67, "Who left a pot marked ‘soup, probably’ in the fridge?"),
        say("lentils", "tomas", 62, "Mine. It was soup when I left."),
        say("slice", "lena", 59, "Would you like a slice?"),
        say("heel", "tomas", 53, "Yes please. An end piece."),
      ],
    },
    {
      id: "dm-ruth", direct: "ruth", name: "Ruth Adler",
      messages: [
        say("invoice", "ruth", 221, "Do we have a receipt for the long cable?"),
        say("receipt", "robin", 208, "It’s in the blue folder, filed under seaside expenses."),
        say("folder", "ruth", 201, "Found it. That category is getting quite big."),
      ],
    },
    {
      id: "dm-kofi", direct: "kofi", name: "Kofi Mensah", unread: 1,
      messages: [
        say("map", "kofi", 45, "I put the map in #gear."),
        say("pencil", "kofi", 8, "The dotted line is where we’ll need someone to hold the gate."),
      ],
    },
    {
      id: "dm-lena", direct: "lena", name: "Lena Vogt",
      messages: [
        say("mug", "lena", 32, "Is the blue mug with the whale yours?"),
        say("tea", "lena", 24, "I’ve put tea in it on the strength of a hunch."),
      ],
    },
  ];

  const rooms: TeamRoom[] = [
    { id: "on-air", name: "On air", live: true, people: ["ines", "tomas"] },
    { id: "studio-b", name: "Studio B", people: ["kofi"], muted: ["kofi"] },
    { id: "green-room", name: "Green room", people: [] },
  ];

  return [
    { id: "harbor", name: "Harbor Radio", shape: "cookie-9", members, channels, rooms },
    {
      id: "crag", name: "Crag Club", shape: "clover-4",
      members: [
        sampleUser,
        { id: "lena", name: "Lena Vogt", presence: "away", color: "surface" },
        { id: "jo", name: "Jo Bell", presence: "online", color: "primary" },
        { id: "dev", name: "Dev Shah", presence: "online", color: "tertiary" },
        { id: "mina", name: "Mina Park", presence: "offline", color: "secondary" },
      ],
      channels: [
        {
          id: "weekend", name: "weekend", unread: 1,
          messages: [
            say("quarry", "jo", 212, "Old quarry on Sunday? The west face gets the sun."),
            say("car", "dev", 6, "I’ve got two seats and room for a pad."),
          ],
        },
        {
          id: "routes", name: "routes",
          messages: [
            say("slab", "mina", 310, "Has anyone finished the green slab at the gym?"),
            say("foot", "jo", 287, "Yes, after a long conversation with my left foot."),
          ],
        },
        {
          id: "lost-property", name: "lost-property",
          messages: [
            say("chalk", "lena", 160, "Found a chalk bag with a tiny embroidered radish."),
            say("turnip", "dev", 135, "Mine. It was meant to be a turnip."),
          ],
        },
      ],
      rooms: [{ id: "belay", name: "Belay", people: ["jo", "dev"] }],
    },
    {
      id: "paper", name: "Paper Boats", shape: "sunny",
      members: [
        sampleUser,
        { id: "bea", name: "Bea Costa", presence: "online", color: "tertiary" },
        { id: "kit", name: "Kit Ellis", presence: "away", color: "secondary" },
        { id: "noor", name: "Noor Ali", presence: "online", color: "primary" },
      ],
      channels: [
        {
          id: "regatta", name: "regatta",
          messages: [
            say("finish", "kit", 88, "Can we move the finish line upstream of the duck pond?"),
            say("ducks", "bea", 5, "Agreed. The ducks won both heats last year."),
          ],
        },
        {
          id: "folding", name: "folding",
          messages: [
            say("paper-test", "noor", 112, "The old bus timetable stayed afloat for nine minutes."),
            say("ticket", "bea", 96, "Try a ticket for the sail. The stiff ones hold a crease."),
          ],
        },
      ],
      rooms: [],
    },
  ];
}
