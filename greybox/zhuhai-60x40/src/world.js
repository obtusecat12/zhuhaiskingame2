import source from "./map.json" with {type:"json"};
// +Y up, +X east, +Z south. Coordinates and clearances in metres.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export function buildWorld(scene){
const V=T.Vector3, PI=Math.PI, tau=2*PI;
const wall=0xd2d0c8, rim=0xece9df, slab=0xb3b4ae, low=0x969d9d, dark=0x435054, iron=0x536167, glass=0x68777b, tile=0xabb4b2, roof=0x808b8e, wood=0x8d8880, ivory=0xdedacf, black=0x303b42;
const trees=[],layers={}, buckets=new Map(), mats=new Map(), marks=[], solids=[], floors=[];
let layer,frame=new T.Matrix4(),seed=941;
function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
function loc(x=0,y=0,z=0,a=0){frame=new T.Matrix4().makeRotationY(a).setPosition(x,y,z)}
function set(s){layer=s;if(!layers[s]){let g=new T.Group(); g.name=s;scene.add(g);layers[s]=g}}
function part(g,c,x,y,z,q=0,sx=1,sy=1,sz=1){
 const a=typeof q==='number'?new T.Quaternion().setFromAxisAngle(new V(0,1,0),q):q;
 const mat=new T.Matrix4().compose(new V(x,y,z),a,new V(sx,sy,sz)).premultiply(frame);
 const key=layer+'_'+c;
 if(!buckets.has(key))buckets.set(key,{layer,c,all:[]});
 buckets.get(key).all.push([g,mat]);
}
const cube=new T.BoxGeometry(), cylinders=new Map();
function box(x,y,z,w,h,d,c=wall,a=0){part(cube,c,x,y+h/2,z,a,w,h,d)}
function cyl(x,y,z,r,h,c,n=16,k=1){const id=n+':'+k;if(!cylinders.has(id))cylinders.set(id,new T.CylinderGeometry(k,1,1,n));part(cylinders.get(id),c,x,y+h/2,z,0,r,h,r)}
function rod(x,y,z,u,v,w,r,c=iron,n=7){let delta=new V(u-x,v-y,w-z),len=delta.length();if(len<1e-6)return;part(new T.CylinderGeometry(r,r,len,n),c,(x+u)/2,(y+v)/2,(z+w)/2,new T.Quaternion().setFromUnitVectors(new V(0,1,0),delta.normalize()))}
function ring(x,y,z,r,t,c,vertical=false,n=32,arc=tau,a=0){part(new T.TorusGeometry(r,t,6,n,arc),c,x,y,z,new T.Quaternion().setFromEuler(new T.Euler(vertical?0:PI/2,0,a)))}
function record(array,x,z,w,d,y=0){const b=new T.Box3(new V(x-w/2,y,z-d/2),new V(x+w/2,y,z+d/2)).applyMatrix4(frame);array.push([b.min.x,b.min.z,b.max.x,b.max.z,b.min.y,layer].map(v=>typeof v==='number'?+v.toFixed(4):v))}
function solid(x,y,z,w,h,d,c){box(x,y,z,w,h,d,c);record(solids,x,z,w,d,y)}
function floor(x,y,z,w,h,d,c){const original=layer;set(layer+"-Deck");box(x,y,z,w,h,d,c);set(original);record(floors,x,z,w,d,y+h)}
function point(id,x,y,z){marks.push({id,world:new V(x,y,z).applyMatrix4(frame).toArray()})}
function line(x,y,z,w,d,c){box(x,y,z,w,.009,d,c)}
function pipes(x,y,z,h){rod(x,y,z,x,y+h,z,.072,low);for(let j=.38;j<h;j+=1.53)cyl(x,y+j,z,.091,.07,iron)}
function windowBay(x,y,z,w,h,bars=false){
 box(x,y,z,w,h,.08,glass);
 for(let i=0;i<4;i++)box(x-w/2+i*w/3,y,z+.06,.055,h,.06,rim);
 for(let t of [0,h*.73,h])box(x,y+t-.03,z+.07,w+.05,.06,.07,rim);
 box(x,y-.11,z+.06,w+.26,.11,.38,slab);
 box(x,y+h+.05,z+.12,w+.3,.09,.52,rim);
 if(bars){for(let t=0;t<=w;t+=.17)box(x-w/2+t,y-.04,z+.24,.023,h+.08,.025,dark);
 for(let t of [0,.47,h])box(x,y+t,z+.23,w+.08,.036,.045,iron)}
}
function balcony(x,y,z,w,f){
 box(x,y-.11,z+.62,w,.16,1.46,slab);
 box(x,y+.04,z+1.29,w,.45,.15,wall);
 box(x,y+.45,z+1.29,w,.08,.22,rim);
 for(let s of [-1,1])box(x+s*(w/2-.07),y,z+.65,.14,1.04,1.39,wall);
 for(let j=0;j<19;j++)box(x-w*.47+j*w*.94/18,y+.52,z+1.29,.035,.49,.045,iron);
 box(x,y+1,z+1.29,w,.068,.09,dark);
 rod(x-w*.47,y+2.42,z+1.05,x+w*.47,y+2.42,z+1.05,.022);
 if(f%3!==0)for(let i=0;i<2;i++){let xx=x-.88+i*.81;let h=.72+rand()*.46;box(xx,y+2.44-h,z+1.05,.58,h,.045,[low,rim,roof][(f+i)%3]);if(i===1)box(xx,y+2.13,z+1.05,.9,.29,.06,rim)}
 cyl(x+1.13,y+.05,z+.81,.2,.36,wood,10,1.22)
}
function chair(x,z){for(let i of [-1,1])for(let j of [-1,1])box(x+i*.19,0,z+j*.18,.045,j===1?.89:.44,.045,wood);solid(x,.42,z,.46,.055,.46,wood);box(x,.7,z+.18,.45,.14,.045,wood)}
function table(x,z,w,d){solid(x,.75,z,w,.075,d,wood);for(let a of [-1,1])for(let b of [-1,1])box(x+a*(w/2-.08),0,z+b*(d/2-.08),.07,.75,.07,wood)}
function shelf(x,z,n,drink){
 solid(x,0,z,n,.14,.56,wood);
 for(let s of [-1,1])box(x+s*(n/2-.045),0,z,.09,2.21,.54,wood);
 for(let j=0;j<5;j++){
 box(x,.35+j*.43,z,n,.053,.55,slab);
 for(let k=-n/2+.25;k<n/2-.12;k+=.29){
 const c=[glass,ivory,slab,wood][Math.floor(rand()*4)];
 if(rand()<.19)continue;
 if(drink||j===1){cyl(x+k,.41+j*.43,z,.095,.219,c,8,.85);cyl(x+k,.624+j*.43,z,.046,.105,c,7)}
 else box(x+k,.408+j*.43,z,.25,.14+rand()*.21,.35,c)
 }
 }
}
function bike(x,z,a){
 const saved=frame;frame=frame.clone().multiply(new T.Matrix4().makeRotationY(a).setPosition(x,0,z));
 for(let s of [-1,1]){
 let u=.59*s;
 ring(u,.36,0,.334,.029,black,true,24);
 ring(u,.36,0,.298,.015,slab,true,24);
 for(let k=0;k<6;k++){const dx=.301*Math.cos(k*PI/6),dy=.301*Math.sin(k*PI/6);rod(u-dx,.36-dy,0,u+dx,.36+dy,0,.007,low,4)}
 }
 for(let [u,v,p,q] of [[-.59,.36,-.17,.89],[-.59,.36,0,.31],[0,.31,-.2,.98],[0,.31,.45,.82],[-.17,.87,.43,.89],[.59,.36,.39,1.04]])rod(u,v,0,p,q,0,.024,dark);
 box(-.19,.96,0,.29,.063,.15,dark);box(-.61,.735,0,.45,.04,.21,iron);
 rod(.4,1.07,-.26,.4,1.07,.26,.021,iron);ring(0,.31,.06,.107,.02,slab,true,12);
 box(.659,.79,0,.32,.236,.33,low);box(.659,1.02,0,.33,.018,.35,dark);
 record(solids,0,0,1.81,.36);frame=saved
}
function lamp(x,z){
 cyl(x,.03,z,.21,.62,iron,10,.61);cyl(x,.64,z,.091,3.97,dark,10,.63);
 rod(x,4.58,z,x,4.99,z+.46,.053);rod(x,4.99,z+.46,x,4.99,z+1.14,.053);
 cyl(x,4.79,z+1.17,.361,.23,iron,12,.32);cyl(x,4.71,z+1.17,.269,.08,rim,12);
 record(solids,x,z,.42,.42)
}
function phone(x,z){
 solid(x,.01,z,1.18,.13,1.06,slab);box(x,.13,z-.48,1.12,2.09,.09,glass);
 for(let s of [-1,1]){box(x+s*.52,.11,z,.07,2.11,.98,iron);box(x+s*.56,.91,z,.05,1.21,.81,slab)}
 box(x,2.2,z,1.33,.31,1.24,iron);box(x,2.25,z+.63,1.17,.17,.03,rim);box(x,1.08,z-.28,.51,.65,.29,black);box(x+.091,1.34,z-.11,.18,.21,.041,rim);
}
// The original grid stays intact, including the final void row.
const {MAP,rooms,objects,tiles,TILE,blocked}=source;
const U=1.25,X=i=>(i-29.5)*U,Z=j=>(j-19.5)*U;
const here=(i,j)=>MAP[j]?.[i]??' ';
const ground=[0,.06,.06,.06,.06,0,.06,.03,.03,.16,.16,.16];
const at=(x,y)=>ground[tiles[Math.round(y)*60+Math.round(x)]];
const blocks=[];
for(let k=0;k<5;k++){
 const a=rooms[k*2],b=rooms[k*2+1];
 blocks.push({id:'ABCDE'[k],l:a.x-1,r:b.x+b.w,t:a.y-1,b:b.y+b.h,n:[5,6,4,5,4][k]});
}
blocks.push({id:'Shop',l:46,r:57,t:1,b:10,n:1});
const block=(x,y)=>blocks.find(b=>x>=b.l&&x<=b.r&&y>=b.t&&y<=b.b);
const drawn=[],placed=[],extra=[];
const grass=0x88938a,road=0x687277;
function geomark(id,i,j){marks.push({id,tx:i,ty:j,world:[X(i),at(i,j),Z(j)]})}
function surface(i,j){
 const c=here(i,j),t=tiles[j*60+i],b=block(i,j),y=at(i,j),x=X(i),z=Z(j);
 drawn.push([i,j,c,x,z,y,t,Number(blocked[j][i])]);
 if(t===0)return;
 set('Ground');
 const color=t===TILE.ROAD?road:t===TILE.SIDEWALK?0xb8b9b4:t===TILE.BUSH||t===TILE.GRASS?grass:t===9?(b?.id==='E'?0xb5ada2:0xc2b9a9):slab;
 box(x,-.23,z,U,y+.23,U,color);
 if(t===6||t===9){
 const q=t===9?0xafa99f:low;
 line(x-.611,y,z,.016,U,q);line(x,y,z-.61,U,.016,q);
 }
 if(t===6)for(let s of [-1,1])if(here(i,j+s)==='.')box(x,y,z+s*.56,1.22,.046,.13,ivory);
 if(c==='.'&&[12,25].includes(j)&&i%3===0&&i<58)line(x,.003,z+.614,1.77,.068,0xabb0a9);
 if(t===8){
 set('Shrub-beds');box(x,.03,z,1.12,.23,1.12,low);box(x,.26,z,1,.09,1,wood);
 for(let h=-1;h<2;h++)for(let v=-1;v<2;v++)box(x+h*.31,.35,z+v*.31,.32,.22+.28*rand(),.32,0x657770);
 }
}
for(let j=0;j<40;j++)for(let i=0;i<60;i++)surface(i,j);
set('Ground');box(0,-.54,-.625,75,.31,48.75,iron);
function wallAt(i,j,b){
 const c=here(i,j),id=b.id,shop=id==='Shop';
 const side=i===b.l||i===b.r,top=j===b.t,front=j===b.b;
 if(shop&&!side&&!top&&!front){
 set('Shop-Deck');box(X(i),.06,Z(j),U,.1,U,0xaca99e);return}
 if(!'#wuSDL'.includes(c))return;
 const a=(!top&&!front&&(side||id==='A'||id==='C'||id==='D'))?(i===b.l?-PI/2:PI/2):top?PI:0;
 loc(X(i),.06,Z(j),a);
 const ext=side||front||top,corner=side&&(front||top);
 const h=ext?((top||i===b.l&&!front)?1.76:.73):1.05;
 const thick=corner?U:ext?.49:.28;
 const wide=U;
 const open=c==='D'||c==='L';
 set(id+'-Walls');
 if(open){
  for(let s of [-1,1])box(.568*s,0,0,.114,1.12,thick,wood);
  box(0,.07,0,1.04,.041,thick+.03,c==='L'?0x993f35:iron);
  if(ext){box(0,.099,0,1.02,.72,.088,c==='L'?0x89483e:0x627375);
   box(0,.73,.057,.67,.063,.05,rim)}
  else box(-.476,.1,-.47,.053,.87,.91,wood);
 }else{
  box(0,0,0,wide,h,thick,ext?wall:slab);box(0,h,0,wide,.05,thick+.027,rim);
  box(0,0,0,wide,.18,thick+.03,low);
  if(c==='w'||c==='u')box(0,h+.05,0,1.11,.043,thick+.045,c==='w'?0xbba778:glass);
  if(c==='S')for(let v=.12;v<h;v+=.101)box(0,v,.269,U,.088,.078,roof)
 }
 set(id+'-Envelope');
 if(open){
  for(let s of [-1,1])box(.568*s,1.12,0,.114,1.2,thick,wood);
  box(0,2.32,0,wide,.62,thick,wall);
  if(ext){
   box(0,.819,0,1.02,1.5,.09,c==='L'?0x89483e:0x627375);
   box(0,1.34,.065,.79,.73,.04,dark);
   for(let k=-2;k<=2;k++)box(.166*k,1.34,.091,.02,.74,.031,slab);
   box(0,2.47,.59,2.51,.16,1.68,rim);
   for(let k of [-1,1])rod(k*.91,2.13,.24,k*.91,2.47,1.26,.032);
  }else box(-.476,.97,-.47,.053,1.33,.91,wood)
 }else{
  box(0,h+.05,0,wide,2.89-h,thick,wall);
  if(c==='w'||c==='u'){windowBay(0,.91,.277,1.18,1.42,true);if(c==='w')box(0,.919,.321,1.12,1.35,.012,0xbba778)}
  if(c==='S')for(let v=h;v<2.42;v+=.101)box(0,v,.27,U,.088,.078,roof)
 }
 loc()
}
for(let j=0;j<39;j++)for(let i=0;i<60;i++){
 const b=block(i,j);
 if(b){wallAt(i,j,b);continue}
 if(here(i,j)!=='#')continue;
 set('Boundary');
 loc(X(i),.06,Z(j),i===0||i===59?PI/2:0);
 let h=j===0||i===0?1.46:.65;
 box(0,0,0,U,h,.31,slab);
 if((i+j)%3===0){box(0,0,0,.34,h+.51,.4,wall);box(0,h+.5,0,.45,.085,.48,rim)}
 for(let k=-2;k<=2;k++)box(k*.248,h,0,.071,.38,.127,rim,k%2?.64:-.64);
 box(0,h+.38,0,U,.087,.36,ivory);loc()
}
// Upper storeys share the same wall axes as the ground floor. No walkable upstairs.
for(let b of blocks){
 const {id,l,r,t,b:bottom,n}=b, w=(r-l)*U+.5,d=(bottom-t)*U+.5;
 const mx=X((l+r)/2),mz=Z((t+bottom)/2);
 loc(mx,0,mz);set(id+'-Envelope');
 if(id!=='Shop'){
 const doorX=X(MAP[id==='A'||id==='B'?bottom:t].indexOf(id==='B'?'L':'D',l))-mx;
 const stair=Math.max(-w/2+4,Math.min(w/2-4,doorX));
 for(let f=1;f<n;f++){
  const y=f*3;
  box(0,y,0,w,3,d,wall);box(0,y-.09,0,w+.21,.139,d+.19,slab);
  for(let s of [-1,1]){
   const x=stair+s*1.21;
   box(x,y,d/2+.11,.21,3,.33,rim);
   let lo=s<0?-w/2+.16:stair+1.48,hi=s<0?stair-1.48:w/2-.16;
   const count=Math.max(1,Math.round((hi-lo)/3.74));
   for(let k=0;k<count;k++){
    const x=lo+(hi-lo)*(k+.5)/count,bay=(hi-lo)/count;
    windowBay(x,y+.88,d/2+.024,Math.min(bay-.52,2.19),1.48,f===1&&k%2===1);
    if((s<0?k===0:k===count-1)&&bay>2.95){
     box(x-.72,y+.055,d/2+.083,.83,2.28,.067,glass);
     balcony(x,y,d/2,Math.min(3.58,bay-.16),f+k+(s>0?1:0));
     if(f===n-1)box(x,y+3,d/2+.61,Math.min(3.75,bay),.17,1.62,ivory)
    }else if((k+f)%3===1){
      box(x,y+.18,d/2+.34,1.02,.48,.54,slab);
      for(let v=0;v<5;v++)box(x,y+.27+v*.075,d/2+.63,.84,.027,.033,iron)
    }
    box(x,y+.94,-d/2-.036,1.6,1.32,.078,glass);box(x,y+2.33,-d/2-.15,1.85,.09,.41,rim);
   }
   for(let j=-1;j<=1;j++){
    const z=j*d*.314;
    box(s*(w/2+.021),y+.98,z,.09,1.35,1.63,glass);
    for(let k of [-.8,0,.8])box(s*(w/2+.09),y+.99,z+k,.078,1.35,.058,ivory);
    for(let k of [.97,1.95,2.32])box(s*(w/2+.09),y+k,z,.1,.061,1.68,ivory);
    box(s*(w/2+.16),y+2.38,z,.51,.089,1.86,slab)
   }
  }
  box(stair,y,d/2+.055,2.32,3,.115,iron);
  for(let j=0;j<7;j++)for(let k=-2;k<=2;k++){
   let xx=stair+k*.43,yy=y+.21+j*.397;
   box(xx,yy,d/2+.16,.435,.079,.121,ivory);
   box(xx+(j%2?.106:-.106),yy,d/2+.16,.075,.405,.121,ivory)
  }
 }
 for(let s of [-1,1]){pipes(s*(w/2-.14),.12,d/2+.39,3*n-.16);pipes(stair+s*1.36,.15,d/2+.34,n*3-.17)}
 }
 const y=n*3;
 box(0,y-.04,0,w+.51,.23,d+.49,rim);box(0,y+.19,0,w+.02,.1,d+.04,roof);
 for(let s of [-1,1]){
  box(0,y+.22,s*d/2,w,.57,.18,slab);box(0,y+.79,s*d/2,w+.2,.083,.235,rim);
  box(s*w/2,y+.22,0,.18,.57,d,slab);box(s*w/2,y+.79,0,.23,.083,d+.19,rim);
 }
 for(let j=0;j<12;j++)box(w*((j+.5)/12-.5),y+.29,0,w/12-.034,.114,d-.37,slab);
 if(id!=='Shop'){
 const off=(id==='A'||id==='C')?-3.77:(id==='E'?1.46:-.57);
 box(off,y+.4,-.3,3.36,2.48,4.46,wall);box(off,y+2.88,-.3,3.86,.21,4.91,rim);
 box(off+.6,y+.4,1.976,1.06,2.17,.119,iron);for(let j=0;j<5;j++)box(off-.8,y+1.51+.17*j,1.99,.91,.076,.12,glass);
 for(let s of [-1,1])box(off+s*.99,y+3.09,-.3,.24,.44,2.44,low);
 box(off,y+3.53,-.3,3.09,1.51,2.62,slab);box(off,y+5.04,-.3,3.32,.14,2.84,ivory);
 box(off+.49,y+5.18,-.4,.83,.085,.78,iron);
 pipes(off+1.76,y+.41,-.32,4.23);rod(off+1.76,y+4.62,-.32,off+1.49,y+4.62,-.32,.073);
 rod(5.6,y+.4,-2.2,5.6,y+3.67,-2.2,.042);
 for(let k=-2;k<=2;k++)rod(4.77,y+3.48,-2.2+k*.46,6.43,y+3.48,-2.2+k*.46,.022);
 rod(5.6,y+3.48,-3.24,5.6,y+3.48,-1.19,.028)
 }else for(let s of [-1,1]){
  box(s*3.65,y+.4,-1.78,1.97,.61,1.46,low);
  for(let k=-2;k<=2;k++)box(s*3.65,y+.5+.096*k+.17,-1.025,1.83,.041,.088,iron);
  box(s*3.65,y+1.01,-1.78,2.16,.135,1.69,rim)
 }
 loc()
}
// Original world.objects, including the decorative layer which does not occupy the collision grid.
for(const o of objects){
 const {type,tx:i,ty:j,id}=o;
 const x=X(i),z=Z(j);
 loc(x,at(i,j),z);set('Original-'+type);
 placed.push([id,i,j,x,z]);geomark(id,i,j);
 switch(type){
 case 'cabinet':
  box(0,0,0,1.11,1.98,.74,wood);box(0,1.98,0,1.19,.083,.81,slab);
  for(let s of [-1,1]){box(s*.261,.14,.384,.49,1.73,.057,0x776e65);box(.08*s,.96,.427,.045,.19,.07,ivory)}
  break;
 case 'box':
  box(0,0,0,.91,.76,.81,0xa49179);box(0,.75,0,.94,.052,.834,0xb5a18b);
  box(0,.801,0,.156,.019,.84,wood);box(.21,.41,.414,.34,.194,.015,ivory);break;
 case 'trash':
  cyl(0,0,0,.39,.91,iron,12,1.085);cyl(0,.91,0,.46,.095,slab,12,.81);box(0,1,0,.19,.06,.064,dark);
  for(let k=0;k<10;k++)cyl(.395*Math.sin(k*.628),.08,.395*Math.cos(k*.628),.023,.74,low,6);break;
 case 'manhole':
  cyl(0,.013,0,.48,.018,dark,24);cyl(0,.032,0,.413,.018,low,24);ring(0,.051,0,.36,.016,iron);
  for(let k=-2;k<3;k++)line(0,.053,k*.093,.48,.028,iron);break;
 case 'lamp': if(j===14||j===27)loc(x,at(i,j)-.03,z,PI);else loc(x,at(i,j)-.03,z);lamp(0,0);break;
 case 'bike':bike(0,0,(i-50)*.075);break;
 case 'phone':phone(0,0);break;
 case 'board':
  for(let s of [-1,1])box(s*1.02,0,0,.094,2.38,.132,iron);
  box(0,.8,0,2.31,1.43,.189,dark);box(0,2.32,0,2.51,.14,.62,low);
  for(let k=-2;k<=2;k++)box(k*.42,1.06+rand()*.19,.105,.353,.82,.032,k%2?ivory:slab);break;
 case 'pole':
  cyl(0,0,0,.174,6.37,slab,10,.53);box(0,5.95,0,.137,.141,1.72,iron);
  for(let k of [-.65,0,.65])cyl(0,6.08,k,.071,.18,dark);
  box(0,3.77,.21,.49,.76,.38,low);break;
 case 'fencegate':
 case 'gate':{
  const big=type==='gate',w=big?3.54:1.13,h=big?2.67:1.54,m=big?23:7;
  if(big)loc(x,0,z,PI/2);
  for(let s of [-1,1]){
   box(w*s/2,0,0,.15,h+.42,.21,iron);box(w*s/2,h+.42,0,.235,.09,.32,rim)
  }
  for(let k=0;k<m;k++)box(-w/2+w*(k+.5)/m,.08,0,.049,h,.064,dark);
  for(let v of [.17,h*.31,h-.07])box(0,v,0,w,.083,.096,dark);
  if(big){box(0,h+.1,0,w+.42,.71,.28,low);box(0,h+.18,0,w+.24,.51,.35,dark);
    for(let s of [-1,1])cyl(s*1.6,h+.81,0,.151,.23,rim)}
  break}
 case 'awning':case 'billboard':case 'shop':case 'shop2':{
  const isShop=type==='shop'||type==='shop2',w=type==='shop'?5:type==='shop2'?2.55:2.15;
  set('Sign-'+id+'-Envelope');
  loc(x,0,z,j===28?PI:i===2?-PI/2:0);
  if(type!=='awning'){
   box(0,2.35,.44,w,.81,.25,iron);box(0,2.434,.579,w-.16,.64,.07,type==='shop'?0x9e8776:0x778780);
   box(0,3.175,.51,w+.18,.079,.56,rim);
   if(!isShop)for(let k=-1;k<=1;k++)box(k*.57,2.52,.629,.47,.436,.042,k===0?slab:ivory)
  }
  if(type!=='billboard'){
   const m=Math.ceil(w/.29);
   for(let k=0;k<m;k++){
    const xx=w*((k+.5)/m-.5),c=k%2?slab:type==='shop'?wood:glass;
    part(cube,c,xx,2.235,.895,new T.Quaternion().setFromAxisAngle(new V(1,0,0),.308),w/m+.003,.058,1.36);
    box(xx,1.883,1.541,w/m+.003,.161,.068,c)
   }
  }break}
 }
 loc()
}
geomark('player',source.player.tx,source.player.ty);geomark('enemy',source.enemy.tx,source.enemy.ty);
// Furnishing is removable. Neither side rooms nor secondary passages are added.
function furnish(i,j,name,rot=0){loc(X(i),.16,Z(j),rot);set('Fit-'+name)}
function sofa(x,z,len){
 solid(x,0,z,len,.38,.85,wood);box(x,.38,z-.361,len,.63,.167,wood);
 for(let s of [-1,1])box(x+s*(len/2-.087),.36,z,.174,.32,.85,wood);
 for(let k=-1;k<=1;k++)box(x+k*(len-.37)/3,.38,z+.05,(len-.43)/3,.17,.61,low);
 solid(x,0,z+1.28,1.27,.416,.64,wood);cyl(x+.2,.42,z+1.32,.137,.145,rim)
}
function bed(x,z){
 solid(x,0,z,1.62,.37,2.11,wood);box(x,.37,z,1.64,.231,2.12,rim);box(x,.61,z+.31,1.65,.094,1.49,low);
 box(x,.6,z-.748,1.19,.14,.44,ivory);box(x,.36,z-1.07,1.72,.59,.089,wood);
 solid(x+1.234,0,z-.72,.66,.58,.62,wood);cyl(x+1.234,.58,z-.72,.132,.31,slab)
}
function tv(x,z){
 solid(x,0,z,1.55,.59,.61,wood);box(x,.59,z,.81,.61,.535,dark);box(x-.06,.66,z+.27,.59,.48,.048,glass);
 for(let s of [-1,1])rod(x,1.2,z,x+s*.35,1.58,z,.014)
}
function cooking(x,z){
 solid(x,0,z,2.83,.85,.74,low);box(x,.85,z,2.91,.078,.78,ivory);
 for(let t of [-1,-.48])cyl(x+t,.93,z,.215,.05,dark);
 box(x+.723,.93,z,.858,.021,.53,iron);rod(x+.83,.931,z-.26,x+.83,1.29,z-.26,.028);
 solid(x+1.891,0,z,.74,1.63,.729,slab);box(x+1.891,1.08,z+.372,.748,.06,.02,iron)
}
function meal(x,z){table(x,z,1.57,.91);chair(x-.44,z+.83);chair(x+.45,z+.83);cyl(x,.825,z,.195,.11,ivory)}
furnish(6,5,'A');sofa(-2.18,-2.12,2.71);tv(1.79,-4.38);meal(1.69,2.56);cooking(-2.02,4.387);bed(7.55,-3.47);table(11.55,2.73,2.08,.88);chair(11.55,3.51);sofa(7.92,1.86,2.33);
furnish(31,5,'B');bed(-4.66,-3.38);cooking(4.25,-4.88);meal(4.41,-2.61);sofa(-3.09,1.31,2.86);tv(1.44,1.31);table(4.76,3.52,1.81,.75);chair(4.76,4.32);
furnish(6,19,'C');tv(2.73,-3.61);sofa(-2.27,-1.88,2.44);bed(8.59,-2.39);meal(10.55,1.39);cooking(7.29,3.88);
shelf(-2.79,1.77,2.64,true);solid(-2.72,0,3.82,2.66,.91,.68,glass);box(-2.72,.914,3.82,2.72,.056,.73,ivory);
furnish(31,19,'D');bed(-4.38,-2.32);meal(-4.36,1.53);cooking(3.17,-3.96);sofa(6.36,1.46,2.45);tv(2.21,1.44);
furnish(31,32,'E');sofa(-4.69,-3.61,3.12);tv(-2.18,-3.67);cooking(3.91,-3.87);bed(-3.4,2.43);meal(3.24,2.04);table(7.27,1.37,1.66,.78);
furnish(51.5,5.5,'Grocery');
for(let i=-1;i<=1;i++)shelf(i*3.91,-4.56,3.73,i===1);
for(let s of [-1,1])for(let j=0;j<2;j++){
 const x=s*3.39,z=-1.54+j*2.26;
 solid(x,0,z,3.46,1.07,.81,low);
 for(let a=0;a<9;a++)box(x-1.48+a*.371,1.07,z,.33,.14+rand()*.33,.71,[wood,rim,slab][a%3])
}
solid(-1.21,0,3.27,4.53,.92,.78,glass);box(-1.21,.92,3.27,4.61,.069,.84,rim);box(-2.36,.992,3.26,.61,.39,.49,dark);chair(-1.52,2.32);
solid(4,0,3.36,2.15,.89,1.07,ivory);box(4,.89,3.36,1.97,.039,.89,glass);
loc()
// Chamfered cast-stone pool coping, low rock island, relief ripples and pump box.
loc(X(54),-.015,Z(20.5));frame.scale(new V(.598,.94,.79));set('Pool');
const poly=[[-3.49,-2.58],[3.49,-2.58],[4.68,-1.39],[4.68,1.39],[3.49,2.58],[-3.49,2.58],[-4.68,1.39],[-4.68,-1.39]];
function pond(k,h,y,c){let sh=new T.Shape(poly.map(([x,z])=>new T.Vector2(x*k,z*k)));part(new T.ExtrudeGeometry(sh,{depth:h,bevelEnabled:false}),c,0,y,0,new T.Quaternion().setFromAxisAngle(new V(1,0,0),-PI/2))}
pond(1.051,.16,.04,low);pond(1,.22,.18,slab);
for(let j=0;j<8;j++){
 const [x,z]=poly[j],[u,v]=poly[(j+1)%8],ang=Math.atan2(u-x,v-z);
 let l=Math.hypot(u-x,v-z),k=Math.ceil(l/.94);
 for(let i=0;i<k;i++){
 const t=(i+.5)/k,X=x+(u-x)*t,Z=z+(v-z)*t;
 box(X,.38,Z,.32,.263,l/k+.01,low,ang);box(X,.64,Z,.49,.104,l/k-.014,rim,ang)
 }
}
for(let i=-26;i<=26;i++)record(solids,0,i*.106,Math.min(9.92,2*(6.41-Math.abs(i*.106))),.11);
set('Water');pond(.997,.023,.473,0x638989);
set('Pool-detail');
for(let i=0;i<17;i++){
 const x=rand()*7.36-3.68,z=rand()*3.82-1.91;
 ring(x,.499,z,.19+rand()*.6,.012,0xb7cccc,false,12,1.44,rand()*tau)
}
for(let i=0;i<23;i++){
 let x=(rand()-.5)*3.9,z=(rand()-.5)*1.68,h=(1.9-Math.abs(x)*.78)*(.52+rand());
 part(new T.DodecahedronGeometry(1,0),[roof,low,glass,slab][i%4],x,.53+h*.29,z,new T.Quaternion().setFromEuler(new T.Euler(.12,rand()*tau,rand()*.47-.24)),.32+rand()*.41,h*.57,.32+rand()*.43)
}
for(let s of [-1,1]){cyl(3.04*s,.48,0,.115,.29,iron);cyl(3.04*s,.77,0,.069,.11,rim);ring(3.04*s,.5,0,.58,.017,0x9cbaba)}
loc()
function add(name,i,j,a=0){loc(X(i),at(i,j),Z(j),a);set(name);extra.push({name,tx:i,ty:j})}
function span(x,y,z,u,v,w,width,thick,c){
 const dx=u-x,dy=v-y;
 part(cube,c,(x+u)/2,(y+v)/2,(z+w)/2,new T.Quaternion().setFromAxisAngle(new V(0,0,1),Math.atan2(dy,dx)),Math.hypot(dx,dy),thick,width)
}
// A period three-box patrol sedan, separate wheels, window pillars and beacon.
function sedan(patrol,paint){
 record(solids,0,0,4.57,1.84);
 box(0,.275,0,4.46,.391,1.722,paint);box(0,.664,0,4.39,.208,1.75,paint);
 box(.034,.874,0,4.21,.051,1.68,paint);
 box(-.151,.928,0,1.86,.479,1.44,black);box(-.164,1.405,0,1.966,.087,1.481,paint);
 span(-1.68,.916,0,-1.104,1.421,0,1.49,.055,glass);span(.785,1.426,0,1.465,.916,0,1.494,.058,glass);
 for(let s of [-1,1]){
  box(2.235*s,.366,0,.153,.178,1.836,black);
  box(s*2.21,.643,0,.038,.199,.806,iron);
  for(let k=-1;k<2;k++)box(2.236*s,.686+k*.05,0,.017,.02,.748,slab);
  for(let v of [-1,1]){
   box(2.21*s,.64,.605*v,.055,.209,.387,s===1?rim:0x8a605c);
   const u=1.43*s,z=.821*v;
   rod(u,.341,z-.14,u,.341,z+.14,.339,black,20);
   rod(u,.341,.967*v,u,.341,.98*v,.208,slab,16);
   rod(u,.341,.981*v,u,.341,.989*v,.092,iron,12);
  }
  const z=.746*s;
  span(-1.69,.912,z,-1.093,1.457,z,.045,.061,paint);span(.796,1.45,z,1.49,.904,z,.045,.066,paint);
  box(-.111,.916,z,.092,.508,.034,dark);
  box(-.09,.376,.872*s,.02,.51,.014,iron);
  for(let x of [-1.049,.057])box(x,.78,.895*s,.191,.047,.043,iron);
  box(0,.57,.887*s,4.38,patrol?.149:.044,.029,patrol?0x3a5266:iron);
  box(.831,.95,.881*s,.208,.121,.174,iron);
  box(s*2.318,.381,0,.018,.137,.465,ivory);
 }
 if(patrol){
  box(-.05,1.491,0,.286,.085,1.32,black);
  box(-.05,1.576,0,.245,.152,1.19,ivory);
  for(let s of [-1,1])box(-.05,1.581,.403*s,.253,.167,.425,s>0?0x954d4a:0x42628b);
  rod(-1.86,.89,-.62,-2.06,1.95,-.62,.011,black);
 }
}
add('Patrol',48.2,30,PI/2+.07);sedan(true,ivory);
add('Yard-Parking',55,30.2,PI/2);sedan(false,0x7c8584);
add('Yard-Parking',51.8,33.72,.028);sedan(false,0x918778);
add('Yard-Paint',52,30);
for(let k=-2;k<=2;k++)line(k*2.72,.013,.08,.07,4.87,ivory);
line(0,.015,2.51,10.93,.057,ivory);
for(let k=-2;k<=2;k++)box(k*2.72,.018,2.78,.131,.591,.134,iron);
add('Play-Slide',7.8,32.9,-.17);
box(0,.001,0,6.41,.032,3.24,0xa29c8b);
box(-1.34,2.038,0,1.281,.121,1.242,low);
for(let s of [-1,1]){
 for(let x of [-1.91,-.77]){rod(x,.03,.546*s,x,3.036,.546*s,.065,iron);cyl(x,3.036,.546*s,.088,.108,ivory)}
 rod(-1.91,3.09,.546*s,-.77,3.09,.546*s,.053,iron);
 for(let k=1;k<5;k++)rod(-1.91+k*.226,2.15,.546*s,-1.91+k*.226,3.09,.546*s,.026,iron);
 rod(-3.04,.03,.475*s,-1.924,2.142,.475*s,.065,iron);
 rod(-3.05,.8,.475*s,-1.91,3.036,.475*s,.043,iron);
 rod(-3.05,.07,.475*s,-3.05,.8,.475*s,.044,iron)
}
for(let k=1;k<9;k++)box(-3.05+1.12*k/9,.03+2.129*k/9,0,.221,.06,.966,slab);
const path=[[-.76,2.126],[-.31,2.08],[1.92,.426],[2.34,.283],[2.93,.26]];
for(let k=1;k<path.length;k++){
 const [x,y]=path[k-1],[u,v]=path[k];
 span(x,y,0,u,v,0,.97,.095,slab);
 for(let s of [-1,1])span(x,y+.094,s*.492,u,v+.094,s*.492,.075,.248,0x8b7465)
}
box(2.49,.034,0,.112,.211,.933,iron);record(solids,0,0,6.15,1.22);
add('Play-Swings',14.9,30.72);
for(let s of [-1,1])for(let t of [-1,1])rod(s*2.09,.02,t*1.06,s*2.09,2.83,0,.073,iron);
rod(-2.26,2.83,0,2.26,2.83,0,.079,iron);
for(let s of [-1,1]){
 for(let a of [-1,1])rod(s*.92+a*.375,2.83,0,s*.92+a*.375,.57,s*.18,.019,iron);
 box(s*.92,.506,s*.18,.836,.084,.421,wood)
}
add('Play-Bars',15.83,35.94);
for(let j=-2;j<=2;j++){part(new T.TorusGeometry(1.04,.053,6,24,PI),iron,j*1.02,1.12,0,PI/2);for(let s of [-1,1])rod(j*1.02,.023,s*1.04,j*1.02,1.12,s*1.04,.05,iron)}
for(let j=0;j<=6;j++)rod(-2.04,1.12+1.04*Math.sin(j*PI/6),1.04*Math.cos(j*PI/6),2.04,1.12+1.04*Math.sin(j*PI/6),1.04*Math.cos(j*PI/6),.038,iron);
add('Yard-Shed',50,18);
for(let s of [-1,1])for(let t of [-1,1])box(s*3.67,.004,t*.871,.115,t===1?2.21:2.5,.109,iron);
for(let j=-14;j<=14;j++)part(cube,j%2?low:slab,j*.28,2.44,0,new T.Quaternion().setFromAxisAngle(new V(1,0,0),.164),.283,.071,2.322);
for(let s of [-1,1])box(0,s===1?2.17:2.44,s*.871,7.81,.105,.114,iron);
for(let i of [-1.25,1.25])bike(i,0,PI/2);
add('Yard-Tennis',47.34,22.07);
solid(0,.71,0,2.74,.102,1.525,glass);for(let s of [-1,1])box(s*.81,.023,0,.24,.69,1.31,slab);
box(0,.819,0,.037,.166,1.66,rim);line(0,.815,0,2.68,.041,rim);
for(let [i,j,a] of [[4,28.86,0],[12.1,36.42,0],[18.1,32.44,PI/2],[49,15.91,0],[54,23.15,0],[57.68,19.65,PI/2],[8,37,0],[45.22,31.61,PI/2]]){
 add('Yard-Seats',i,j,a);
 for(let s of [-1,1])box(s*.8,0,0,.22,.42,.51,slab);
 for(let k=-1;k<=1;k++)box(0,.42,k*.19,2.43,.13,.16,rim);
 record(solids,0,0,2.43,.572)
}
for(let [i,j] of [[1.98,29.61],[10.61,29.02],[17.8,28.92],[6,36.91],[18,36.87],[46.26,15.61],[53.27,15.66],[57.57,16.77],[46.34,20.21],[57,36.41],[47.05,36.52],[44.86,8],[40.64,20.71],[18.53,17.52],[23.04,3.71],[22.84,33.55]]){
 add('Yard-TreePits',i,j);trees.push({x:X(i),z:Z(j),canopy_px:0});
 cyl(0,.008,0,.713,.211,low,24);cyl(0,.215,0,.643,.025,wood,24);ring(0,.234,0,.672,.073,rim,false,24)
}
for(let [i,j] of [[4.33,34.87],[54.4,36.02]]){
 
 add('Yard-Laundry',i,j);
 for(let s of [-1,1]){
  cyl(s*1.89,0,0,.061,2.16,iron);
  rod(s*1.89,2.15,-.47,s*1.89,2.15,.47,.045)
 }
 for(let s of [-1,1])rod(-1.89,2.15,s*.36,1.89,2.15,s*.36,.018);
 for(let k=-1;k<2;k++)box(k*.83,1.19,k===0?.36:-.36,.69,.979,.071,[low,ivory,wood][k+1])
}
loc()
// Keep the same wall-ad hash as the original sprite renderer.
for(let j=0;j<39;j++)for(let i=0;i<60;i++){
 const k=Number(source.wallArt[j][i]);if(!k)continue;
 const b=block(i,j);if(!b)continue;
 let back=j===b.t,side=(i===b.l||i===b.r);
 if(side&&[b.t,b.b].includes(j))continue;
 loc(X(i),.06,Z(j),side?(i===b.l?-PI/2:PI/2):back?PI:0);
 set('Notice-Envelope');
 for(let a=0;a<k;a++){
  const x=-.32+.291*a,y=1.13+.48*rand();
  box(x,y,.254,.267,.389,.018,a===0?0xc6b69e:ivory);
  for(let m=0;m<3;m++)box(x,y+.09+.081*m,.266,.179,.017,.007,wood)
 }
}
// Low relief, drain channels and sockets; these are kept clear of the road.
loc();set('Ground')
for(const j of [11,14,24,27]){
 const s=j===11||j===24?1:-1;
 for(let i=1;i<59;i++){
  if(here(i,j)!==',')continue;
  const x=X(i),z=Z(j)+s*.701;
  line(x,.001,z,1.232,.117,0x536065);
  if(i%7===2){
   line(x,.011,z+s*.075,.774,.239,dark);
   for(let k=-3;k<4;k++)line(x+k*.105,.021,z+s*.075,.029,.226,low)
  }
 }
}
for(const b of blocks.slice(0,5)){
 let j=b.b;
 for(let i=b.l+1;i<b.r;i++){
  if(here(i,j)!=='#'||here(i-1,j)==='S'||here(i+1,j)==='S'||(i+j)%4!==0)continue;
  set('Meters-Envelope');loc(X(i),0,Z(j));
  box(0,1.5,.332,.641,.53,.18,low);
  for(let k=-1;k<=1;k++){box(.182*k,1.65,.429,.131,.221,.03,iron);rod(k*.137,2,.36,k*.137,2.99,.36,.018)}
 }
}
loc();
for(let [i,j,rot] of [[18.82,6.52,PI/2],[40.64,4.92,PI/2],[18.83,20.46,PI/2],[40.69,31.04,PI/2],[5.19,28.38,.04]]){
 add('Yard-Cycles',i,j,rot);
 bike(0,0,0);
}
for(let [i,j] of [[3.15,31.31],[16.06,37.21],[46,16.98],[51.3,22.94],[57.52,30.31],[22.62,18.62],[22.86,29.22],[40.51,8.72]]){
 add('Yard-Pots',i,j);
 for(let k=-1;k<=1;k++){
  const h=.28+rand()*.23;
  cyl(k*.57,0,.18*Math.cos(k*3),.199,h,wood,10,1.27);cyl(k*.57,h,.18*Math.cos(k*3),.276,.065,slab,10);
  cyl(k*.57,h+.066,.18*Math.cos(k*3),.221,.017,dark,10)
 }
}
loc();
// Domestic props remain part of the removable fit-out.
function dresser(i,j,w,angle=0){
 loc(X(i),.16,Z(j),angle);
 solid(0,0,0,w,.858,.602,wood);box(0,.858,0,w+.08,.057,.69,slab);
 for(let k=-1;k<=1;k++)for(let z=0;z<2;z++){
  box(k*w/3,.119+z*.351,.317,w*.32,.326,.055,0x988e80);
  box(k*w/3,.25+z*.351,.354,.163,.031,.034,iron)
 }
 cyl(w*.27,.92,0,.13,.351,ivory,10,.69);box(-w*.24,.917,0,.471,.13,.352,low);
}
set('Fit-A');dresser(4.98,1.17,2.38);dresser(15.75,4.23,2.34,PI/2);
set('Fit-B');dresser(31.5,1.19,2.43);dresser(27.31,8.97,2.62,PI);
set('Fit-C');dresser(11.41,16.23,1.42);dresser(8.56,21.95,1.86,PI);
set('Fit-D');dresser(25.68,16.12,1.55);dresser(26.27,20.17,1.69,-PI/2);
set('Fit-E');dresser(25.23,30.35,2.02,-PI/2);dresser(32.34,35.01,1.67,PI);
loc()

// Merge by material and semantic group for low draw count and interoperable GLB.
for(let {layer,c,all} of buckets.values()){
 const list=all.map(([g,m])=>{let a=g.index?g.toNonIndexed():g.clone();a.deleteAttribute('uv');return a.applyMatrix4(m)});
 const geometry=mergeGeometries(list);
 if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.92}));
 const mesh=new T.Mesh(geometry,mats.get(c)); mesh.name=layer+'-'+c.toString(16);mesh.castShadow=mesh.receiveShadow=true;layers[layer].add(mesh)
}
buckets.clear();
function cut(flag){for(let [key,g] of Object.entries(layers))if(key.endsWith('Envelope'))g.visible=!flag}
function toggle(kind,value){
 for(const [key,g] of Object.entries(layers)){
  if(kind==='pool'&&(key.startsWith('Pool')||key==='Water')||kind==='patrol'&&key==='Patrol'||kind==='play'&&key.startsWith('Play-')||kind==='yard'&&key.startsWith('Yard-')||kind==='fit'&&key.startsWith('Fit-'))g.visible=value;
 }
}
const entries=objects.filter(o=>o.type==='door'||o.type==='doorL');
return {cut,toggle,layers,marks,solids,floors,trees,extra,source,drawn,placed,blocks,entries};
}
