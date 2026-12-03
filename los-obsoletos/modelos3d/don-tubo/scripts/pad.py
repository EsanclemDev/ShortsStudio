import sys, numpy as np
from PIL import Image
from scipy import ndimage
src,dst=sys.argv[1],sys.argv[2]
a=np.asarray(Image.open(src).convert('RGB')).astype(np.int32)
bg=np.median(np.concatenate([a[:20,:20].reshape(-1,3),a[-20:,-20:].reshape(-1,3)]),axis=0)
d=np.abs(a-bg).sum(-1)
mask=d<30   # background
mask=ndimage.binary_opening(mask,iterations=2)
fg=~mask
fg=ndimage.binary_erosion(fg,iterations=2)  # drop antialias fringe
idx=ndimage.distance_transform_edt(~fg,return_distances=False,return_indices=True)
out=a[idx[0],idx[1]]
Image.fromarray(out.astype(np.uint8)).save(dst)
Image.fromarray((fg*255).astype(np.uint8)).save(dst.replace('.png','_mask.png'))
print(bg)
