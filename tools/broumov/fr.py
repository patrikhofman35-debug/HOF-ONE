import json,math,sys
sys.path.insert(0,'/home/claude/bro2')
from geo import *
M=json.load(open('/home/claude/bro2/mos.json'));F=json.load(open('/home/claude/bro2/frame.json'))
S=M['S'];mpp=F['mpp']
SHOTS={'t00':(16.332369,50.587548),'s00':(16.330245,50.587486),'s01':(16.335460,50.587486),'s10':(16.330245,50.584250),
 's11':(16.335460,50.584250),'s20':(16.330245,50.581014),'s21':(16.335460,50.581014),'s31':(16.342970,50.582630)}
def shot2g(s,ix,iy):
    gx,gy=ll2px(*SHOTS[s],17);return gx+ix/S-760,gy+iy/S-496
def g2w(gx,gy): return (gx-F['gx0'])*mpp,(gy-F['gy0'])*mpp
def shot2w(s,ix,iy): return g2w(*shot2g(s,ix,iy))
def mos2w(mx,my): return g2w((mx+M['ox'])/S,(my+M['oy'])/S)
def w2mos(x,z): return (x/mpp+F['gx0'])*S-M['ox'],(z/mpp+F['gy0'])*S-M['oy']
