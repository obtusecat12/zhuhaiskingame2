import * as T from 'three';
export function install(scene,model){
 const root=model.layers.Interactions=new T.Group();
 root.name='Interactions';scene.add(root);
 const materials=new Map(), cube=new T.BoxGeometry(), barrel=new T.CylinderGeometry(.5,.5,1,16);
 function piece(parent,x,y,z,w,h,d,color,geo=cube){
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.78}));
  const o=new T.Mesh(geo,materials.get(color));
  o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o
 }
 function pivot(parent,x,y,z){
  const p=new T.Group();parent.add(p);p.position.set(x,y,z);return p
 }
 const byId=new Map();
 const iron=0x465460,metal=0xb5b9b6,oak=0xab9067,inside=0x26252a;
 const panels=[];
 for(const o of model.fixtures){
  const {x,y,z,kind,id}=o;
  const group=pivot(root,x,y,z);group.rotation.y=o.angle;group.name=id;group.userData.id=id;
  let move;
  if(kind==='door'){
   const p=pivot(group,-.49,.1,0);
   const color=o.locked?0x8f3930:id.includes('_13')?0x485d55:0x726455;
   piece(p,.49,.46,0,.98,.92,.079,color);
   piece(p,.49,.47,.046,.77,.59,.022,iron);
   for(const s of [-1,1])piece(p,.86,.78,s*.077,.16,.061,.12,0xe3bd72);
   const top=pivot(p,0,.92,0);panels.push(top);
   piece(top,.49,.613,0,.98,1.23,.08,color);
   piece(top,.49,.65,.05,.77,.78,.037,iron);
   for(let j=0;j<5;j++)piece(top,.13+j*.18,.65,.087,.02,.79,.042,metal);
   move=v=>p.rotation.y=v*Math.PI/2;
  }else if(kind==='box'){
   for(const s of [-1,1]){
    piece(group,s*.411,.36,0,.038,.72,.76,oak);
    piece(group,0,.36,s*.36,.79,.72,.04,oak)
   }
   piece(group,0,.21,0,.78,.41,.69,inside);
   piece(group,.19,.38,.386,.31,.16,.02,0xe2dcc4);
   const a=pivot(group,0,.72,-.38),b=pivot(group,0,.72,.38);
   piece(a,0,0,.19,.86,.038,.38,0xc0a581);piece(b,0,0,-.19,.86,.038,.38,0xb29a72);
   move=v=>{a.rotation.x=-v*1.95;b.rotation.x=v*1.96}
  }else if(kind==='trash'){
   piece(group,0,.44,0,.77,.88,.77,iron,barrel);
   piece(group,0,.885,0,.67,.01,.67,inside,barrel);
   for(let i=0;i<12;i++)piece(group,.377*Math.sin(i*.524),.44,.377*Math.cos(i*.524),.044,.74,.044,metal);
   const p=pivot(group,0,.93,-.38);
   piece(p,0,0,.38,.84,.095,.84,metal,barrel);piece(p,0,.09,.38,.19,.085,.068,iron);
   move=v=>p.rotation.x=-v*1.75;
  }else{
   const leaves=[-1,1].map(s=>{
    const g=model.layers['GateLeaf'+s];
    root.attach(g);delete model.layers[g.name];
    const p=pivot(group,0,0,s*1.85);p.attach(g);return p
   });
   move=v=>{leaves[0].rotation.y=-1.41*v;leaves[1].rotation.y=1.41*v};
  }
  move(Number(o.open));byId.set(o.id,{o,move,group})
 }
 const cut=model.cut;
 model.cut=flag=>{cut(flag);for(const p of panels)p.visible=!flag};
 const start=model.marks.find(m=>m.id==='player').world;
 const player=pivot(scene,start[0],.12,start[2]);player.visible=false;
 piece(player,0,.94,0,.5,.76,.32,0xe1ad53);
 piece(player,0,1.52,0,.37,.42,.36,0xc4a084);piece(player,0,1.73,0,.4,.15,.4,inside);
 for(const s of [-1,1]){
  piece(player,s*.143,.32,0,.19,.65,.26,iron);
  piece(player,s*.31,.98,0,.12,.67,.26,0xc79142)
 }
 const names={door:'门',box:'纸箱',trash:'垃圾桶',gate:'东大门'};
 let key=false;
 function toggle(id){
  const item=byId.get(id);if(!item)return '';
  const {o,move}=item;
  const door=o.kind==='door'||o.kind==='gate';
  if(player.visible&&distance(o)>1.85)return '走近后按 E';
  if(o.locked&&!key)return '二栋上锁了 • 去滑梯东南角的纸箱找钥匙';
  if(door&&o.open&&player.visible&&distance(o)<(o.kind==='gate'?2.18:.85))return '门口有人，先退一步';
  o.locked=false;o.open=!o.open;move(+o.open);
  if(o.id==='box_16_43'&&o.open&&!key){key=true;return '拾取了二栋钥匙'}
  if(o.id==="box_16_43"&&o.open)o.searched=true;
  let msg=names[o.kind]+(o.open?'已打开':'已关闭');
  if(!door&&o.open){msg+=o.searched?' · 已翻过':' · 空的';o.searched=true}
  return msg
 }
 function distance(o){return Math.hypot(o.x-player.position.x,o.z-player.position.z)}
 function blocked(x,z){
  if(Math.abs(x)>53.76||Math.abs(z)>40.77)return true;
  const r=.22;
  for(const [a,b,c,d] of model.solids)if(x>a-r&&x<c+r&&z>b-r&&z<d+r)return true;
  for(const {kind,nodes} of model.paths){
   if(kind!=='wall')continue;
   const [[a,b],[c,d]]=nodes,u=c-a,v=d-b;
   const t=T.MathUtils.clamp(((x-a)*u+(z-b)*v)/(u*u+v*v),0,1);
   if(Math.hypot(x-a-t*u,z-b-t*v)<r+.19)return true
  }
  for(const f of model.fixtures){
   if(f.open||!['gate','door'].includes(f.kind))continue;
   const a=f.kind==='gate'?Math.PI/2:f.angle,c=Math.cos(a),s=Math.sin(a),u=x-f.x,v=z-f.z;
   if(Math.abs(u*c-v*s)<(f.kind==='gate'?1.86:.54)+r&&Math.abs(u*s+v*c)<.12+r)return true
  }
  return false
 }
 const ray=new T.Raycaster();
 function pick(ndc,camera){
  ray.setFromCamera(ndc,camera);
  const hits=[];root.traverseVisible(o=>{if(o.isMesh)hits.push(o)});
  let p=ray.intersectObjects(hits,false)[0]?.object;
  while(p&&!p.userData.id)p=p.parent;
  if(p)return p.userData.id;
  // Keep the empty doorway selectable even when the leaf is edge-on or behind a column.
  const r=new T.Vector3();
  let best=Infinity,result;
  for(const f of model.fixtures){
   if(f.kind!=='door'&&f.kind!=='gate')continue;
   r.set(f.x,f.y+.61,f.z);
   const d=ray.ray.distanceToPoint(r);
   if(d<best&&d<(f.kind==='gate'?1.38:.62)){best=d;result=f.id}
  }
  return result
 }
 function nearest(){
  const f=model.fixtures.filter(o=>distance(o)<1.85).sort((a,b)=>distance(a)-distance(b))[0];
  return f?.id
 }
 function step(dx,dz){
  let p=player.position;
  if(!blocked(p.x+dx,p.z))p.x+=dx;
  if(!blocked(p.x,p.z+dz))p.z+=dz;
  player.rotation.y=Math.atan2(dx,dz)
 }
 return {player,toggle,pick,nearest,step,blocked,group:id=>byId.get(id)?.group}
}
