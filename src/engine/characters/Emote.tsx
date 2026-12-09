import React from "react";

// Emotes de cómic sobre la cabeza del muñeco 2D (coordenadas de Character: cabeza centrada en 300,220, radio ~160×145).
// Idea tomada de ClaudeAnimationBase (John Heibel, MIT): símbolos que hacen legible la emoción sin audio. Dibujo propio.
export const EMOTES = ["exclaim", "question", "sweat", "anger", "spark", "bulb", "zzz", "dots", "hearts", "stars"] as const;
export type EmoteKind = (typeof EMOTES)[number];

const INK = "#111111";
const ink = { stroke: INK, strokeWidth: 9, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
const star = (r: number) => `M 0 ${-r} Q ${r * 0.18} ${-r * 0.18} ${r} 0 Q ${r * 0.18} ${r * 0.18} 0 ${r} Q ${-r * 0.18} ${r * 0.18} ${-r} 0 Q ${-r * 0.18} ${-r * 0.18} 0 ${-r} Z`;
const heart = "M 0 18 C -40 -8 -30 -42 0 -22 C 30 -42 40 -8 0 18 Z";
const label = (text: string, size: number) => (
  <text x={0} y={0} textAnchor="middle" dominantBaseline="central" fontFamily="Arial Black, Arial, sans-serif" fontWeight={900} fontSize={size}
    fill="#facc15" stroke={INK} strokeWidth={14} strokeLinejoin="round" paintOrder="stroke">{text}</text>
);

/** Escala de aparición: salta con rebote en ~0,25 s (pura de la edad en segundos). */
export const emotePop = (age: number) => {
  if (age <= 0) return 0;
  const k = Math.min(1, age / 0.25);
  return k < 1 ? Math.sin((k * Math.PI) / 2) + 0.25 * Math.sin(k * Math.PI) : 1;   // sube a ~1,1 y asienta en 1
};

export const Emote: React.FC<{ kind: EmoteKind; age: number }> = ({ kind, age }) => {
  const s = emotePop(age);
  if (s <= 0) return null;
  const bob = Math.sin(age * 4) * 6, wig = Math.sin(age * 7) * 6;
  const at = (x: number, y: number, body: React.ReactNode, rot = 0) => <g transform={`translate(${x} ${y + bob}) rotate(${rot}) scale(${s})`}>{body}</g>;
  switch (kind) {
    case "exclaim": return at(470, 20, label("!", 170), 8 + wig);
    case "question": return at(470, 20, label("?", 160), 8 + wig);
    case "zzz": return at(470, 10, label("z", 90 + 10 * Math.sin(age * 2)), -10);
    case "dots": return <>{[0, 1, 2].map(i => <g key={i}>{at(430 + 48 * i, 40 - 10 * i, <circle r={15 + 4 * Math.max(0, Math.sin(age * 5 - i))} fill="#ffffff" {...ink} />)}</g>)}</>;
    case "sweat": return <>{[[470, 110, 1], [505, 160, 0.7]].map(([x, y, k], i) => <g key={i}>{at(x, y + ((age * 40 + i * 25) % 30), <path transform={`scale(${1.3 * k})`} d="M 0 -38 Q 26 -2 22 14 A 22 22 0 1 1 -22 14 Q -26 -2 0 -38 Z" fill="#7dd3fc" {...ink} />)}</g>)}</>;
    case "anger": return at(465, 60, <g transform="scale(1.7)" fill="none" stroke="#ef4444" strokeWidth={14} strokeLinecap="round">
      {[0, 90, 180, 270].map(r => <path key={r} transform={`rotate(${r})`} d="M 8 -38 Q 10 -12 36 -10" />)}</g>, wig * 2);
    case "spark": return <>{at(475, 30, <path d={star(66)} fill="#fde047" {...ink} />, wig * 3)}{at(545, 100, <path d={star(30)} fill="#fde047" {...ink} />, -wig * 3)}</>;
    case "bulb": return at(480, 40, <g transform="scale(1.1)">
      {[-60, -30, 0, 30, 60].map(r => <path key={r} transform={`rotate(${r})`} d="M 0 -78 L 0 -100" stroke="#facc15" strokeWidth={10} strokeLinecap="round" />)}
      <circle r={46} fill="#fde047" {...ink} /><rect x={-22} y={40} width={44} height={26} rx={6} fill="#9ca3af" {...ink} /></g>);
    case "hearts": return <>{at(470, 40, <path d={heart} transform="scale(2.1)" fill="#f43f5e" {...ink} />, wig)}{at(550, -10, <path d={heart} transform="scale(1.3)" fill="#f43f5e" {...ink} />, -wig)}</>;
    case "stars": return <>{[0, 1, 2].map(i => { const a = age * 3 + (i * Math.PI * 2) / 3; return <g key={i} transform={`translate(${300 + 170 * Math.cos(a)} ${40 + 30 * Math.sin(a)}) scale(${s})`}><path d={star(26)} fill="#fde047" {...ink} /></g>; })}</>;
  }
};
