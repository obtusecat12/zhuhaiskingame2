from validate import *
import subprocess,shutil
out=p/'layers';out.mkdir(exist_ok=True)
data=json.loads((p/'map.json').read_text())
assert data['sanity_gates']['ortho_axis_error_px']<1e-8
W,H=data['logical_width'],data['logical_height']
def read(name):
 return np.frombuffer(subprocess.check_output(['magick',str(p/name),'-depth','8','rgb:-']),np.uint8).reshape(H,W,3)
def write(name,a):
 mode={1:'gray',3:'rgb',4:'rgba'}[1 if a.ndim==2 else a.shape[2]]
 subprocess.run(['magick','-size',f'{a.shape[1]}x{a.shape[0]}','-depth','8',mode+':-',str(out/name)],input=a.clip(0,255).astype(np.uint8).tobytes(),check=True)
for one,two in [('map.png','01_color.png'),('03_normal.png','03_normal.png'),('04_height.png','04_height.png'),('map.json','06_scene_meta.json')]:shutil.copyfile(p/one,out/two)
m=read('class.png');d=read('depth.png');water=m[:,:,1]>127;hard=m[:,:,0]>127
write('02_hard_mask.png',hard*255)
write('05_depth16.png',np.dstack([d,hard*255]))
dist=nd.distance_transform_edt(water)
write('06_water_map.png',np.stack([water*96,np.where(water,64+2*dist,0),dist*4],axis=2))
assert water.sum()>1000
allowed,missing=nav(True)
assert not missing
y=np.array([r[5] for r in data['drawn']],np.float32).reshape(40,60).repeat(25,0).repeat(25,1)
write('world_grid.png',np.stack([255*allowed,255*block.repeat(25,0).repeat(25,1),y*1000],axis=2))
# Base-plane inverse projection. Elevation is a separate channel, avoiding cracks at risers.
v,u=np.ogrid[:H,:W]
a=(u+.5-W/2)/(32*2**.5);b=(v+.5-H/2-1.1*32*.8660254)/(32*2**.5/2)
ii=np.floor((b-a-.625+25)*20).astype(int);jj=np.floor((b+a+37.5)*20).astype(int)
ok=(ii>=0)&(jj>=0)&(ii<1000)&(jj<1500)
row,col=ii[ok],jj[ok];elev=np.zeros((H,W),np.float32);elev[ok]=y[row,col]
ok[ok]=allowed[row,col]
sdf=nd.distance_transform_edt(ok)-nd.distance_transform_edt(~ok)
write('05_walk_nav.png',np.stack([128+np.round(sdf*2),np.where(ok,elev*32*.8660254*4,0),np.where(ok,np.where(elev>.1,40,200),0)],axis=2))
print('water px',water.sum(),'nav px',ok.sum())
