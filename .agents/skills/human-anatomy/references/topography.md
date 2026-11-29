# Topografía y paleta

## Convenciones

- Vista frontal: la **izquierda del paciente** aparece a la **derecha del espectador**. En el espacio local del personaje (mirando a +Z), su izquierda es +X.
- Coordenadas aproximadas como fracción de la altura del personaje H (suelo 0, coronilla 1), en el eje del cuerpo (x=0) salvo que se indique.

| Estructura | Altura (y/H) | Lado (x) | Profundidad | Relaciones clave |
|---|---|---|---|---|
| Cerebro | 0,90–0,98 | centro | | dentro del cráneo; cerebelo posterior e inferior |
| Corazón | 0,70–0,76 | ligeramente a la izquierda (+X), ápex abajo a la izquierda | anterior, tras el esternón | entre los pulmones, sobre el diafragma |
| Pulmones | 0,66–0,80 | ambos lados | | el izquierdo es más pequeño (escotadura cardíaca); base sobre el diafragma |
| Diafragma | ≈ 0,64 | | | cúpula; separa tórax y abdomen |
| Hígado | 0,58–0,64 | derecha (−X) | anterior | bajo el diafragma; vesícula en su cara inferior |
| Estómago | 0,57–0,63 | izquierda (+X) | anterior | en forma de J; el esófago entra por arriba a la izquierda |
| Bazo | 0,60 | izquierda, posterior | posterior | tras el estómago |
| Páncreas | 0,57 | horizontal, de centro a izquierda | posterior al estómago | |
| Riñones | 0,55–0,60 | ambos lados | **posteriores** (retroperitoneales) | el derecho algo más bajo por el hígado |
| Intestino delgado | 0,45–0,55 | central | anterior | enmarcado por el colon |
| Colon | 0,42–0,58 | marco (ascendente a la derecha, transverso arriba, descendente a la izquierda) | | |
| Vejiga | 0,47 | centro | anterior, en la pelvis | |

## Escala relativa (respecto al corazón = 1)

Cerebro 1,3 · pulmón 1,6 (alto) · hígado 1,9 (ancho) · estómago 1,2 · riñón 0,9 · bazo 0,9 · vejiga 0,7.

## Paleta de tejidos (estable en todo el vídeo)

| Tejido | Color | Material |
|---|---|---|
| Músculo esquelético | `#c8414f` | rough 0,6; estrías con partes alargadas |
| Tendón / fascia | `#f1e9da` | rough 0,4; algo brillante |
| Hueso | `#efe6d2` | rough 0,8 |
| Cartílago | `#c9e4ea` | opacity 0,85 |
| Nervio | `#ffd166` | emissive 0,2; la señal es una esfera emisiva |
| Arteria | `#e63946` | |
| Vena | `#3a6ea5` | |
| Grasa | `#ffe8a3` | rough 0,7 |
| Piel (corte) | `#e8b598` | |
| Mucosa (estómago, intestino) | `#f28482` | rough 0,35 |

Son colores divulgativos convencionales, no realistas: priorizan la distinción entre tejidos.
