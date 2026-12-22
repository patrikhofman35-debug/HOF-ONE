# herní místa pro Broumov (osa x = východ, z = jih), sdílí build_data.py (GAME=1) a export_game.py
GA={'x':-92.0,'z':168.0,'L':64,'W':34}
def drv(id,cx,cz,W,D,flip,h,**k):
    x0,x1,z0,z1=cx-W/2,cx+W/2,cz-D/2,cz+D/2
    d0,d1=cx-6,cx+6
    lot={'x0':x0-2,'z0':z0-(1.5 if flip else 2.4),'x1':x1+2,'z1':z1+(2.4 if flip else 1.5)}
    b={'id':id,'cx':cx,'cz':cz,'x0':x0,'x1':x1,'z0':z0,'z1':z1,'d0':d0,'d1':d1,'h':h,'flip':flip,'lot':lot};b.update(k);return b
DRV=[drv('hub',272.0,170.0,28,25,True,8.5,n='RACE HUB',road=[273.3,191.45]),
     drv('ws',-16.7,445.3,28,23,False,7,n='DÍLNA',road=[-17.9,423.6]),
     drv('shop',51.9,263.6,32,26,False,7.5,n='AUTOSALON',road=[50.5,238.7])]
GA_ROAD=None  # dopočítá se (nejbližší bod Přadlácké)
def excl():
    R=[(GA['x']-4,GA['z']-4,GA['x']+GA['L']+12,GA['z']+GA['W']+4)]
    for b in DRV:
        L=b['lot'];R.append((L['x0']-1,L['z0']-1,L['x1']+1,L['z1']+1))
        dz=L['z1'] if b['flip'] else L['z0'];rx,rz=b['road'];R.append((min(b['cx'],rx)-7,min(dz,rz)-1,max(b['cx'],rx)+7,max(dz,rz)+1))
    return R
