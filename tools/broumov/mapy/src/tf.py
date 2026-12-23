# převod souřadnic: podklad mapy.cz (registrace na mozaiku) → herní souřadnice (rámec domů ve hře)
import json,numpy as np
_r=np.array(json.load(open('/home/claude/rd/work/shift.json')),float)
_A=json.load(open('/home/claude/rd/work/aff.json'));_ax=np.array(_A['ax']);_az=np.array(_A['az'])
_res=np.c_[_r[:,0]+_r[:,2]-(_r[:,0]*_ax[0]+_r[:,1]*_ax[1]+_ax[2]),_r[:,1]+_r[:,3]-(_r[:,0]*_az[0]+_r[:,1]*_az[1]+_az[2])]
SIG=200.0
def m2g(x,z):
    gx=x*_ax[0]+z*_ax[1]+_ax[2];gz=x*_az[0]+z*_az[1]+_az[2]
    w=np.exp(-((_r[:,0]-x)**2+(_r[:,1]-z)**2)/(2*SIG*SIG));sw=w.sum()
    if sw>1e-6:
        k=sw/(sw+1.5);gx+=k*(w@_res[:,0])/sw;gz+=k*(w@_res[:,1])/sw
    return float(gx),float(gz)
def g2m(x,z):
    mx,mz=x,z
    for _ in range(6):
        gx,gz=m2g(mx,mz);mx+=x-gx;mz+=z-gz
    return float(mx),float(mz)
