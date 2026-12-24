import ctypes as C,numpy as np,cv2
L=C.CDLL('./sculpt.so'); f=C.c_float; fp=C.POINTER(C.c_float); up=C.POINTER(C.c_uint8)
NAMES='SKIN TOP LOW TRIM LEG LEGX BOOT BOOTX METAL GLOVE GLOVEX HAT HATX FRAME LENS STRAP BAG BAGX BAGO HAIR NECK ZIP LIP SOLE KNIT POM'.split()
PAL={'SKIN':'#dda783','TOP':'#efe3cd','LOW':'#1b1c20','TRIM':'#c9b592','LEG':'#1a1b1f','LEGX':'#c9b592','BOOT':'#e9e6df','BOOTX':'#2a2c31','METAL':'#b9bec6','GLOVE':'#1c1d21','GLOVEX':'#c9b592','HAT':'#1d1e22','HATX':'#33353b','FRAME':'#121317','LENS':'#e8a33a','STRAP':'#c9b592','BAG':'#c23a2e','BAGX':'#1e2025','BAGO':'#ff7a14','HAIR':'#6a4227','NECK':'#23252b','ZIP':'#0d0e10','LIP':'#b9705f','SOLE':'#141518','KNIT':'#c23a2e','POM':'#f0e9dc'}
pal=np.array([[int(PAL[n][i:i+2],16)/255 for i in (1,3,5)] for n in NAMES],np.float32)
def look(mask,yaw,pitch=0.08,c=(0,.95,0),span=2.05,w=520,h=1000):
    o=np.zeros((h,w,3),np.uint8); L.look(mask,f(yaw),f(pitch),f(c[0]),f(c[1]),f(c[2]),f(span),w,h,pal.ctypes.data_as(fp),o.ctypes.data_as(up)); return o[...,::-1]
