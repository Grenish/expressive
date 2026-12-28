import * as React from "react";
import { Shape } from "@/registry/components/shape";
import { svgDataUri } from "@/registry/lib/shader";
import { cn } from "@/registry/lib/utils";

/*
 * The cards Paper Crane folds in the gallery. All sizes are in em, so a card is as
 * large as its font size. They are patterned like origami paper, since the pattern
 * is what you see on the bird.
 */

export interface PaperCardProps {
  /** Replaces the words on it. */
  text: string;
  /** It has been away before. */
  sent: boolean;
  /** Without it the button is only drawn, for a card inside a link. */
  onSend?: () => void;
}

const pattern = (width: number, height: number, color: string, stroke: number, d: string) =>
  svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" fill="none" stroke="${color}" stroke-width="${stroke}"><path d="${d}"/></svg>`);

/** Seigaiha, the waves. */
const waves = (color: string) => pattern(40, 20, color, 1.5, "M0 20a20 20 0 0 1 40 0M6.5 20a13.5 13.5 0 0 1 27 0M13 20a7 7 0 0 1 14 0");
/** Asanoha, the hemp leaves. */
const leaves = (color: string) =>
  pattern(24, 41.57, color, 0.8, "M0 20.78H24M0 0H24M0 20.78L12 0L24 20.78L12 41.57ZM12 0V13.86M0 20.78L12 13.86L24 20.78M12 0L24 6.93V20.78M12 0L0 6.93V20.78M12 41.57V27.71M0 20.78L12 27.71L24 20.78M0 20.78V34.64L12 41.57L24 34.64V20.78");

/** Display type as large as fits in a box, with everything in em. */
function fitted(text: string, width: number, height: number, largest: number): React.CSSProperties {
  const word = Math.max(1, ...text.split(/\s+/).map((part) => part.length));
  return { fontSize: `${Math.min(largest, width / (word * 0.6), Math.sqrt((width * height) / (text.length * 0.6))).toFixed(2)}em` };
}

function Action({ onSend, className, children }: { onSend?: () => void; className: string; children: React.ReactNode }) {
  const look = cn("shrink-0 self-start rounded-full px-[1.3em] py-[0.55em] font-display text-[1.05em] leading-tight font-bold", className);
  if (!onSend) return <span className={look}>{children}</span>;
  return (
    <button type="button" onClick={onSend} className={cn(look, "focus-ring cursor-pointer transition-colors")}>
      {children}
    </button>
  );
}

function Letter({ text, sent, onSend }: PaperCardProps) {
  const message = text || "Dinner Friday?";
  return (
    <article
      className="flex size-[17em] flex-col rounded-[1.75em] bg-[#cf3520] p-[1.4em] text-[#fff3ec] shadow-elevation-3"
      style={{ backgroundImage: `url("${waves("#e2593f")}")`, backgroundSize: "2.4em 1.2em" }}
    >
      <header className="flex items-start gap-[0.6em]">
        <span className="grid size-[2.3em] place-items-center rounded-full bg-[#ffe9df] font-display text-[1.05em] font-extrabold text-[#a82411]">Y</span>
        <span className="flex flex-col leading-tight">
          <b className="font-display">Yuki</b>
          <span className="text-[0.85em]">now</span>
        </span>
        <Shape name="sunny" className="ms-auto size-[4.4em] text-[#ffc247]" />
      </header>
      <p className="mt-auto mb-[0.35em] font-display leading-[0.9] font-extrabold tracking-tight wrap-anywhere" style={fitted(message, 14.2, 6.2, 3.3)}>
        {message}
      </p>
      <Action onSend={onSend} className="bg-[#ffe9df] text-[#a82411] hover:bg-white">{sent ? "Send again" : "Send"}</Action>
    </article>
  );
}

function Ticket({ text, sent, onSend }: PaperCardProps) {
  return (
    <article
      className="flex h-[14em] w-[27em] overflow-hidden rounded-[1.75em] bg-[#0a7054] text-[#fbf2e0] shadow-elevation-3"
      style={{ backgroundImage: `url("${leaves("#2b8c70")}")`, backgroundSize: "2.6em 4.503em" }}
    >
      <div className="flex min-w-0 flex-1 flex-col p-[1.4em]">
        <p className="flex justify-between font-display font-bold">
          <span>Nozomi 14</span>
          <span>9:21</span>
        </p>
        {text ? (
          <p className="my-auto font-display leading-[0.95] font-extrabold tracking-tight wrap-anywhere" style={fitted(text, 18, 5.6, 3)}>{text}</p>
        ) : (
          <p className="my-auto flex items-center justify-between font-display text-[2.5em] leading-none font-extrabold tracking-tight">
            Kyoto
            <span className="grid size-[1.35em] shrink-0 place-items-center rounded-full bg-[#ffc247] text-[#07503c]">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="size-[0.8em]" aria-label="to" role="img">
                <path d="M4 12h16M13 5l7 7-7 7" />
              </svg>
            </span>
            Tokyo
          </p>
        )}
        <div className="flex items-center gap-[1.4em]">
          <Action onSend={onSend} className="bg-[#ffc247] text-[#07503c] hover:bg-[#ffd47a]">{sent ? "Go again" : "Check in"}</Action>
          <p className="ms-auto font-display font-bold">Car 7</p>
          <p className="font-display font-bold">Seat 12E</p>
        </div>
      </div>
      <div className="w-[5.6em] shrink-0 border-l-[0.16em] border-dashed border-[#0a7054] bg-[#fbf2e0] p-[1.4em]">
        <div className="size-full bg-[repeating-linear-gradient(#07503c_0_0.24em,transparent_0.24em_0.48em,#07503c_0.48em_0.94em,transparent_0.94em_1.12em,#07503c_1.12em_1.24em,transparent_1.24em_1.6em)]" />
      </div>
    </article>
  );
}

function Poster({ text, sent, onSend }: PaperCardProps) {
  const title = text || "Fuji, first light";
  return (
    <article className="relative flex h-[19em] w-[14em] flex-col justify-end overflow-hidden rounded-[1.75em] bg-[#f6e6cc] p-[1.3em] text-[#fdf4e3] shadow-elevation-3">
      <svg aria-hidden viewBox="0 0 140 190" className="absolute inset-0 size-full overflow-visible">
        <circle cx="70" cy="59" r="37" fill="#d63b25" />
        <path fill="#20406b" d="M-8 136C28 121 46 86 57 70L64 66L69 69L75 65L83 70C94 86 112 121 148 136Z" />
        <path fill="#fdf4e3" d="M57 70L64 66L69 69L75 65L83 70L93 85L86 81L80 90L73 82L67 92L61 82L55 87L47 85Z" />
        <path fill="#16697a" d="M-4 113C18 104 34 104 52 111S92 120 110 111S134 105 144 108V194H-4Z" />
      </svg>
      <div className="absolute -inset-x-px bottom-0 h-[7em] opacity-45" style={{ backgroundImage: `url("${waves("#8cc7cc")}")`, backgroundSize: "2em 1em" }} />
      <p className="relative mb-[0.4em] font-display leading-[0.95] font-extrabold tracking-tight wrap-anywhere" style={fitted(title, 11.4, 3.4, 1.8)}>{title}</p>
      <Action onSend={onSend} className="relative bg-[#fdf4e3] text-[#0f4e5c] hover:bg-white">{sent ? "Mail again" : "Mail it"}</Action>
    </article>
  );
}

export const paperCards = {
  letter: { Card: Letter, width: 17, height: 17, verb: "Send" },
  ticket: { Card: Ticket, width: 27, height: 14, verb: "Check in" },
  poster: { Card: Poster, width: 14, height: 19, verb: "Mail it" },
};
export type PaperCardName = keyof typeof paperCards;
