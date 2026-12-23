import numpy as np,cv2,sys
def deroad(img):
    # silnice z podkladové mapy pryč (tmavě šedé pruhy + jejich bílé lemy) → ve hře je kreslí síť silnic, podklad pod nimi nesmí prosvítat jinou šířkou
    b,g,r=[img[...,i].astype(int) for i in range(3)]
    mx=np.maximum(np.maximum(b,g),r);mn=np.minimum(np.minimum(b,g),r)
    m=((mx<128)&(mx-mn<24)).astype(np.uint8)
    n,lab,st,_=cv2.connectedComponentsWithStats(m,8);keep=np.zeros(n,np.uint8);keep[1:]=(st[1:,cv2.CC_STAT_AREA]>=6);m=keep[lab]
    lem=cv2.dilate(m,np.ones((5,5),np.uint8))&((mx>168)&(mx-mn<22)).astype(np.uint8)
    m=cv2.dilate(m|lem,np.ones((3,3),np.uint8))
    return cv2.inpaint(img,m*255,4,cv2.INPAINT_TELEA)
if __name__=='__main__':
    img=cv2.imread(sys.argv[1]);out=deroad(img);cv2.imwrite(sys.argv[2],out,[cv2.IMWRITE_JPEG_QUALITY,82])
    def crop(im,x,z,rr):
        u=int((x+1750)/2);v=int((z+1300)/2);rp=int(rr/2);return cv2.resize(im[v-rp:v+rp,u-rp:u+rp],(400,400),interpolation=cv2.INTER_NEAREST)
    P=[(-698,-443),(-420,-90),(-60,180),(-900,-300)]
    cv2.imwrite('/tmp/au/inp_cmp.png',np.vstack([np.hstack([crop(img,x,z,120) for x,z in P]),np.hstack([crop(out,x,z,120) for x,z in P])]))
