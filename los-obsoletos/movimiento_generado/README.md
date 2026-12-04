# Movimiento generado por texto: prueba con MoMask (4 clips)

Esta es una prueba de texto a movimiento en el PC de Enrique. Todo corre en local, sin GPU, sin cuentas y sin gasto.

## Modelo

- **MoMask** (Guo et al., CVPR 2024), código oficial de github.com/EricGuo5513/momask-codes (rama main, clonado el 2026-12-04).
- **Pesos preentrenados HumanML3D** del script oficial `prepare/download_models.sh` (zip de 188 MB en Google Drive). Son estos:
  - VQ residual: `rvq_nq6_dc512_nc512_noshare_qdp0.2` (net_best_fid)
  - Transformer enmascarado: `t2m_nlayer8_nhead6_ld384_ff1024_cdp0.1_rvq6ns` (latest, epoch 464)
  - Transformer residual: `tres_nlayer8_ld384_ff1024_rvq6ns_cdp0.2_sw` (epoch 440)
  - Estimador de longitud (no se usa, porque la longitud se fija a 100 frames)
- Texto codificado con CLIP ViT-B/32 (oficial de OpenAI).
- No se han bajado los pesos de KIT-ML ni GloVe; solo hacen falta para evaluar.

## Entorno

- **Equipo:** CPU AMD Ryzen (Family 23 Model 113), Windows 10. No se usa GPU (`--gpu_id -1`).
- **Software:** venv propio en `E:\Los Obsoletos\movimiento\venv` con Python 3.12.10, torch 2.15.0+cpu, numpy 2.4.6 y matplotlib 3.8.4.
- **Arreglos de compatibilidad:** el repo está pensado para torch 1.12, Python 3.8 y numpy 1.x. Para que funcione con versiones actuales he tocado lo mínimo:
  - `np.float`/`np.int` pasan a `float`/`int`.
  - `numpy.core.umath_tests.matrix_multiply` pasa a `np.matmul`.
  - `Axes3D(fig)` pasa a `fig.add_subplot(projection='3d')`.
  - `ax.lines = []` pasa a borrar cada línea con `.remove()`.
  - En `gen_t2m.py`, `line.split('#')` pasa a `line.strip().split('#')`. Sin esto, la longitud `#100` del fichero de prompts se ignoraba por el salto de línea.

## Tiempo

- **Las 4 animaciones juntas: 44,7 s.** Incluye cargar los modelos y CLIP (unos 20 s), generar, hacer la IK, sacar el BVH y renderizar el mp4.
- **Un clip suelto: unos 35 s**, casi todo de carga.
- **Generar solo el movimiento: unos 5–6 s por clip de 5 s.**

## Clips

Cada clip dura 100 frames a 20 fps (5 s). Los .npy tienen forma `[100, 22, 3]` con las posiciones de articulaciones de HumanML3D, en metros, con Y hacia arriba y la persona mirando a +Z. Son la versión con IK de pies, la que sale como `_ik` en MoMask.

| Clip | Prompt | Semilla | Observación |
|---|---|---|---|
| a_camina_hacia_camara | a person walks forward toward the camera for a few steps and stops | 42 | **Cumple.** Avanza 2,75 m en +Z durante unos 3,5 s y se para; en el último segundo está casi quieto. |
| b_escucha_asintiendo | a person stands still listening, slightly nodding the head | 42 | **Quieto de verdad** (se desplaza 1 cm), pero el cabeceo es muy flojo (unos 6° de rango). Vale como "escucha"; para asentir claro habría que añadirlo a mano o probar más semillas. |
| c_abre_brazos_teatral | a person opens both arms wide in a theatrical gesture and then lowers them | 42 | **Abre los brazos por encima de los hombros** (hasta 0,97 m entre muñecas) y los baja al final. Empieza ya con los brazos medio arriba, no desde reposo, y se desplaza unos 35 cm. |
| d_cabizbajo_nervioso | a person stands with head down and hands clasped in front, nervous | 7 | **Manos juntas a la altura del pecho** (8 cm entre muñecas), cabeza baja (unos 29°) y balanceo nervioso. Arranca con las rodillas algo flexionadas. Con la semilla 42 salía agachado y con las manos separadas, así que la descarté. Semillas probadas: 42, 7, 123 y 2024. |

## Ficheros por clip

- `<clip>.npy`: articulaciones `[100,22,3]`.
- `<clip>.bvh`: el mismo movimiento como esqueleto BVH, sacado con la IK de MoMask. Se puede importar en Blender.
- `<clip>_esqueleto.mp4`: vista frontal y lateral; la cámara sigue a la pelvis y el avance va escrito en el título. Lo genera `herramientas/ver_esqueleto.py`.
- `<clip>_momask3d.mp4`: el render 3D original de MoMask (muy pequeño en el encuadre).
- `hoja_contacto.png`: frames 0, 25, 50, 75 y 99 de los 4 clips.

## Repetirlo

```powershell
cd "E:\Los Obsoletos\movimiento\momask-codes"
..\venv\Scripts\python gen_t2m.py --gpu_id -1 --ext prueba --text_path prompts_obsoletos.txt --seed 42
```

El fichero de prompts lleva una línea por clip con el formato `texto#frames`, donde los frames van de 4 en 4 y como máximo 196.
