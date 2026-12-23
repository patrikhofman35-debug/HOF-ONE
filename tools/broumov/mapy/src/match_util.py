import numpy as np
def dens(P,st=2.0):
    out=[list(P[0])]
    for i in range(len(P)-1):
        a,b=np.array(P[i],float),np.array(P[i+1],float);L=np.hypot(*(b-a));n=max(1,int(L/st))
        for k in range(1,n+1): out.append(list(a+(b-a)*k/n))
    return out
