# Metáforas visuales por mecanismo

| Mecanismo | Metáfora principal | Entidades del motor | Evitar |
|---|---|---|---|
| Transporte por la sangre | glóbulos rojos y partículas en un vaso que fluyen hacia el órgano destino | `tube` (vaso) + `micro:redBloodCell` + `particles:flow` | partículas flotando sin conducto |
| Difusión / ósmosis | moléculas que cruzan una membrana hacia la menor concentración; la célula se hincha o se arruga | `OsmosisScene`, `particles`, `micro:cell` (swelling/shrink) | flechas sin moléculas |
| Producción de energía (ATP) | “monedas” ATP que se generan y se gastan; un medidor de energía que sube y baja | `micro:atp/adp/phosphocreatine`, `EnergyMeter`, `MuscleEnergyScene` | rayos genéricos |
| Contracción muscular | fibras que se acortan y engrosan; reclutamiento escalonado | `muscleFiber`, componente de fascículos, `repCounter` | brazo que se mueve sin vista interna cuando se explica el músculo |
| Señal nerviosa | pulso luminoso que recorre el nervio; liberación en la sinapsis | `tube` + esfera emisiva + `glow`, `shockwave` en el destino | rayo sobre el torso |
| Inflamación / daño | hinchazón + calor (rojo) + pulso `warning` | `swelling`, `warning`, entorno `danger` | todo en rojo sin referencia |
| Digestión | alimento que baja por el tubo, el estómago se contrae y los nutrientes pasan a la sangre | `liquid:gastric`, partículas, `contract` | órgano estático con etiqueta |
| Hidratación | nivel de líquido en el cuerpo o la célula; célula turgente o arrugada | `liquid` (fill/drain), `cell` | botella como único elemento |
| Azúcar en sangre | cubos o partículas que entran al torrente; el medidor sube; la insulina “abre puertas” en la célula | `sugarCube`, `particles`, `AnimatedMeter` | gráficos abstractos sin el cuerpo |
| Dosis / cantidad | objeto contable (cucharadas, cubos) junto a un referente cotidiano | `object`, stagger | cifras grandes sin escala |
| Antes / después, con / sin | dos estados simultáneos lado a lado o en un barrido temporal | `ProgressComparison`, dos entidades espejadas | alternar sin indicar cuál es cuál |
| Probabilidad / riesgo | grupo de N figuras con k resaltadas | instancias de un componente simple | porcentajes en texto solo |

## Reglas de composición científica

- Un protagonista por plano; el contexto con un 30–50 % menos de luminancia o saturación.
- La flecha se usa para la **causalidad**, no para la decoración. Máximo 2 flechas por plano.
- Etiquetas: ≤ 3 palabras, ancladas al objeto, fuera del 16 % inferior y sin tocar caras.
- Cambio de escala siempre con un puente visual (zoom continuo hacia la estructura que se va a ampliar).
- Los números en pantalla salen del guion verificado (`claims`); nunca se inventan.
