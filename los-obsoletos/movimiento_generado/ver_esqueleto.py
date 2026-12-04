"""Vídeo frontal+lateral de un .npy [frames,22,3] (HumanML3D, Y arriba) y métricas rápidas.
Uso: python ver_esqueleto.py entrada.npy salida.mp4 "titulo" """
import sys, numpy as np, matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.animation import FuncAnimation

CADENAS = [[0,2,5,8,11],[0,1,4,7,10],[0,3,6,9,12,15],[9,14,17,19,21],[9,13,16,18,20]]
COLORES = ['red','blue','black','red','blue']

def metricas(j):
    j = j - [0, j[:, [10, 11], 1].min(), 0]
    raiz = j[:, 0]
    cabeza = j[:, 15] - j[:, 12]
    cabeceo = np.degrees(np.arctan2(cabeza[:, 2], cabeza[:, 1]))
    return dict(
        desplaz_m=round(float(np.linalg.norm(raiz[-1, [0, 2]] - raiz[0, [0, 2]])), 2),
        dir_z_m=round(float(raiz[-1, 2] - raiz[0, 2]), 2),
        sep_munecas_max_m=round(float(np.linalg.norm(j[:, 20] - j[:, 21], axis=1).max()), 2),
        sep_munecas_ini_fin_m=[round(float(np.linalg.norm(j[i, 20] - j[i, 21])), 2) for i in (0, -1)],
        cabeceo_medio_grados=round(float(cabeceo.mean()), 1),
        cabeceo_rango_grados=round(float(np.ptp(cabeceo)), 1),
    )

def video(j, salida, titulo, fps=20):
    j = j - [0, j[:, [10, 11], 1].min(), 0]
    avance = j[:, 0, [0, 2]] - j[0, 0, [0, 2]]
    j = j.copy(); j[..., [0, 2]] -= j[:, 0:1, [0, 2]]  # cámara sigue a la pelvis; el avance va en el título
    fig, axs = plt.subplots(1, 2, figsize=(8, 4.5), dpi=100)
    lim = np.abs(j[..., [0, 2]]).max() + 0.3
    def dibuja(i):
        for ax, h, nombre in ((axs[0], 0, 'frontal (X)'), (axs[1], 2, 'lateral (Z)')):
            ax.cla(); ax.set_xlim(-lim, lim); ax.set_ylim(-0.05, 2.0); ax.set_aspect('equal')
            fig.suptitle(f'{titulo}\navance X {avance[i,0]:+.2f} m  Z {avance[i,1]:+.2f} m', fontsize=9)
            ax.set_title(f'{nombre}  f{i}', fontsize=8); ax.axhline(0, color='0.7'); ax.set_xticks([]); ax.set_yticks([])
            for c, col in zip(CADENAS, COLORES):
                ax.plot(j[i, c, h], j[i, c, 1], color=col, lw=2.5 if c[0] == 0 else 2)
    FuncAnimation(fig, dibuja, frames=len(j)).save(salida, fps=fps)
    plt.close(fig)

if __name__ == '__main__':
    j = np.load(sys.argv[1])
    assert j.ndim == 3 and j.shape[1:] == (22, 3), j.shape
    video(j, sys.argv[2], sys.argv[3])
    print(sys.argv[1], j.shape, metricas(j))
