# Mírové náměstí: vyvýšená pěší plocha uprostřed (světle modrá plocha na mapě) -> čtyřúhelník v metrech
import json,math,cv2,numpy as np,sys
sys.path.insert(0,'/home/claude/bro2');from fr import *
m=cv2.imread('/home/claude/bro2/mos.png').astype(int)
def P(x,z):a=w2mos(x,z);return int(a[0]),int(a[1])
def quad(x0,z0,x1,z1):
    a=P(x0,z0);b=P(x1,z1);sub=m[a[1]:b[1],a[0]:b[0]];B,G,R=sub[...,0],sub[...,1],sub[...,2]
    msk=((B>R+12)&(B>200)&(R>170)&(G>175)).astype(np.uint8)
    msk=cv2.morphologyEx(msk,cv2.MORPH_CLOSE,np.ones((9,9),np.uint8));msk=cv2.morphologyEx(msk,cv2.MORPH_OPEN,np.ones((5,5),np.uint8))
    n,lb,st,_=cv2.connectedComponentsWithStats(msk,8);i=1+np.argmax(st[1:,4])
    ys,xs=np.nonzero(lb==i);pts=np.array([mos2w(x+a[0]+.5,y+a[1]+.5) for x,y in zip(xs,ys)],np.float32)
    hull=cv2.convexHull(pts);e=2.0
    while True:
        ap=cv2.approxPolyDP(hull,e,True).reshape(-1,2)
        if len(ap)<=4: break
        e+=0.5
    c=ap.mean(0);ap=c+(ap-c)*0.985
    return [round(float(v),2) for q in ap for v in q],float(cv2.contourArea(ap))
if __name__=='__main__':
    q,A=quad(-540,-200,-370,-50);print(q,A)
    json.dump({'mir':q},open('/home/claude/bro2/square.json','w'))
