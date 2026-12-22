import math
def ll2px(lon,lat,z):  # globální css px Web Mercator (256 px dlaždice)
    s=256*2**z; x=(lon+180)/360*s; y=(1-math.log(math.tan(math.radians(lat))+1/math.cos(math.radians(lat)))/math.pi)/2*s; return x,y
def px2ll(x,y,z):
    s=256*2**z; lon=x/s*360-180; n=math.pi-2*math.pi*y/s; lat=math.degrees(math.atan(math.sinh(n))); return lon,lat
