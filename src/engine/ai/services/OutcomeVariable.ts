// Outcome variable of a claim or figure label (es/en). Mirrors desktop/research.cjs → OUTCOMES.
// A figure only backs a claim about the same variable: a range-of-motion figure never backs a strength claim.
const W=(alts:string)=>new RegExp('(?<![\\p{L}\\p{N}])(?:'+alts+')(?![\\p{L}\\p{N}])','iu');
export const OUTCOMES:ReadonlyArray<readonly [string,RegExp]>=[
 ['strength',W('strength|force|power|torque|1\\s?-?RM|one[- ]repetition maximum|maximal voluntary contraction|MVC|jump height|countermovement jump|fuerza|potencia|salto')],
 ['flexibility',W('range of motion|ROM|flexibility|sit[- ]and[- ]reach|joint angle|stretch tolerance|rango de movimiento|amplitud de movimiento|flexibilidad|movilidad')],
 ['hypertrophy',W('hypertrophy|muscle (?:thickness|volume|size|mass|cross-sectional area)|lean (?:body )?mass|hipertrofia|masa muscular|grosor muscular|volumen muscular')],
 ['fat',W('body fat|fat mass|adiposity|waist circumference|grasa corporal|masa grasa')],
 ['endurance',W('VO2\\s?max|aerobic capacity|endurance|time to exhaustion|resistencia aer[oó]bica|capacidad aer[oó]bica')],
 ['sleep',W('sleep (?:quality|duration|latency)|insomnia|sueño|insomnio')],
 ['injury',W('injury|injuries|lesión|lesion|lesiones')],
 ['pain',W('pain|dolor')],
];
/** First outcome variable named in the text, or null. */
export function outcomeOf(text:string|undefined|null):string|null{const t=String(text??'');let best:string|null=null,at=Infinity;for(const [id,re] of OUTCOMES){const m=re.exec(t);if(m&&m.index<at){best=id;at=m.index;}}return best;}
