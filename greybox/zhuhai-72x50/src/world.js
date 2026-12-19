import source from "./map.json" with {type:"json"};
// +Y up, +X east, +Z south. Coordinates and clearances in metres (U = 1.25 m/tile, 72×50 = 90m × 62.5m).
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

import {sites,districtPoint} from './district.js';
import {buildLanes} from './lanes.js';
export function buildWorld(scene,lanes=false){
const fixtures=[], lamps=[], paths=[];
let site=new T.Matrix4();
function position(x,y,z){return new T.Vector3(x,y,z).applyMatrix4(site).toArray()}
function zone(b,i,j){
 site.identity();
 if(b){
  const [x,z,a]=sites[b.id];
  site.makeRotationY(a).setPosition(x,0,z).multiply(new T.Matrix4().makeTranslation(-X((b.l+b.r)/2),0,-Z((b.t+b.b)/2)));
 }else if(i!=null){
  const [x,z]=districtPoint(i,j);
  site.makeTranslation(x-X(i),0,z-Z(j))
 }
 loc();
}
function fixture(id,kind,open=false,locked=false){
 const p=new T.Vector3(),q=new T.Quaternion();
 frame.decompose(p,q,new T.Vector3());
 fixtures.push({id,kind,open,locked,x:p.x,y:p.y,z:p.z,angle:2*Math.atan2(q.y,q.w)});
}
const V=T.Vector3, PI=Math.PI, tau=2*PI;
// V6.2 Mode A Neutral Cool-Grey Albedo Palette (zero warm-orange baked drift; engine drives night lighting!)
const wall=0xd2d0c8, rim=0xece9df, slab=0xb3b4ae, low=0x969d9d, dark=0x435054, iron=0x536167, glass=0x68777b, tile=0xabb4b2, roof=0x808b8e, wood=0x8d8880, ivory=0xdedacf, black=0x303b42;
const postGreen=0x3e6c56, brick=0x986b5e, redDark=0x7f3a34;
const trees=[], layers={}, buckets=new Map(), mats=new Map(), marks=[], solids=[], floors=[];
let layer, frame=new T.Matrix4(), seed=941;
function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
function loc(x=0,y=0,z=0,a=0){frame=new T.Matrix4().makeRotationY(a).setPosition(x,y,z).premultiply(site)}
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
function line(x,y,z,w,d,c){box(x,y,z,w,.009,d,c)}
function span(x,y,z,u,v,w,width,thick,c){
 const dx=u-x,dy=v-y;
 part(cube,c,(x+u)/2,(y+v)/2,(z+w)/2,new T.Quaternion().setFromAxisAngle(new V(0,0,1),Math.atan2(dy,dx)),Math.hypot(dx,dy),thick,width)
}
function pipes(x,y,z,h){rod(x,y,z,x,y+h,z,.072,low);for(let j=.38;j<h;j+=1.53)cyl(x,y+j,z,.091,.07,iron)}
function windowBay(x,y,z,w,h,bars=false){
 box(x,y,z,w,h,.08,glass);
 for(let i=0;i<4;i++)box(x-w/2+i*w/3,y,z+.06,.055,h,.06,rim);
 for(let t of [0,h*.73,h])box(x,y+t-.03,z+.07,w+.05,.06,.07,rim);
 box(x,y-.11,z+.06,w+.26,.11,.38,slab);
 box(x,y+h+.05,z+.12,w+.3,.09,.52,rim);
 if(bars){
  for(let t=0;t<=w;t+=.17)box(x-w/2+t,y-.04,z+.24,.023,h+.08,.025,dark);
  for(let t of [0,.47,h])box(x,y+t,z+.23,w+.08,.036,.045,iron)
 }
}
function balcony(x,y,z,w,f){
 box(x,y-.11,z+.62,w,.16,1.46,slab);
 box(x,y+.04,z+1.29,w,.45,.15,wall);
 box(x,y+.45,z+1.29,w,.08,.22,rim);
 for(let s of [-1,1])box(x+s*(w/2-.07),y,z+.65,.14,1.04,1.39,wall);
 for(let j=0;j<19;j++)box(x-w*.47+j*w*.94/18,y+.52,z+1.29,.035,.49,.045,iron);
 box(x,y+1,z+1.29,w,.068,.09,dark);
 rod(x-w*.47,y+2.42,z+1.05,x+w*.47,y+2.42,z+1.05,.022);
 if(f%3!==0)for(let i=0;i<2;i++){
  let xx=x-.88+i*.81;let h=.72+rand()*.46;
  box(xx,y+2.44-h,z+1.05,.58,h,.045,[low,rim,roof][(f+i)%3]);
  if(i===1)box(xx,y+2.13,z+1.05,.9,.29,.06,rim)
 }
 cyl(x+Math.min(1.13,w*.35),y+.05,z+.81,.18,.34,wood,10,1.22)
}
function chair(x,z,rot=0){
 const saved=frame;frame=frame.clone().multiply(new T.Matrix4().makeRotationY(rot).setPosition(x,0,z));
 for(let i of [-1,1])for(let j of [-1,1])box(i*.19,0,j*.18,.045,j===1?.86:.44,.045,wood);
 box(0,.42,0,.46,.055,.46,wood);box(0,.7,.18,.45,.14,.045,wood);
 frame=saved;
}
function table(x,z,w,d){box(x,.75,z,w,.075,d,wood);for(let a of [-1,1])for(let b of [-1,1])box(x+a*(w/2-.08),0,z+b*(d/2-.08),.07,.75,.07,wood)}
function shelf(x,z,n,drink=false){
 box(x,0,z,n,.14,.52,wood);
 for(let s of [-1,1])box(x+s*(n/2-.045),0,z,.09,2.10,.50,wood);
 for(let j=0;j<5;j++){
  box(x,.34+j*.41,z,n,.05,.51,slab);
  for(let k=-n/2+.22;k<n/2-.12;k+=.28){
   const c=[glass,ivory,slab,wood][Math.floor(rand()*4)];
   if(rand()<.19)continue;
   if(drink||j===1){cyl(x+k,.39+j*.41,z,.085,.20,c,8,.85);cyl(x+k,.59+j*.41,z,.042,.095,c,7)}
   else box(x+k,.39+j*.41,z,.23,.13+rand()*.19,.32,c)
  }
 }
}
function bike(x,z,a,recSolid=false){
 const saved=frame;frame=frame.clone().multiply(new T.Matrix4().makeRotationY(a).setPosition(x,0,z));
 for(let s of [-1,1]){
  let u=.56*s;
  ring(u,.34,0,.31,.028,black,true,20);
  ring(u,.34,0,.275,.014,slab,true,20);
  for(let k=0;k<6;k++){const dx=.275*Math.cos(k*PI/6),dy=.275*Math.sin(k*PI/6);rod(u-dx,.34-dy,0,u+dx,.34+dy,0,.007,low,4)}
 }
 for(let [u,v,p,q] of [[-.56,.34,-.16,.85],[-.56,.34,0,.29],[0,.29,-.19,.93],[0,.29,.42,.79],[-.16,.83,.40,.85],[.56,.34,.37,1.00]])rod(u,v,0,p,q,0,.023,dark);
 box(-.18,.92,0,.27,.06,.14,dark);box(-.58,.70,0,.42,.038,.20,iron);
 rod(.38,1.02,-.24,.38,1.02,.24,.02,iron);ring(0,.29,.06,.10,.019,slab,true,12);
 box(.62,.76,0,.30,.22,.31,low);box(.62,.98,0,.31,.018,.33,dark);
 if(recSolid)record(solids,0,0,1.65,.38);
 frame=saved;
}
function tricycle(x,z,a=0){
 const saved=frame;frame=frame.clone().multiply(new T.Matrix4().makeRotationY(a).setPosition(x,0,z));
 // Classic 1980s Zhuhai flatbed cargo tricycle (三轮板车)
 ring(-.78,.32,0,.30,.03,black,true,18);
 for(let s of [-1,1])ring(.45,.34,s*.52,.32,.032,black,true,18);
 box(.36,.52,0,1.25,.09,1.02,wood);
 for(let s of [-1,1])box(.36,.61,s*.48,1.25,.28,.06,wood);
 box(.96,.61,0,.06,.28,1.02,wood);
 rod(-.78,.32,0,-.42,.95,0,.03,dark);rod(-.42,.95,0,-.22,.56,0,.03,dark);
 rod(-.42,.98,-.28,-.42,.98,.28,.022,iron);
 box(-.22,.82,0,.26,.06,.16,dark);
 // Stacked cardboard boxes on flatbed
 box(.22,.62,-.14,.46,.34,.42,0xa49179);box(.58,.62,.16,.42,.28,.38,0xb5a18b);
 frame=saved;
}
function lamp(x,z){
 cyl(x,.03,z,.19,.58,iron,10,.61);cyl(x,.60,z,.085,3.85,dark,10,.63);
 rod(x,4.42,z,x,4.82,z+.44,.05);rod(x,4.82,z+.44,x,4.82,z+1.08,.05);
 cyl(x,4.63,z+1.10,.34,.22,iron,12,.32);cyl(x,4.55,z+1.10,.25,.08,rim,12);
}
// Authentic 1980s China Posts & Telecom Green & Cream Street Public Phone Booth (中国邮电绿公用电话亭)
function chinaPhoneBooth(x,z){
 box(x,.01,z,1.16,.11,1.04,slab); // concrete plinth
 box(x,.12,z-.46,1.08,1.98,.08,0xc4c0b4); // back interior panel
 // Dark postal-green corner posts & framing
 for(let sx of [-1,1])for(let sz of [-1,1])box(x+sx*.49,.12,z+sz*.44,.09,2.04,.09,postGreen);
 // Lower faded cream kickplates + upper glass side mullions
 for(let sx of [-1,1]){
  box(x+sx*.50,.14,z,.06,.86,.80,ivory);
  box(x+sx*.50,1.00,z,.04,.98,.78,glass);
  box(x+sx*.50,1.00,z,.07,.06,.84,postGreen);
 }
 // Flat overhanging China Post green canopy roof + warm cream rectangular lightbox ("公用电话")
 box(x,2.14,z,1.34,.14,1.22,postGreen);
 box(x,1.94,z+.47,.94,.20,.06,ivory);
 box(x,1.92,z+.45,1.06,.24,.05,postGreen);
 // Interior metal ledge + 1980s dark-green wall coin payphone + handset
 box(x,.96,z-.24,.78,.05,.32,slab);
 box(x,1.16,z-.34,.42,.52,.20,postGreen);
 box(x-.14,1.26,z-.21,.08,.30,.08,black);
 box(x+.08,1.42,z-.22,.16,.12,.03,ivory);
}
// Side-Elevation Left-Opening East Main Gate (侧视左开东大门：南北马赛克砖柱+球灯+横梁+双扇左开铁门)
function eastMainGate(x,z){
 const saved=frame;
 loc(x,0,z,0);
 // North pillar (z=-2.25m) & South pillar (z=+2.25m) flanking the 3-tile E-W roadway
 for(let s of [-1,1]){
  const pz=s*2.22;
  box(0,0,pz,.72,2.75,.72,wall);
  box(0,2.75,pz,.84,.12,.84,rim);
  // Milk-glass globe lamp atop each mosaic pillar
  cyl(0,2.87,pz,.14,.14,iron,10,.7);
  cyl(0,3.01,pz,.24,.34,rim,12,.92);
 }
 // Overhead steel arch beam carrying "康宁小区" plaque
 box(0,2.78,0,.22,.52,4.44,iron);
 box(-.13,2.84,0,.06,.38,3.60,dark);
 // Double rusted iron gate leaves hinged at z=±1.85m, swung 34° LEFT (westward into compound!)
 const leafW=1.78, leafH=2.12;
 for(let s of [-1,1]){
  const pivotZ=s*1.85;
  const openAng=lanes?0:(s<0 ? -0.58 : 0.58); // swings -X (westward / left on screen)
  const leafFrame=new T.Matrix4().makeTranslation(x,0,z+pivotZ).multiply(new T.Matrix4().makeRotationY(openAng));
  const prev=frame; frame=leafFrame;
  if(lanes){frame.premultiply(site);set('GateLeaf'+s)}
  const cz=-s*(leafW/2);
  for(let v of [.16, leafH*.48, leafH-.08])box(0,v,cz,.07,.08,leafW,dark);
  for(let k=0;k<9;k++){
   const bz=-s*(0.10 + k*(leafW-0.20)/8);
   box(0,.08,bz,.05,leafH+.12,.05,dark);
  }
  box(0,0,-s*leafW,.08,leafH+.18,.08,iron);
  frame=prev;
 }
 frame=saved;
}

// =====================================================================
// Parse exact 72×50 latest map from js/world.js (src/map.json)
// =====================================================================
const {MAPW,MAPH,MAP,buildings,rooms,objects,tiles,TILE,blocked}=source;
const U=1.25, X=i=>(i-(MAPW-1)/2)*U, Z=j=>(j-(MAPH-1)/2)*U;
const here=(i,j)=>MAP[j]?.[i]??' ';
const groundY=(t)=>{
 if(t===TILE.VOID)return 0;
 if(t===TILE.ROAD)return 0;
 if(t===TILE.GRASS||t===TILE.BUSH)return .03;
 if(t===TILE.SIDEWALK||t===TILE.COURTYARD)return .06;
 if(t===TILE.FLOOR||t===TILE.TERRAZZO||t===TILE.KTILE)return .16;
 if(t===TILE.DOOR||t===TILE.DOOR_LOCKED)return .16;
 return .06;
};
const at=(i,j)=>groundY(tiles[Math.round(j)*MAPW+Math.round(i)]);

const blocks=buildings.map(b=>({
 id:b.id, label:b.label, l:b.x0, r:b.x1, t:b.y0, b:b.y1, n:b.stories, hasRoofTank:b.hasRoofTank
}));
const block=(x,y)=>blocks.find(b=>x>=b.l&&x<=b.r&&y>=b.t&&y<=b.b);
const drawn=[], placed=[], extra=[];
const grass=0x849087, road=0x646e74;
function geomark(id,i,j){marks.push({id,tx:i,ty:j,world:position(X(i),at(i,j),Z(j))})}

// 1) Ground & Interior Floor Surfaces (72×50)
function surface(i,j){
 const c=here(i,j), t=tiles[j*MAPW+i], b=block(i,j), y=at(i,j), x=X(i), z=Z(j);
 if(lanes){if(!b)return;zone(b)}
 const [wx,,wz]=position(x,y,z);
 drawn.push([i,j,c,wx,wz,y,t,Number(blocked[j][i])]);
 if(t===TILE.VOID)return;
 set('Ground');
 const color=t===TILE.ROAD?road
  :t===TILE.SIDEWALK?0xb6b8b2
  :t===TILE.COURTYARD?0x9fa49e
  :(t===TILE.BUSH||t===TILE.GRASS)?grass
  :t===TILE.FLOOR?0xb8ae9c
  :t===TILE.TERRAZZO?0xbab8ae
  :t===TILE.KTILE?0xaab6b6
  :slab;
 box(x,-.23,z,U,y+.23,U,color);
 // Subtle tile mortar lines on sidewalks, courtyard, and interior terrazzo/wood/ktile
 if(t===TILE.SIDEWALK||t===TILE.COURTYARD||t===TILE.FLOOR||t===TILE.TERRAZZO||t===TILE.KTILE){
  const q=t===TILE.KTILE?0x95a4a4:t===TILE.FLOOR?0xa39887:low;
  line(x-.611,y,z,.016,U,q); line(x,y,z-.61,U,.016,q);
 }
 // Crisp sidewalk curb stones facing asphalt roads
 if(t===TILE.SIDEWALK)for(let s of [-1,1])if(here(i,j+s)==='.')box(x,y,z+s*.56,1.22,.046,.13,ivory);
 // Faded dashed center lines on North Road (y=16) and South Road (y=32)
 if(c==='.'&&(j===16||j===32)&&i%3===0&&i<70)line(x,.004,z,1.72,.07,0xaeb3ac);
 // Low shrub beds (TILE.BUSH)
 if(t===TILE.BUSH){
  set('Shrub-beds');
  box(x,.03,z,1.08,.22,1.08,low);box(x,.25,z,.96,.08,0.96,wood);
  for(let h=-1;h<2;h++)for(let v=-1;v<2;v++)box(x+h*.29,.33,z+v*.29,.30,.20+.26*rand(),.30,0x63766e);
 }
 // Low red-brick courtyard / park walls (TILE.LOW_WALL = 'r')
 if(t===TILE.LOW_WALL){
  set('Boundary');
  const horiz=(here(i-1,j)==='r'||here(i+1,j)==='r');
  loc(x,.03,z,horiz?0:PI/2);
  box(0,0,0,U,.72,.28,brick);
  box(0,.72,0,U+.04,.09,.36,slab);
  loc();
 }
}
for(let j=0;j<MAPH;j++)for(let i=0;i<MAPW;i++)surface(i,j);
if(lanes)zone();else {set('Ground');box(0,-.54,0,MAPW*U,.31,MAPH*U,iron);}

// 2) Building 1F Cutaway Walls + Full 1F Envelope + Compound Perimeter Wall
function wallAt(i,j,b){
 const c=here(i,j), id=b.id;
 if(!'#wuSDL'.includes(c))return;
 const side=(i===b.l||i===b.r), top=(j===b.t), front=(j===b.b);
 const ext=side||front||top, corner=side&&(front||top);
 const isHorizInner=!ext && ('#wuSDL'.includes(here(i-1,j))||'#wuSDL'.includes(here(i+1,j)));
 const a=top?PI:front?0:side?(i===b.l?-PI/2:PI/2):(isHorizInner?0:PI/2);
 loc(X(i),.06,Z(j),a);
 const h=ext?((top||(i===b.l&&!front))?1.72:.76):1.05;
 const thick=corner?U:ext?.48:.26;
 const wide=U;
 const open=(c==='D'||c==='L');
 set(id+'-Walls');
 if(lanes){
  if(open)fixture((c==='L'?'doorL_':'door_')+i+'_'+j,'door',!ext,c==='L');
  else record(solids,0,0,wide,thick)
 }
 if(open){
  for(let s of [-1,1])box(.568*s,0,0,.114,1.10,thick,wood);
  box(0,.07,0,1.04,.041,thick+.03,c==='L'?redDark:iron);
  if(!lanes&&ext){
   box(0,.099,0,1.02,.72,.088,c==='L'?0x89483e:0x627375);
   box(0,.73,.057,.67,.063,.05,rim);
  }else if(!lanes)box(-.476,.1,-.47,.053,.87,.91,wood);
 }else{
  box(0,0,0,wide,h,thick,ext?wall:slab);box(0,h,0,wide,.05,thick+.027,rim);
  box(0,0,0,wide,.18,thick+.03,low);
  if(c==='w'||c==='u')box(0,h+.05,0,1.11,.043,thick+.045,c==='w'?0xbba778:glass);
  if(c==='S')for(let v=.12;v<h;v+=.101)box(0,v,.269,U,.088,.078,roof);
 }
 set(id+'-Envelope');
 if(open){
  for(let s of [-1,1])box(.568*s,1.10,0,.114,1.22,thick,wood);
  box(0,2.32,0,wide,.62,thick,wall);
  if(ext){
   if(!lanes){box(0,.819,0,1.02,1.50,.09,c==='L'?0x89483e:0x627375);
   box(0,1.34,.065,.79,.73,.04,dark);
   for(let k=-2;k<=2;k++)box(.166*k,1.34,.091,.02,.74,.031,slab);}
   if(front){
    box(0,2.47,.56,2.40,.15,1.52,rim);
    for(let k of [-1,1])rod(k*.88,2.13,.24,k*.88,2.47,1.20,.032);
   }
  }else if(!lanes)box(-.476,.97,-.47,.053,1.33,.91,wood);
 }else{
  box(0,h+.05,0,wide,2.89-h,thick,wall);
  if(c==='w'||c==='u'){
   windowBay(0,.91,.277,1.14,1.40,true);
   if(c==='w')box(0,.919,.321,1.08,1.33,.012,0xbba778);
  }
  if(c==='S')for(let v=h;v<2.42;v+=.101)box(0,v,.27,U,.088,.078,roof);
 }
 loc();
}
for(let j=0;j<MAPH;j++)for(let i=0;i<MAPW;i++){
 const b=block(i,j);
 if(b){if(lanes)zone(b);wallAt(i,j,b);continue}
 if(lanes)continue;
 if(here(i,j)!=='#')continue;
 // Skip east-gate adjacent masonry ticks on x=68 y=31/33 because eastMainGate builds the hero pillars there
 if(i===68&&(j===31||j===33))continue;
 set('Boundary');
 loc(X(i),.06,Z(j),(i===0||i===MAPW-1)?PI/2:0);
 let h=(j===0||i===0)?1.48:.72;
 box(0,0,0,U,h,.31,slab);
 if((i+j)%3===0){box(0,0,0,.34,h+.50,.40,wall);box(0,h+.49,0,.45,.085,.48,rim)}
 for(let k=-2;k<=2;k++)box(k*.248,h,0,.071,.36,.127,rim,k%2?.64:-.64);
 box(0,h+.36,0,U,.087,.36,ivory);
 loc();
}

// 3) Multi-Story 1980s Guangdong Residential Exteriors (Envelope: 4F A/B/E, 5F C/D, 2F Shops S, 1F Gatehouse G)
for(let b of blocks){
 if(lanes){zone(b);b.site=sites[b.id];record(floors,X((b.l+b.r)/2),Z((b.t+b.b)/2),(b.r-b.l+1)*U,(b.b-b.t+1)*U,.16)}
 const {id,l,r,t,b:bottom,n,hasRoofTank}=b;
 const w=(r-l)*U+.5, d=(bottom-t)*U+.5;
 const mx=X((l+r)/2), mz=Z((t+bottom)/2);
 loc(mx,0,mz); set(id+'-Envelope');
 if(n>1){
  // Locate stairwell axis from building's main south/north unit doorway
  const southRow=MAP[bottom].slice(l,r+1);
  const doorIdx=southRow.indexOf(id==='B'?'L':'D');
  const doorX=doorIdx>=0 ? (X(l+doorIdx)-mx) : 0;
  const stair=Math.max(-w/2+3.6,Math.min(w/2-3.6,doorX));
  const isRes=(id!=='S');
  for(let f=1;f<n;f++){
   const y=f*3;
   box(0,y,0,w,3,d,wall); box(0,y-.09,0,w+.21,.139,d+.19,slab);
   if(isRes){
    // Classic Guangdong concrete-lattice stairwell + asymmetric balconies/windows/AC
    for(let s of [-1,1]){
     const px=stair+s*1.21;
     box(px,y,d/2+.11,.21,3,.33,rim);
     let lo=s<0?-w/2+.18:stair+1.48, hi=s<0?stair-1.48:w/2-.18;
     const count=Math.max(1,Math.round((hi-lo)/3.75));
     for(let k=0;k<count;k++){
      const bx=lo+(hi-lo)*(k+.5)/count, bay=(hi-lo)/count;
      windowBay(bx,y+.88,d/2+.024,Math.min(bay-.52,2.15),1.46,f===1&&k%2===1);
      if((s<0?k===0:k===count-1)&&bay>2.85){
       box(bx-.68,y+.055,d/2+.083,.82,2.26,.067,glass);
       balcony(bx,y,d/2,Math.min(3.45,bay-.18),f+k+(s>0?1:0));
       if(f===n-1)box(bx,y+3,d/2+.61,Math.min(3.60,bay),.17,1.58,ivory);
      }else if((k+f)%3===1){
       box(bx,y+.18,d/2+.34,1.00,.48,.52,slab);
       for(let v=0;v<5;v++)box(bx,y+.27+v*.075,d/2+.61,.82,.027,.033,iron);
      }
      box(bx,y+.94,-d/2-.036,1.56,1.30,.078,glass); box(bx,y+2.31,-d/2-.15,1.80,.09,.40,rim);
     }
     for(let j=-1;j<=1;j++){
      const gz=j*d*.31;
      box(s*(w/2+.021),y+.98,gz,.09,1.34,1.58,glass);
      for(let k of [-.78,0,.78])box(s*(w/2+.09),y+.99,gz+k,.078,1.34,.058,ivory);
      for(let k of [.97,1.94,2.31])box(s*(w/2+.09),y+k,gz,.10,.06,1.64,ivory);
      box(s*(w/2+.16),y+2.36,gz,.48,.088,1.82,slab);
     }
    }
    // Iconic Guangdong hollow concrete-lattice stairwell screen (花格窗楼梯间)
    box(stair,y,d/2+.055,2.30,3,.115,iron);
    for(let j=0;j<7;j++)for(let k=-2;k<=2;k++){
     let xx=stair+k*.43, yy=y+.21+j*.397;
     box(xx,yy,d/2+.16,.435,.079,.121,ivory);
     box(xx+(j%2?.106:-.106),yy,d/2+.16,.075,.405,.121,ivory);
    }
   }else{
    // 2-story Commercial Shops (S): continuous 2F balconies + iron burglar-cage windows above storefronts
    const bays=7;
    for(let k=0;k<bays;k++){
     const bx=-w/2+(k+.5)*(w/bays);
     windowBay(bx,y+.88,d/2+.024,2.10,1.44,true);
     if(k%2===1)balcony(bx,y,d/2,3.10,k+1);
     else{box(bx,y+.18,d/2+.32,.98,.46,.50,slab)}
     box(bx,y+.94,-d/2-.036,1.60,1.30,.078,glass);
    }
   }
  }
  for(let s of [-1,1])pipes(s*(w/2-.14),.12,d/2+.38,3*n-.16);
  if(isRes)for(let s of [-1,1])pipes(stair+s*1.36,.15,d/2+.34,n*3-.17);
 }
 // Rooftop parapet slab + rooftop stairhouse + concrete water tank + TV fishbone antenna
 const y=n*3;
 box(0,y-.04,0,w+.50,.22,d+.48,rim); box(0,y+.18,0,w+.02,.10,d+.04,roof);
 for(let s of [-1,1]){
  box(0,y+.21,s*d/2,w,.55,.18,slab); box(0,y+.76,s*d/2,w+.20,.083,.235,rim);
  box(s*w/2,y+.21,0,.18,.55,d,slab); box(s*w/2,y+.76,0,.23,.083,d+.19,rim);
 }
 for(let j=0;j<10;j++)box(w*((j+.5)/10-.5),y+.28,0,w/10-.034,.11,d-.36,slab);
 if(hasRoofTank){
  const off=(id==='A'||id==='C')?-3.6:(id==='E'?2.4:-.8);
  box(off,y+.38,-.3,3.30,2.42,4.36,wall); box(off,y+2.80,-.3,3.78,.20,4.80,rim);
  box(off+.58,y+.38,1.92,1.04,2.12,.12,iron);
  for(let j=0;j<5;j++)box(off-.78,y+1.48+.17*j,1.94,.88,.075,.12,glass);
  for(let s of [-1,1])box(off+s*.96,y+3.00,-.3,.24,.42,2.38,low);
  box(off,y+3.42,-.3,3.02,1.48,2.56,slab); box(off,y+4.90,-.3,3.26,.14,2.78,ivory);
  box(off+.48,y+5.04,-.4,.82,.085,.76,iron);
  pipes(off+1.72,y+.40,-.32,4.15); rod(off+1.72,y+4.53,-.32,off+1.45,y+4.53,-.32,.07);
  // Retro TV fishbone antenna
  const ax=Math.min(w/2-2.2, 5.4);
  rod(ax,y+.38,-2.0,ax,y+3.60,-2.0,.04);
  for(let k=-2;k<=2;k++)rod(ax-.80,y+3.40,-2.0+k*.44,ax+.80,y+3.40,-2.0+k*.44,.022);
  rod(ax,y+3.40,-3.0,ax,y+3.40,-1.0,.028);
 }else if(id==='S'){
  for(let s of [-1,0,1]){
   box(s*6.8,y+.38,-1.6,1.95,.58,1.42,low);
   for(let k=-2;k<=2;k++)box(s*6.8,y+.48+.092*k+.16,-.87,1.80,.04,.085,iron);
   box(s*6.8,y+.96,-1.6,2.14,.13,1.64,rim);
  }
 }
 loc();
}

// 4) All 281 Game Objects from js/world.js (100% synced positions!)
const treePitsPlaced=[];
function addTreePit(tx,ty){
 // Prevent duplicate tree pits closer than 1.8m
 if(lanes)zone(null,tx,ty);const [wx,,wz]=position(X(tx),0,Z(ty));
 if(treePitsPlaced.some(p=>Math.hypot(p.x-wx,p.z-wz)<1.8))return;
 treePitsPlaced.push({x:wx,z:wz});
 trees.push({x:wx,z:wz,canopy_px:0});
 loc(X(tx),at(tx,ty),Z(ty));if(lanes)record(solids,0,0,1.24,1.24); set('Yard-TreePits');
 cyl(0,.008,0,.68,.20,low,24); cyl(0,.205,0,.61,.025,wood,24); ring(0,.224,0,.64,.07,rim,false,24);
 loc();
}

for(const o of objects){
 const {type,tx:i,ty:j,id}=o;
 const x=X(i), z=Z(j), gy=at(i,j);
 if(lanes)zone(block(i,j),i,j);
 const [xx,,zz]=position(x,gy,z);
 placed.push([id,i,j,xx,zz]); geomark(id,i,j);
 if(type==='door'||type==='doorL'||type==='window'||type==='puddle'||type==='blood_stain'||type==='slippers_mat'||type==='hall_light')continue;

 // Route A: every tree becomes an EMPTY circular stone tree pit (canopy_px == 0)!
 if(type==='tree'){ addTreePit(i,j); continue; }
 // East Bike Shed is handled cleanly as a full Yard-Shed canopy below!
 if(type==='bike_shed')continue;
 // 红星理发店 (x=56..61, y=4..12) 与 百乐录像厅 (x=63..68, y=4..12) 使用下方真实写实内景精装替代零散占位符
 if(i>=56&&i<=61&&j>=4&&j<=12&&(type==='barber_chair'||type==='sink'))continue;
 if(i>=63&&i<=68&&j>=4&&j<=12&&(type==='tv'||type==='bench'))continue;

 loc(x,gy,z);
 set((o.decor?'Decor-':'Original-')+type);
 if(lanes){
  if(type==='gate')fixture(id,'gate');
  if(type==='box'||type==='trash'){fixture(id,type);record(solids,0,0,.86,.8);continue}
  if(type==='lamp')lamps.push([xx,gy+4.53,zz+((j===18||j===34)?-1.1:1.1)]);
  if(type==='shelf'&&j===4&&i===51)continue;
  if((o.solid||type==='bike')&&type!=='gate'){
   const [w,d]=({lamp:[.3,.3],pole:[.28,.28],board:[2.2,.28],bench:[1.7,.46],sofa:[1.98,.78],bike:[1.65,.42],cabinet:[1.06,.68],bed:[1.5,1.95],phone:[1.16,1.04],pingpong:[2.75,1.54],barber_pole:[.22,.22]})[type]||[1,.82];
   record(solids,0,0,w,d)
  }
 }
 switch(type){
  case 'cabinet':
   box(0,0,0,1.06,1.94,.68,wood); box(0,1.94,0,1.14,.08,.74,slab);
   for(let s of [-1,1]){box(s*.25,.14,.35,.47,1.68,.055,0x776e65);box(.08*s,.94,.39,.042,.18,.065,ivory)}
   break;
  case 'box':
   box(0,0,0,.86,.72,.76,0xa49179); box(0,.71,0,.89,.05,.79,0xb5a18b);
   box(0,.76,0,.15,.019,.80,wood); box(.20,.38,.39,.32,.18,.015,ivory);
   break;
  case 'trash':
   cyl(0,0,0,.37,.88,iron,12,1.08); cyl(0,.88,0,.43,.09,slab,12,.81); box(0,.97,0,.18,.06,.06,dark);
   for(let k=0;k<8;k++)cyl(.375*Math.sin(k*.785),.08,.375*Math.cos(k*.785),.022,.72,low,6);
   break;
  case 'manhole':
   cyl(0,.012,0,.46,.018,dark,24); cyl(0,.030,0,.40,.018,low,24); ring(0,.048,0,.35,.016,iron);
   for(let k=-2;k<3;k++)line(0,.050,k*.09,.46,.026,iron);
   break;
  case 'drain':
   // Crisp flush top-down cast-iron stormwater grate on road edge
   box(0,.008,0,.84,.024,.52,dark);
   for(let k=-3;k<=3;k++)box(k*.105,.024,0,.042,.016,.44,low);
   break;
  case 'lamp':{
   const faceNorth=(j===18||j===34);
   loc(x,gy-.02,z,faceNorth?PI:0); lamp(0,0);
   break;}
  case 'bike': bike(0,0,(i*7+j*3)%5*.12); break;
  case 'tricycle': tricycle(0,0,j<20?0.15:-0.25); break;
  case 'phone': chinaPhoneBooth(0,0); break;
  case 'gate': eastMainGate(x,z); break;
  case 'board':
   for(let s of [-1,1])box(s*.98,0,0,.09,2.28,.13,iron);
   box(0,.78,0,2.22,1.38,.18,dark); box(0,2.22,0,2.42,.14,.58,low);
   for(let k=-2;k<=2;k++)box(k*.40,1.02+rand()*.16,.10,.33,.78,.03,k%2?ivory:slab);
   break;
  case 'pole':
   cyl(0,0,0,.16,6.10,slab,10,.54); box(0,5.70,0,.13,.13,1.62,iron);
   for(let k of [-.62,0,.62])cyl(0,5.82,k,.068,.17,dark);
   box(0,3.62,.20,.46,.72,.35,low);
   break;
  case 'fencegate':
   for(let s of [-1,1]){box(.56*s,0,0,.13,1.88,.18,iron);box(.56*s,1.88,0,.20,.08,.26,rim)}
   for(let k=0;k<7;k++)box(-.52+1.04*(k+.5)/7,.08,0,.044,1.50,.055,dark);
   for(let v of [.18,.58,1.46])box(0,v,0,1.08,.075,.085,dark);
   break;
  case 'barber_pole':
   cyl(0,.02,0,.18,.18,iron,12); cyl(0,.20,0,.13,1.55,ivory,12);
   for(let k=0;k<6;k++)box(0,.30+k*.22,.02,.27,.08,.27,k%2?redDark:0x3c6288,k*.4);
   cyl(0,1.76,0,.17,.22,rim,12);
   break;
  case 'pingpong':
   box(0,.71,0,2.60,.10,1.46,glass);
   for(let s of [-1,1])box(s*.78,.02,0,.22,.69,1.24,slab);
   box(0,.81,0,.036,.16,1.58,rim); line(0,.812,0,2.54,.04,rim);
   break;
  case 'stone_table':
   cyl(0,0,0,.24,.68,slab,12); cyl(0,.68,0,.64,.10,rim,14);
   for(let k=0;k<4;k++){const a=k*PI/2+.4;cyl(Math.cos(a)*.86,0,Math.sin(a)*.86,.20,.42,slab,10)}
   break;
  case 'water_tap':
   box(0,0,0,.96,.52,.82,slab); box(0,.52,0,.84,.08,.70,0x5f7b80);
   box(0,.52,-.36,.28,.58,.18,low); rod(0,1.02,-.28,0,1.02,-.06,.03,iron);
   break;
  case 'clothesline':
   for(let s of [-1,1]){cyl(s*1.55,0,0,.055,2.08,iron);rod(s*1.55,2.06,-.42,s*1.55,2.06,.42,.04)}
   for(let s of [-1,1])rod(-1.55,2.06,s*.32,1.55,2.06,s*.32,.016);
   for(let k=-1;k<2;k++)box(k*.74,1.18,k===0?.32:-.32,.62,.90,.065,[low,ivory,wood][k+1]);
   break;
  case 'stall_table':
   table(0,0,1.18,.86);
   for(let s of [-1,1])box(s*.74,0,0,.32,.44,.32,s>0?0x46688a:redDark);
   for(let k=-1;k<=1;k++)cyl(k*.24,.82,0,.06,.18,0x4a765c,8);
   break;
  case 'coal_pile':
   for(let r=0;r<3;r++)for(let c=0;c<3-r;c++)cyl((c-(2-r)/2)*.24,r*.14,0,.11,.13,black,10);
   break;
  case 'trash_bags':
   for(let k=0;k<3;k++)cyl((k-1)*.26,0,(k%2?.12:-.10),.20,.38+.08*k,k===1?0x7e4240:black,10,.78);
   break;
  case 'clutter_pots':
   for(let k=-1;k<=1;k++){const h=.26+rand()*.20;cyl(k*.34,0,.12*Math.cos(k*2),.16,h,brick,10,1.22);cyl(k*.34,h,.12*Math.cos(k*2),.20,.05,slab,10)}
   break;
  case 'bamboo_broom':
   rod(0,0,0,.18,1.38,-.10,.024,wood); box(-.06,.04,.04,.32,.26,.12,0x9e8c6a);
   break;
  // Interior furniture (strictly fitted to our 72×50 rooms!)
  case 'bed':
   box(0,0,0,1.44,.34,1.92,wood); box(0,.34,0,1.46,.22,1.94,rim); box(0,.56,.26,1.48,.09,1.34,low);
   box(0,.56,-.66,1.08,.13,.40,ivory); box(0,.34,-.96,1.52,.56,.08,wood);
   break;
  case 'stove':
   cyl(-.22,0,0,.28,.64,iron,12); cyl(-.22,.64,0,.32,.14,dark,12,.75);
   box(.34,0,0,.58,.72,.56,low); box(.34,.72,0,.62,.06,.60,ivory);
   break;
  case 'sink':
   box(0,0,0,.92,.78,.56,slab); box(0,.78,0,.78,.06,.44,0x6e8588); rod(0,.84,-.22,0,1.06,-.08,.025,iron);
   break;
  case 'table':
   table(0,0,1.18,.82); chair(-.34,.58); chair(.34,.58); cyl(0,.825,0,.14,.10,ivory);
   break;
  case 'tv':
   box(0,0,0,.96,.56,.54,wood); box(0,.56,0,.68,.54,.48,dark); box(-.04,.62,.25,.50,.42,.04,glass);
   for(let s of [-1,1])rod(0,1.10,0,s*.28,1.44,0,.014);
   break;
  case 'fan':
   cyl(0,0,0,.20,.06,iron,12); rod(0,.06,0,0,1.12,0,.028,iron); ring(0,1.18,.04,.24,.025,slab,true,16);
   break;
  case 'sewing':
   box(0,0,0,.94,.74,.48,dark); box(0,.74,0,1.00,.06,.54,wood); box(.08,.80,0,.42,.26,.18,black);
   break;
  case 'mahjong':
   table(0,0,1.02,1.02); box(0,.825,0,.84,.02,.84,postGreen);
   chair(0,.68,0); chair(0,-.68,PI);
   break;
  case 'bookshelf':
   shelf(0,0,1.12,false);
   break;
  case 'butcher_table':
   // Heavy timber butcher block + steel cleaver in B-block slaughter room!
   box(0,.72,0,1.48,.16,.84,wood);
   for(let a of [-1,1])for(let b of [-1,1])box(a*.62,0,b*.32,.11,.72,.11,wood);
   box(.24,.88,0,.32,.03,.16,ivory); box(.28,.89,.12,.14,.04,.04,dark); // cleaver
   break;
  case 'desk_lamp':
   table(0,0,1.08,.62); box(.26,.825,-.10,.16,.05,.16,iron); rod(.26,.87,-.10,.20,1.18,-.06,.018,iron); cyl(.18,1.18,-.04,.13,.12,postGreen,10,.5);
   break;
  case 'counter':
   box(0,0,0,2.20,.88,.66,glass); box(0,.88,0,2.26,.06,.72,ivory); box(-.65,.94,0,.44,.32,.38,dark);
   break;
  case 'crates':
   for(let k=0;k<2;k++)box(0,k*.34,0,.64,.32,.52,k===0?0x466d5a:0x9b6644);
   break;
  case 'shelf':
   shelf(0,0,2.40,true);
   break;
  case 'barber_chair':
   cyl(0,0,0,.30,.32,iron,12); box(0,.34,0,.58,.14,.58,redDark); box(0,.48,-.24,.56,.58,.12,redDark);
   for(let s of [-1,1])box(s*.32,.46,0,.07,.24,.54,slab);
   break;
  case 'bench':
   for(let s of [-1,1])box(s*.68,0,0,.18,.40,.42,slab);
   for(let k=-1;k<=1;k++)box(0,.40,k*.15,1.88,.11,.13,wood);
   break;
  case 'sofa':
   box(0,0,0,1.98,.36,.78,wood); box(0,.36,-.32,1.98,.58,.16,wood);
   for(let s of [-1,1])box(s*.91,.34,0,.16,.28,.78,wood);
   for(let k=-1;k<=1;k++)box(k*.58,.36,.04,.54,.15,.56,low);
   break;
  // Wall-mounted exterior signs, awnings, mailboxes & AC units (Envelope layer so cutaway hides upper overhang cleanly!)
  case 'sign_shop': case 'sign_barber': case 'sign_video': case 'sign_tobacco':
  case 'awning': case 'billboard': case 'unit_sign': case 'slogan': case 'mailbox': case 'ac_unit':{
   set('Sign-'+id+'-Envelope');
   loc(x,0,z,0);
   if(type.startsWith('sign_')){
    const w=type==='sign_shop'?4.6:4.0;
    const col=type==='sign_shop'?redDark:type==='sign_barber'?ivory:type==='sign_video'?0x2d4864:postGreen;
    box(0,2.42,.42,w,.82,.22,iron); box(0,2.50,.55,w-.16,.66,.06,col);
    box(0,3.24,.48,w+.16,.08,.52,rim);
    const m=Math.ceil(w/.29);
    for(let k=0;k<m;k++){
     const xx=w*((k+.5)/m-.5), c=k%2?slab:(type==='sign_barber'?0x486e92:low);
     part(cube,c,xx,2.24,.88,new T.Quaternion().setFromAxisAngle(new V(1,0,0),.30),w/m+.003,.055,1.26);
    }
   }else if(type==='awning'){
    const w=2.10, m=7;
    for(let k=0;k<m;k++){
     const xx=w*((k+.5)/m-.5), c=k%2?ivory:0x4b6d88;
     part(cube,c,xx,2.18,.82,new T.Quaternion().setFromAxisAngle(new V(1,0,0),.32),w/m+.003,.05,1.16);
    }
   }else if(type==='ac_unit'){
    box(0,1.45,.40,.92,.54,.44,slab); cyl(-.18,1.72,.63,.18,.04,dark,12);
   }else if(type==='mailbox'){
    box(0,1.20,.36,1.10,.76,.26,postGreen);
   }else if(type==='unit_sign'||type==='slogan'||type==='billboard'){
    const w=type==='unit_sign'?.78:type==='slogan'?2.20:1.95;
    box(0,2.10,.36,w,.54,.08,type==='unit_sign'?0x365c82:redDark);
   }
   break;
  }
 }
 loc();
}
if(lanes)zone(null,source.player.tx,source.player.ty);geomark('player',source.player.tx,source.player.ty);
if(lanes)zone(null,source.enemy.tx,source.enemy.ty);geomark('enemy',source.enemy.tx,source.enemy.ty);

// =====================================================================
// 5) Curated Interior Fit-Out for Shops (康宁小卖部 + 红星理发 + 百乐录像厅 + C栋烟酒士多)
//    keeping PR #1's crisp shelving & counter craft while preserving 100% walkability!
// =====================================================================
function furnish(i,j,name,rot=0){if(lanes)zone(block(i,j));loc(X(i),.16,Z(j),rot);set('Fit-'+name)}
// 康宁副食小卖部 (x=48..54, y=4..12) — wall shelves along north wall + counter
if(!lanes){
furnish(51,5.0,'Shop-Grocery');
shelf(-1.45,-0.40,2.40,false); shelf(1.35,-0.40,2.40,true);
loc();

// 红星理发店 (x=56..61, y=4..12) — 真实 80 年代老理发店布局：
// 西墙整排镜台+理发柜台、3把正对镜台的经典老理发椅、北墙陶瓷洗头台+热水瓶架、东墙顾客等候长条凳+小茶几！
furnish(58.5,8.0,'Shop-Barber');
// 西墙大理石/木质理发台 (x=-2.7m, z=-1.3..+3.5m) + 3面带框大镜子 + 瓶罐
solid(-2.72,0,1.05,.52,.82,4.90,slab); box(-2.72,.82,1.05,.56,.06,4.96,ivory);
for(let k of [-1.45, 0.95, 3.25]){
 box(-2.95,.92,k,.07,1.26,1.18,wood); // 镜框
 box(-2.90,.96,k,.03,1.16,1.08,glass); // 镜面
 cyl(-2.62,.88,k-.28,.045,.16,ivory,8); cyl(-2.62,.88,k+.22,.05,.18,postGreen,8); // 发油/摩丝瓶
}
// 3 把红皮镀铬老式理发椅，全部整齐朝西正对镜台（留足后方过道！）
for(let kz of [-1.45, 0.95, 3.25]){
 const cx=-1.48;
 cyl(cx,0,kz,.28,.30,iron,12);
 solid(cx,.32,kz,.62,.14,.62,redDark);
 box(cx+.26,.46,kz,.12,.58,.58,redDark); // 靠背在东侧（面朝西镜）
 for(let s of [-1,1])box(cx,.44,kz+s*.32,.56,.22,.07,slab); // 扶手
 box(cx-.44,.16,kz,.22,.05,.46,iron); // 踏脚板
}
// 北墙洗头台与双陶瓷洗头池 (x=-0.3..+1.5m, z=-4.5m，避开 x=61,y=4 大柜与 x=56,y=5 纸箱)
solid(0.45,0,-4.45,2.10,.78,.68,slab); box(0.45,.78,-4.45,2.16,.06,.72,ivory);
for(let sx of [-0.45, 0.55]){
 box(0.45+sx,.82,-4.45,.66,.08,.48,0x6e8588); // 陶瓷洗头盆
 rod(0.45+sx,.88,-4.68,0.45+sx,1.14,-4.52,.025,iron); // 龙头
}
// 东墙等候木长凳 + 小茶几（留宽敞中央通行走廊）
solid(2.72,0,1.20,.50,.44,3.40,wood); box(2.94,.44,1.20,.08,.46,3.40,wood);
solid(2.68,0,-1.35,.58,.56,.64,wood); cyl(2.68,.56,-1.35,.10,.26,redDark,10); // 热水瓶
loc();

// 百乐录像厅 (x=63..68, y=4..12) — 真实 80/90 年代广东录像厅布局：
// 北墙高台 29 寸大彩电+录像机柜+左右立式大音箱、三排剧场长木凳+中央纵贯走道、南门口厚绒遮光门帘隔断+售票卖瓜子小柜台！
furnish(65.5,8.0,'Shop-Video');
// 北墙中心高台电视柜 + 29寸大彩电 + 录像机 + 左右双落地大音箱（避开北后门 x=66,y=3 与西箱/东柜）
solid(-0.85,0,-4.45,2.60,.96,.72,wood); box(-0.85,.96,-4.45,2.68,.06,.76,slab);
box(-0.85,1.02,-4.45,1.18,.86,.62,dark); box(-0.85,1.10,-4.13,.98,.68,.04,glass); // 29寸大彩电
box(-0.85,.62,-4.28,.64,.14,.40,black); // 录像机/镭射影碟机
for(let s of [-1,1]){
 solid(-0.85+s*1.58,0,-4.42,.46,1.38,.48,dark); // 立式落地大音箱
 cyl(-0.85+s*1.58,.46,-4.17,.16,.04,black,12);
 cyl(-0.85+s*1.58,.96,-4.17,.13,.04,black,12);
}
// 三排剧场长条木凳（左右分列，中间保留 1.45m 宽纵贯通道直通南北两门！）
for(let rz of [-1.85, -0.25, 1.35]){
 // 左侧排 (x=-1.85m, 宽 2.05m)
 solid(-1.88,0,rz,2.05,.44,.46,wood); box(-1.88,.44,rz+.20,2.05,.40,.07,wood);
 // 右侧排 (x=+1.85m, 宽 2.05m)
 solid(1.88,0,rz,2.05,.44,.46,wood); box(1.88,.44,rz+.20,2.05,.40,.07,wood);
}
// 南门入口内侧玄关遮光翼墙（无缝衔接西侧隔墙 x=-4.25m）+ 门框过梁与垂挂厚绒遮光门帘 + 右侧门垛立柱（右侧留宽敞入场口通往东南售票台）
// 1) 西侧玄关白灰砖墙翼墙（紧贴西墙 -4.25m 至 -2.40m，含灰色踢脚线与顶压沿，高度 1.55m 与右侧门垛平齐承托门楣）
solid(-3.32,0,3.55,1.88,1.55,.26,slab);
box(-3.32,1.55,3.55,1.90,.05,.29,rim);
box(-3.32,0,3.55,1.90,.18,.29,low);
// 2) 遮光门帘门框立柱与顶门楣（左侧贴翼墙端头 x=-2.36m，右侧独立砖柱 x=-0.32m）
solid(-0.32,0,3.55,.28,1.55,.28,slab);
box(-0.32,1.55,3.55,.32,.05,.32,rim);
box(-0.32,0,3.55,.32,.18,.32,low);
box(-1.38,1.46,3.55,2.08,.09,.18,wood); // 木门楣/帘轨盒
box(-1.38,1.39,3.55,1.96,.04,.06,iron); // 铁质窗帘杆
// 3) 垂挂在门框内的厚绒酒红遮光帘（左右微微分褶，底部留微缝不穿地）
box(-1.82,.04,3.55,.94,1.34,.11,redDark);
box(-0.92,.04,3.55,.78,1.34,.11,0x73322a);
// 4) 东南角小售票/汽水瓜子柜台（留出 x=-0.18..+1.75 约 1.9m 宽主过道）
solid(2.55,0,3.55,1.26,.92,.62,glass); box(2.55,.92,3.55,1.32,.06,.68,ivory);
loc();

}else{
// A delivery aisle between the two racks leads directly to the grocery back door.
furnish(51,8,'Shop-Grocery');
for(let x of [-2.75,2.45]){
 shelf(x,-3.16,2.08,true);record(solids,x,-3.16,2.08,.53)
}
loc();
// Barber. A tiled wet room behind a half wall, with a gap on the waiting side.
furnish(58.5,8,'Shop-Barber');
solid(-1.45,0,-2.35,5.36,1.30,.16,slab);
box(-1.45,1.30,-2.35,5.39,.07,.18,ivory);
for(let k=0;k<13;k++)box(-3.89+.4*k,1.37,-2.35,.37,.29,.09,glass);
for(let cx of [-1.58,.18]){
 solid(cx,0,-5.18,1.28,.81,.9,slab);
 box(cx,.81,-5.18,1.34,.07,1.02,ivory);
 cyl(cx,.88,-5.15,.41,.028,glass);ring(cx,.93,-5.15,.4,.055,ivory);
 rod(cx,.89,-5.58,cx,1.28,-5.58,.026);rod(cx,1.28,-5.58,cx,1.28,-5.34,.026);
 chair(cx,-3.94);record(solids,cx,-3.94,.46,.46)
}
solid(-3.72,0,1.43,.69,.8,6.72,wood);box(-3.72,.8,1.43,.72,.07,6.77,ivory);
for(let z of [-.85,1.42,3.72]){
 box(-4.05,.87,z,.14,1.6,1.55,wood);box(-3.96,.96,z,.047,1.41,1.39,0xaac9c7);
 box(-3.88,2.36,z,.15,.09,1.38,ivory);
 for(let k=0;k<3;k++)rod(-3.925,1.1,-.55+z+k*.15,-3.925,2.15,z+.13+k*.15,.021,ivory);
 for(let i=0;i<5;i++)cyl(-3.61,.87,z-.65+i*.145,.047,.14+i*.034,i%2?postGreen:iron);
 const x=-2.12;
 cyl(x,0,z,.44,.09,iron);cyl(x,.09,z,.161,.41,slab);
 solid(x,.5,z,.78,.17,.74,redDark);
 box(x+.33,.66,z,.15,.67,.723,redDark);box(x+.33,1.38,z,.14,.16,.43,wood);
 for(let s of [-1,1]){
  rod(x-.33,.6,z+s*.4,x-.33,.87,z+s*.4,.029);
  box(x,.86,z+s*.4,.72,.085,.12,iron);
  rod(x-.18,.52,z+s*.23,x-.71,.21,z+s*.23,.03)
 }
 box(x-.72,.18,z,.29,.05,.59,iron)
}
solid(3.53,0,.25,.64,.46,3.51,wood);box(3.8,.46,.25,.12,.5,3.51,wood);
solid(2.91,0,4.18,2.24,.96,.72,wood);box(2.65,.96,4.18,.52,.26,.43,iron);
for(let i=0;i<5;i++)box(3.56,.96+i*.076,4.17,.63,.064,.48,ivory);
// Screening room. Centre the CRT on the short wall, bring it forward of the rear service passage.
furnish(65.5,8,'Shop-Video');
solid(-.51,0,-3.39,5.82,.22,1.63,wood);
solid(-.51,.22,-3.73,5.82,1.98,.16,dark);
solid(-.51,.22,-3.18,2.14,.69,.77,wood);
box(-.51,.91,-3.22,1.38,1.04,.72,black);
box(-.51,1.02,-2.84,1.17,.81,.071,0x7da3a1);
box(-.51,.55,-2.77,.71,.15,.088,dark);box(-.51,.61,-2.72,.45,.028,.01,black);
for(let s of [-1,1]){
 const x=-.51+s*1.98;
 solid(x,.22,-3.18,.59,1.52,.64,black);
 for(let h of [.68,1.32])ring(x,h,-2.86,h<1?.197:.129,.03,iron,true);
}
for(let z of [-1.39,.11,1.61])for(let x of [-2.16,1.53]){
 record(solids,x,z,2.36,.59);
 for(let s of [-1,1])box(x+s*.92,0,z,.09,.42,.49,iron);
 for(let k=-1;k<=1;k++)box(x,.42,z+k*.16,2.36,.07,.14,wood);
 for(let k=0;k<3;k++)box(x,.54+k*.148,z+.25,2.36,.124,.075,wood)
}
// Offset entrance, single side aisle around the light baffle, ticket window & cassette shelves.
solid(-1.53,0,3.44,5.21,1.54,.21,slab);
box(-1.53,1.54,3.44,5.23,.095,.26,wood);
for(let j=0;j<29;j++)box(-3.98+j*.174,.06,3.59,.18,1.46,.14,j%2?redDark:0x522e32);
solid(3.18,0,4.33,1.84,.94,.67,wood);
box(3.18,.94,4.33,1.88,.056,.71,ivory);box(3.25,1,4.33,.43,.3,.35,iron);
shelf(-3.74,4.2,.76,false);record(solids,-3.74,4.2,.76,.54);
loc();

}
// C栋烟酒士多 (x=3..7, y=24..28) — back wall bottle shelf
furnish(5,24.8,'C-Tobacco');
shelf(0,-0.25,2.40,true);
loc();

// =====================================================================
// 6) PR #1's Iconic Preserved Environmental Additions (Zero Clashes, Verified!)
// =====================================================================
function add(name,i,j,a=0){if(lanes)zone(null,i,j);loc(X(i),lanes ? .061:at(i,j),Z(j),a);set(name);extra.push({name,tx:i,ty:j})}

// A) Octagonal Rockery Fountain Pond (Pool + Water + Pool-detail -> exports 06_water_map R=96!)
//    Placed cleanly in Central Courtyard (x=31.4, y=25.8) with generous walkway around stone_table(29,25) & pingpong(35,25)!
if(lanes)zone(null,31.4,25.8);loc(X(31.4),-.01,Z(25.8)); frame.scale(new V(.38,.88,.48)); set('Pool');
const poly=[[-3.49,-2.58],[3.49,-2.58],[4.68,-1.39],[4.68,1.39],[3.49,2.58],[-3.49,2.58],[-4.68,1.39],[-4.68,-1.39]];
function pond(k,h,y,c){let sh=new T.Shape(poly.map(([x,z])=>new T.Vector2(x*k,z*k)));part(new T.ExtrudeGeometry(sh,{depth:h,bevelEnabled:false}),c,0,y,0,new T.Quaternion().setFromAxisAngle(new V(1,0,0),-PI/2))}
pond(1.05,.16,.04,low); pond(1,.22,.18,slab);
for(let j=0;j<8;j++){
 const [x,z]=poly[j],[u,v]=poly[(j+1)%8],ang=Math.atan2(u-x,v-z);
 let l=Math.hypot(u-x,v-z),k=Math.ceil(l/.94);
 for(let i=0;i<k;i++){
  const t=(i+.5)/k, px=x+(u-x)*t, pz=z+(v-z)*t;
  box(px,.38,pz,.32,.26,l/k+.01,low,ang); box(px,.64,pz,.49,.10,l/k-.014,rim,ang);
 }
}
for(let i=-22;i<=22;i++)record(solids,0,i*.12,Math.min(9.5,2*(6.2-Math.abs(i*.12))),.12);
set('Water'); pond(.997,.023,.473,0x638989);
set('Pool-detail');
for(let i=0;i<14;i++){
 const x=rand()*6.8-3.4, z=rand()*3.4-1.7;
 ring(x,.499,z,.18+rand()*.5,.012,0xb7cccc,false,12,1.44,rand()*tau);
}
for(let i=0;i<20;i++){
 let x=(rand()-.5)*3.6, z=(rand()-.5)*1.55, h=(1.8-Math.abs(x)*.78)*(.52+rand());
 part(new T.DodecahedronGeometry(1,0),[roof,low,glass,slab][i%4],x,.53+h*.28,z,new T.Quaternion().setFromEuler(new T.Euler(.12,rand()*tau,rand()*.45-.22)),.30+rand()*.38,h*.54,.30+rand()*.40);
}
for(let s of [-1,1]){cyl(2.85*s,.48,0,.11,.28,iron);cyl(2.85*s,.76,0,.066,.10,rim);ring(2.85*s,.5,0,.52,.016,0x9cbaba)}
loc();

// B) 1980s Police Patrol Car Parking Lot (Patrol Santana + 2 vintage sedans + white lines) in Southeast Plaza!
function sedan(patrol,paint){
 record(solids,0,0,4.55,1.84);
 box(0,.275,0,4.44,.39,1.72,paint); box(0,.664,0,4.38,.208,1.75,paint);
 box(.034,.874,0,4.20,.05,1.68,paint);
 box(-.15,.928,0,1.86,.478,1.44,black); box(-.164,1.405,0,1.96,.086,1.48,paint);
 span(-1.68,.916,0,-1.10,1.42,0,1.48,.055,glass); span(.785,1.426,0,1.46,.916,0,1.48,.058,glass);
 for(let s of [-1,1]){
  box(2.23*s,.366,0,.15,.178,1.83,black);
  box(s*2.20,.643,0,.038,.198,.80,iron);
  for(let k=-1;k<2;k++)box(2.23*s,.686+k*.05,0,.017,.02,.74,slab);
  for(let v of [-1,1]){
   box(2.20*s,.64,.605*v,.055,.208,.385,s===1?rim:0x8a605c);
   const u=1.42*s, z=.82*v;
   rod(u,.34,z-.14,u,.34,z+.14,.338,black,18);
   rod(u,.34,.965*v,u,.34,.98*v,.206,slab,14);
   rod(u,.34,.98*v,u,.34,.989*v,.09,iron,10);
  }
  const z=.745*s;
  span(-1.69,.912,z,-1.09,1.455,z,.045,.06,paint); span(.796,1.45,z,1.48,.904,z,.045,.065,paint);
  box(-.11,.916,z,.09,.506,.034,dark);
  box(-.09,.376,.87*s,.02,.51,.014,iron);
  for(let x of [-1.05,.057])box(x,.78,.89*s,.19,.046,.042,iron);
  box(0,.57,.885*s,4.36,patrol?.148:.044,.028,patrol?0x3a5266:iron);
  box(.83,.95,.88*s,.205,.12,.17,iron);
  box(s*2.31,.38,0,.018,.136,.46,ivory);
 }
 if(patrol){
  box(-.05,1.49,0,.285,.085,1.32,black);
  box(-.05,1.575,0,.245,.15,1.19,ivory);
  for(let s of [-1,1])box(-.05,1.58,.402*s,.25,.166,.425,s>0?0x954d4a:0x42628b);
  rod(-1.86,.89,-.62,-2.06,1.95,-.62,.011,black);
 }
}
add('Patrol',55.2,37.8,PI/2+.06); sedan(true,ivory);
add('Yard-Parking',63.2,38.4,PI/2); sedan(false,0x7c8584);
add('Yard-Parking',60.0,44.4,.03); sedan(false,0x918778);
add('Yard-Paint',59.2,38.0);
for(let k of [-2.4, -0.8, 1.3, 2.9])line(k*2.15,.012,0,.07,4.70,ivory);
line(0,.014,2.45,12.2,.055,ivory);

// C) Southwest Park Children's Playground (Slide + Swings + Climbing Arch — ZERO clipping with bushes/boxes/spawn!)
add('Play-Slide',10.2,38.3,-.08);
box(0,.001,0,5.60,.03,2.75,0xa29c8b);
box(-1.20,1.96,0,1.20,.12,1.16,low);
for(let s of [-1,1]){
 for(let x of [-1.72,-.68]){rod(x,.03,.50*s,x,2.92,.50*s,.062,iron);cyl(x,2.92,.50*s,.084,.10,ivory)}
 rod(-1.72,2.96,.50*s,-.68,2.96,.50*s,.05,iron);
 for(let k=1;k<5;k++)rod(-1.72+k*.208,2.08,.50*s,-1.72+k*.208,2.96,.50*s,.024,iron);
 rod(-2.75,.03,.44*s,-1.74,2.06,.44*s,.062,iron);
 rod(-2.76,.78,.44*s,-1.72,2.92,.44*s,.04,iron);
 rod(-2.76,.07,.44*s,-2.76,.78,.44*s,.042,iron);
}
for(let k=1;k<9;k++)box(-2.76+1.02*k/9,.03+2.04*k/9,0,.20,.058,.90,slab);
const spath=[[-.68,2.05],[-.26,2.00],[1.74,.40],[2.12,.27],[2.66,.24]];
for(let k=1;k<spath.length;k++){
 const [x,y]=spath[k-1],[u,v]=spath[k];
 span(x,y,0,u,v,0,.90,.09,slab);
 for(let s of [-1,1])span(x,y+.09,s*.46,u,v+.09,s*.46,.07,.23,0x8b7465);
}
box(2.26,.032,0,.10,.20,.88,iron); record(solids,0,0,5.50,1.16);

add('Play-Swings',14.3,46.6);
for(let s of [-1,1])for(let t of [-1,1])rod(s*1.92,.02,t*.98,s*1.92,2.72,0,.07,iron);
rod(-2.08,2.72,0,2.08,2.72,0,.075,iron);
for(let s of [-1,1]){
 for(let a of [-1,1])rod(s*.86+a*.35,2.72,0,s*.86+a*.35,.55,s*.16,.018,iron);
 box(s*.86,.49,s*.16,.78,.08,.40,wood);
}
add('Play-Bars',19.1,44.8,PI/2);
for(let j=-2;j<=2;j++){part(new T.TorusGeometry(.96,.05,6,22,PI),iron,j*.94,1.06,0,PI/2);for(let s of [-1,1])rod(j*.94,.02,s*.96,j*.94,1.06,s*.96,.048,iron)}
for(let j=0;j<=6;j++)rod(-1.88,1.06+.96*Math.sin(j*PI/6),.96*Math.cos(j*PI/6),1.88,1.06+.96*Math.sin(j*PI/6),.96*Math.cos(j*PI/6),.035,iron);

// D) East Corrugated Bicycle Shed covering exact bikes at (64..68, 21)!
add('Yard-Shed',66.0,20.8);
for(let s of [-1,1])for(let t of [-1,1])box(s*3.55,.004,t*.92,.11,t===1?2.18:2.46,.11,iron);
for(let j=-13;j<=13;j++)part(cube,j%2?low:slab,j*.28,2.40,0,new T.Quaternion().setFromAxisAngle(new V(1,0,0),.16),.283,.07,2.38);
for(let s of [-1,1])box(0,s===1?2.14:2.40,s*.92,7.55,.10,.11,iron);

// E) Park / Courtyard Stone Benches & Extra Empty Tree Pits (Route A canopy_px == 0!)
for(let [i,j,a] of [[13.5,42.4,0],[3.2,41.6,PI/2],[37.8,24.4,PI/2],[29.8,27.8,0],[55.0,45.2,0]]){
 add('Yard-Seats',i,j,a);
 for(let s of [-1,1])box(s*.76,0,0,.20,.40,.48,slab);
 for(let k=-1;k<=1;k++)box(0,.40,k*.17,2.24,.12,.14,rim);
 record(solids,0,0,2.24,.54);
}
for(let [i,j] of [[3.2,36.8],[19.0,36.5],[3.2,46.6]]){
 addTreePit(i,j);
}
loc();

// 7) Wall Small Ads (Notice-Envelope) + Roadside Gutter Channels
for(let j=0;j<MAPH;j++)for(let i=0;i<MAPW;i++){
 const k=Number(source.wallArt[j][i]); if(!k)continue;
 const b=block(i,j); if(!b)continue;
 if(lanes)zone(b);let back=j===b.t, side=(i===b.l||i===b.r);
 if(side&&(j===b.t||j===b.b))continue;
 loc(X(i),.06,Z(j),side?(i===b.l?-PI/2:PI/2):back?PI:0);
 set('Notice-Envelope');
 for(let a=0;a<k;a++){
  const x=-.32+.29*a, y=1.13+.46*rand();
  box(x,y,.254,.26,.38,.018,a===0?0xc6b69e:ivory);
  for(let m=0;m<3;m++)box(x,y+.09+.08*m,.266,.175,.017,.007,wood);
 }
}
loc(); set('Ground');
if(!lanes)for(const j of [14,18,30,34]){
 const s=(j===14||j===30)?1:-1;
 for(let i=1;i<MAPW-1;i++){
  if(here(i,j)!==',')continue;
  line(X(i),.001,Z(j)+s*.70,1.23,.11,0x536065);
 }
}
loc();

if(lanes){
 zone();
 buildLanes({box,rod,record,solids,line,cyl,loc,set,paths,wall,low,slab,iron,rim,ivory,road,grass,part,blocks,U,tile,dark,fixture,windowBay,glass,wood,brick,roof,cube,chair,table});
}
// Merge by material and semantic group for low draw count and clean GLB export
for(let {layer,c,all} of buckets.values()){
 const list=all.map(([g,m])=>{let a=g.index?g.toNonIndexed():g.clone();a.deleteAttribute('uv');return a.applyMatrix4(m)});
 const geometry=mergeGeometries(list);
 if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.92}));
 const mesh=new T.Mesh(geometry,mats.get(c)); mesh.name=layer+'-'+c.toString(16);
 mesh.castShadow=mesh.receiveShadow=true;
 layers[layer].add(mesh);
}
buckets.clear();
function cut(flag){for(let [key,g] of Object.entries(layers))if(key.endsWith('Envelope'))g.visible=!flag}
function toggle(kind,value){
 for(const [key,g] of Object.entries(layers)){
  if((kind==='pool'&&(key.startsWith('Pool')||key==='Water'))
   ||(kind==='patrol'&&key==='Patrol')
   ||(kind==='play'&&key.startsWith('Play-'))
   ||(kind==='yard'&&(key.startsWith('Yard-')||key.startsWith('Decor-')))
   ||(kind==='fit'&&key.startsWith('Fit-')))g.visible=value;
 }
}
const entries=objects.filter(o=>o.type==='door'||o.type==='doorL');
return {fixtures,lamps,paths,cut,toggle,layers,marks,solids,floors,trees,extra,source,drawn,placed,blocks,entries};
}
