import * as T from 'three';
const PI=Math.PI,V=T.Vector3;
export function buildLanes({box,rod,record,solids,line,cyl,loc,set,paths,wall,low,slab,iron,rim,ivory,road,grass,part,blocks,U,tile,dark,fixture,windowBay,glass,wood,brick,roof,cube,chair,table}){
function solid(x,y,z,w,h,d,c){box(x,y,z,w,h,d,c);record(solids,x,z,w,d,y)}
function paving(x,z,w,d,y=.035,c=slab){
 box(x,-.095,z,w,y+.095,d,c)
}
function course(nodes,w,y,c,kind='lane'){
 paths.push({kind,nodes,width:w});
 for(let i=1;i<nodes.length;i++){
 const [a,b]=nodes[i-1],[u,v]=nodes[i],l=Math.hypot(u-a,v-b),t=Math.atan2(v-b,u-a);
 box((a+u)/2,-.079,(b+v)/2,l,y+.079,w,c,-t);
 if(i>1)cyl(a,-.07,b,w/2,.07+y+.001,c,32)
 }
}
function roadLoop(ns,w){
 course(ns,w+2.15,.049,0xadb0ac,'pavement');course(ns,w+.21,.054,0xc8cac3,'curb');course(ns,w,.06,road,'motor');
}
set('Ground');
// Truncated corners turn the parcel into a polygon rather than a nine-square board.
const outline=[[-54,-41],[37,-41],[54,-30],[54,27],[39,41],[-36,41],[-54,31]];
function pad(poly,y,h,c){
 const g=new T.Shape(poly.map(([x,z])=>new T.Vector2(x,-z)));
 part(new T.ExtrudeGeometry(g,{depth:h,bevelEnabled:false}),c,0,y,0,new T.Quaternion().setFromAxisAngle(new V(1,0,0),-PI/2))
}
pad(outline,-.8,.63,iron);pad(outline,-.17,.17,grass);
for(let b of blocks){
 const [x,z,r]=b.site;
 let w=(b.r-b.l)*U+3.19,d=(b.b-b.t)*U+3.19;
 if(r!==0)[w,d]=[d,w];
 paving(x,z,w,d,.042,slab);
}
paving(36,23,20,17,.043,tile);
paving(36.9,-.65,17.6,18,.024,0x9ea6a1);
paving(30,-20.15,34,6,.039,slab);
paving(-3,2.3,31,17,.04,0xb3b4aa);
paving(-34.1,27,26,14,.015,0x9d9f8f);
const walk=(ns,w=2)=>course(ns,w,.032,0xbcbcb1);
walk([[-50,-30],[-50,13.5],[-40,13.5],[-38,23],[-25,23],[-15,23],[-15,38]],2.4);
walk([[-50,-16],[-35,-16],[-25,-11.5]],2.5);
walk([[-19,-37],[-19,-10]],2.6);
walk([[-34,-1],[-24,-1],[-18,2]],2.4);
walk([[12,-37],[12,-19],[14,-16],[9,-6],[9,16]],2.8);
walk([[-5,-10],[-5,-4]],2.2);
walk([[-28,29],[-28,18],[-24,14]],2.3);
walk([[-21,16],[-21,35],[-15,35]],1.9);
walk([[22,13],[22,37],[5,38],[-15,38]],2.4);
walk([[22,27],[30,27]],2.8);
walk([[28,-15],[49,-15],[49,-1],[44,1]],2.8);
walk([[24,3],[33,3],[33,6],[43,6],[43,11]],2.4);
walk([[-35,-37],[35,-37],[43,-33]],2.3);
walk([[18,-31],[18,-35],[40,-35],[40,-32]]);
const loop=[[-25,-11.6],[10,-11.6],[22,-13.4],[31,-13.4],[31,-9],[23,-1],[23,11],[15,16.3],[-20,16.3],[-25,8.6],[-25,-11.6]];
roadLoop(loop,4.9);roadLoop([[23,11],[53.93,11]],4.9);
paving(-25,-11.6,4.9,4.9,.062,road);paving(23,11,4.9,4.9,.063,road);
for(let j=0;j<6;j++)line(46.5+j*.6,.069,11,.32,3.6,0xb8b8ae);
for(let [x,z] of [[-25,6],[5,-11.6],[20,11],[34,11],[-14,16.3]]){
 box(x,.067,z,.55,.015,.77,dark);for(let k=0;k<6;k++)box(x,.083,z-.32+k*.126,.57,.016,.048,low)
}
function fence(x,z,u,v,h=.86,stock=0){
 const len=Math.hypot(u-x,v-z),n=Math.ceil(len/2.8),a=-Math.atan2(v-z,u-x);
 loc((x+u)/2,0,(z+v)/2,a);
 set('Estate-walls');
 box(0,.01,0,len,h,.223,stock?low:slab);box(0,h,0,len,.098,.275,rim);
 for(let k=0;k<=n;k++){
 const xx=-len/2+len*k/n;
 box(xx,0,0,.34,h+.54,.354,wall);box(xx,h+.54,0,.398,.085,.43,rim);
 if(k===n)continue;
 const spacing=len/n;
 for(let l=0;l<7;l++)box(xx+spacing*(l+.5)/7,h+.098,0,.071,.343,.136,stock?iron:ivory,l%2?.62:-.62);
 box(xx+spacing/2,h+.441,0,spacing,.085,.277,stock?iron:ivory)
 }
 paths.push({kind:'wall',nodes:[[x,z],[u,v]],width:.31});loc()
}
for(let i=0;i<outline.length;i++){
 const a=outline[i],b=outline[(i+1)%outline.length];
 if(i===2){fence(54,-30,54,9.16,1.12);fence(54,12.84,54,27,.93)}else fence(...a,...b,i===0||i===6?1.61:.66)
}
for(let row of [
 [-47,-18,-36,-18],[-32,-18,-22,-18],[-22,-18,-22,-14.6],
 [-17,-37,-17,-18,1.44],[-17,-17,-7,-17],[-3,-17,7,-17],[7,-17,7,-18.6],
 [9,-37,9,-32,1.33],[-30,-11,-30,-3],[-30,1,-30,4],
 [-18,-6,-18,-1],[-18,3,-18,11],[-18,11,-6,11],[-2,11,6,11],[6,11,6,8],
 [-44,18,-41.5,18],[-38,18,-30,18],[-25,20,-17,20],[-17,20,-17,22],[-17,25,-17,31],
 [-11,20,1,20],[6,20,20.8,20],[20.8,20,20.8,26],[20.8,31,20.8,36.6],
 [26.8,15,26.8,24],[26.8,29,26.8,32],[26.8,32,42,32],
 [28,7.6,34,7.6],[45.7,-10,45.7,-4],[45.7,5.34,45.7,7],[45.7,7,42,7]
])fence(...row);
function unit(id,x,z,w,d,angle,kind=0){
 loc(x,0,z,angle);
 const group='Annex-'+id;
 set(group+'-Deck');box(0,-.05,0,w,.19,d,0xbeb7ac);
 set(group);
 const sides=[[-w/2,0,.166,d,1.39],[w/2,0,.166,d,.72],[0,-d/2,w,.166,1.72]];
 for(let [u,v,a,b,h] of sides){
  solid(u,.14,v,a,h,b,wall);
  set(group+'-Envelope');box(u,h+.14,v,a,2.82-h,b,wall);set(group)
 }
 for(let s of [-1,1]){
  const length=w*.5-.55;
  solid(s*(.55+length*.5),.14,d/2,length,.7,.16,low);
  set(group+'-Envelope');
  box(s*(.55+length*.5),.84,d/2,length,2.12,.16,slab);
  if(length>1.07)windowBay(s*(.55+length*.5),1.06,d/2+.094,Math.min(1.6,length-.28),1.21,true);
  else box(s*(.55+length*.5),.87,d/2+.086,length,.99,.11,glass);
  set(group)
 }
 loc(x+Math.sin(angle)*d/2,.06,z+Math.cos(angle)*d/2,angle);fixture(id+'-entry','door');loc(x,0,z,angle);
 set(group+'-Envelope');
 box(0,2.51,d/2,1.11,.46,.19,low);
 box(0,2.94,0,w+.43,.183,d+.49,slab);
 if(kind===2||kind===1){
  for(let j=0;j<Math.ceil(w/.26);j++)part(cube,j%2?roof:low,-w/2+.13+j*.26,3.424,0,new T.Quaternion().setFromAxisAngle(new V(1,0,0),.107),.263,.116,d+.62);
  box(0,3.11,-d/2,w,.52,.164,low)
 }else if(id!=='watch'){
  for(let s of [-1,1]){box(s*w*.5,3.12,0,.146,.38,d,wall);box(0,3.12,s*d*.5,w,.38,.146,wall)}
  box(w*.24,3.12,-d*.22,1.26,.46,.97,low);box(w*.24,3.58,-d*.22,1.33,.084,1.064,rim)
 }
 if(kind!==3){
  const n=Math.floor(w/.35);
  for(let j=0;j<n;j++)part(cube,j%2?slab:glass,-w*.5+w*(j+.5)/n,2.56,d*.5+.71,new T.Quaternion().setFromAxisAngle(new V(1,0,0),.206),w/n+.003,.067,1.52)
 }
 set('Fit-'+id);
 if(kind===0){table(-.61,-.76,1.77,.72);chair(-.55,.11);box(-1.08,.826,-.76,.48,.39,.46,iron);solid(w*.5-.56,-.01,-.74,.64,1.84,1.54,wood)}
 if(kind===3){solid(-.97,.14,0,1.17,1.79,d-.98,glass);solid(.94,.14,-.85,1.23,1.69,1.37,iron);for(let k=0;k<4;k++)box(.94,.4+k*.284,-.126,.87,.068,.092,low)}
 loc()
}
unit('pump',-49.4,10.57,4.1,3.44,PI/2,3);
unit('storeroom',-17.89,34.7,4.5,4.7,-PI/2,3);
unit('repair',48,-23.7,5.69,6.1,0,0);
unit('janitor',-39.96,15.18,5.2,4.28,0,0);
function column(x,z,h=3){
 solid(x,0,z,.384,h,.384,slab);box(x,.03,z,.496,.31,.496,low);box(x,h-.2,z,.597,.209,.597,rim)
}
set('Arcade');
for(let x of [15.83,19.1,23.67,26.4,29.01,33.36,36.37,40.19,44.09])column(x,-17.78,3.22);
set('Arcade-Envelope');
box(30,3.18,-19.08,28.73,.22,3.26,rim);box(30,2.91,-17.78,28.65,.31,.309,slab);
for(let j=0;j<17;j++)box(16.56+j*1.681,3.4,-19.08,1.65,.085,3.2,slab);
for(let x of [17.54,21.63,30.11,39.24])box(x,2.34,-17.75,2.41,.55,.16,iron);
// D's east wing bridges the lane. Ground-level 3.8 m opening with an upper gallery.
set('D-Arcade');
for(let x of [6.08,10.87])for(let z of [-3.14,.013,3.15])column(x,z,3.22);
unit('watch',13.19,0,4.34,6.47,0,0);
set('D-Wing-Envelope');
for(let k=0;k<2;k++){
 const y=3.18+2.92*k;
 box(10.62,y,0,9.88,.184,6.85,slab);
 box(10.62,y+.184,-.69,9.68,2.749,5.28,wall);
 for(let x of [7.23,10.48,13.96]){
  windowBay(x,y+1.06,1.99,1.63,1.28);box(x+1.09,y+.189,2.03,.63,2.23,.118,iron)
 }
 box(10.6,y+.19,3.33,9.81,.51,.176,slab);box(10.6,y+1.13,3.33,9.81,.071,.117,iron);
 for(let j=0;j<40;j++)box(5.76+j*.247,y+.7,3.33,.034,.43,.05,iron);
 for(let x of [6.08,10.87,15.28])box(x,y,3.19,.235,2.92,.251,slab)
}
box(10.61,9,0,10.29,.24,7.15,rim);
for(let s of [-1,1]){box(10.61,9.24,s*3.41,9.86,.41,.18,slab);box(10.61+s*4.85,9.24,0,.19,.41,6.84,slab)}
function stairs(id,x,z,a,N){
 loc(x,0,z,a);set('Stair-'+id);
 solid(0,0,0,3.22,.14,4.32,slab);
 for(let s of [-1,1]){
  box(1.52*s,.14,0,.19,1.34,4.32,wall);
  box(1.52*s,1.48,0,.23,.084,4.32,rim);
 }
 for(let i=0;i<9;i++){
  box(-.71,.14,1.76-i*.279,1.299,.1667*(i+1),.283,slab);
  box(.71,1.47+.1667*i,-.467+i*.279,1.3,.331,.28,low);
  for(let s of [-1,1]){
   const z=s<0?1.76-i*.279:-.467+i*.279;
   rod(s*.08,(s<0?.28:1.78)+i*.1667,z,s*.08,(s<0?1.13:2.63)+i*.1667,z,.025)
  }
 }
 box(0,.14,-1.368,2.83,1.5,1.478,slab);
 rod(-.08,1.13,1.76,-.08,2.46,-.47,.04);rod(.08,2.63,-.47,.08,3.96,1.76,.04);
 set('Stair-'+id+'-Envelope');
 for(let f=0;f<N;f++){
  for(let s of [-1,1])box(1.52*s,3*f,0,.195,3,4.32,wall);
  box(0,3*f,-2.09,3.02,3,.16,slab);
  if(f){box(0,3*f,2.06,3.13,3,.144,glass);
  for(let j=0;j<7;j++)box(0,3*f+.24+j*.385,2.19,3.1,.123,.21,ivory);
  for(let j=-3;j<=3;j++)box(j*.407,3*f,2.19,.115,3,.21,ivory)}
 }
 box(0,3*N,0,3.53,.31,4.66,rim);loc()
}
stairs('B',10.04,-28.64,PI/2,4);
stairs('C',-31.29,6.55,PI/2,5);
stairs('E',-13.98,24.45,-PI/2,4);
loc();
}
