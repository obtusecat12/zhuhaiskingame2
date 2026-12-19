import {dataPass} from './passes.js';
import * as THREE from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {buildWorld} from './world.js';

const $=s=>document.querySelector(s), stage=$('#stage');
let LOGICAL_W=1920, LOGICAL_H=1080, ORTHO_PX_PER_M=32;
/*TEMPLATE_CAMERA*/
/*TEMPLATE_PROJECT*/
scene.background=new THREE.Color(0x30393f);
const model=buildWorld(scene);
const sun=new THREE.DirectionalLight(0xfff4de,2.32);
sun.position.set(-42,78,52); sun.castShadow=true; sun.shadow.mapSize.set(4096,4096);
Object.assign(sun.shadow.camera,{left:-64,right:64,bottom:-62,top:62,near:.1,far:210});
sun.shadow.normalBias=.032; sun.shadow.bias=-.00009; sun.shadow.radius=3;
scene.add(sun,new THREE.HemisphereLight(0xe7f1ff,0xc4c3ca,1.69));
const fill=new THREE.DirectionalLight(0xe0eeff,.55); fill.position.set(18,12,-6); scene.add(fill);
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true})}catch(e){$('#loading').textContent='请用启用了 WebGL 2 的浏览器打开，或查看随附的 PNG 与 GLB。';throw e}
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFShadowMap; renderer.shadowMap.autoUpdate=false;
stage.append(renderer.domElement); $('#loading').remove();
const target=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType});
target.depthTexture=new THREE.DepthTexture(1,1);
const post=new THREE.Scene(), ortho=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
const uniforms={colorTex:{value:target.texture},depthTex:{value:target.depthTexture},res:{value:new THREE.Vector2()},ppm:{value:1}};
const shader=new THREE.ShaderMaterial({uniforms,vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
fragmentShader:`varying vec2 st;uniform highp sampler2D colorTex,depthTex;uniform vec2 res;uniform float ppm;
float getZ(vec2 p){return (1.-texelFetch(depthTex,ivec2(floor(p*res+0.01)),0).r)*299.9;}
void main(){
vec3 c=texture2D(colorTex,st).rgb;
float z=getZ(st);
if(z>.1){
 vec2 dt=1./res;
 float e=getZ(st+vec2(dt.x,0.))-z,w=z-getZ(st-vec2(dt.x,0.));
 float n=getZ(st+vec2(0.,dt.y))-z,s=z-getZ(st-vec2(0.,dt.y));
 vec3 normal=normalize(vec3((abs(e)<abs(w)?-e:-w)*ppm,(abs(n)<abs(s)?-n:-s)*ppm,1.));
 float occ=0.;
 float phase=6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 for(int i=0;i<22;i++){
 float k=(float(i)+.5)/22.,a=phase+float(i)*2.39996;
 vec2 p=vec2(cos(a),sin(a))*(.023+.99*k*k+1.15/ppm);
 vec3 v=vec3(p,getZ(st+p*ppm/res)-z);
 float l=length(v);
 occ+=max(dot(normal,v)/l-.064,0.)*(1.-smoothstep(.24,1.72,l));
 }
 c*=max(.36,1.-occ*.086);
}
gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`});
post.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),shader));

// Presets: [cx, cy, cz, orthoHeightM, cutFlag]
// 0: 首层全图, 1: 楼群外观, 2: 警车&东南广场, 3: 游乐小公园, 4: 中心院落假山水池,
// 5: 沿街底商群(小卖部/理发/录像厅), 6: 东大门&门卫室, 7: A栋101/102, 8: B栋凶宅前院, 9: C栋&烟酒士多, 10: E栋5栋筒子楼
const presets=[
 [0, 1.1, 0, 62, true],
 [0, 7.2, 0, 76, false],
 [29.4, 1.3, 19.4, 16, true],
 [-30.6, 1.3, 21.0, 18, true],
 [-3.8, 1.3, 0.4, 16, true],
 [28.1, 1.3, -19.4, 19, true],
 [39.0, 1.3, 9.4, 14, true],
 [-30.6, 1.3, -20.6, 17, true],
 [-2.5, 1.3, -21.2, 18, true],
 [-30.6, 1.3, -0.6, 17, true],
 [1.2, 1.3, 19.4, 21, true],
];
const detail={play:true,pool:true,patrol:true,yard:true,fit:true};
function settings(k,v){detail[k]=v;model.toggle(k,v);document.querySelector('[data-k="'+k+'"]').classList.toggle('on',v);renderer.shadowMap.needsUpdate=true}
function fitting(){return index<2?(cut?1.86:1.48):1.77}
let center=new THREE.Vector3(), height=62, cut=false, index=0, drag, raf;
function place(w,h,scale){
 LOGICAL_W=w; LOGICAL_H=h; ORTHO_PX_PER_M=scale;
 const hw=w/(2*scale), hh=h/(2*scale);
 Object.assign(camera,{left:-hw,right:hw,top:hh,bottom:-hh});
 camera.position.set(camDist,camDist*Math.sqrt(2/3),camDist).add(center); camera.lookAt(center);
 camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
}
function setCut(val){cut=val;model.cut(cut);renderer.shadowMap.needsUpdate=true;$('#cut').classList.toggle('on',cut)}
function preset(k){hideRef();index=k;let [x,y,z,h,v]=presets[k];center.set(x,y,z);height=h;setCut(v);
 document.querySelectorAll('#views button').forEach((b,i)=>b.classList.toggle('on',k===i));queue()}
function render(w,h,scale,aa=1){
 place(w,h,scale); renderer.setSize(w,h,false); target.setSize(w*aa,h*aa);
 uniforms.ppm.value=scale*aa; uniforms.res.value.set(w*aa,h*aa);
 renderer.setRenderTarget(target); renderer.render(scene,camera); renderer.setRenderTarget(null); renderer.render(post,ortho);
 $('#stat').textContent='2 : 1　 /　45° × 30°　 /　'+scale.toFixed(1)+' px/m　 /　'+(cut?'首层':'外观')
}
function draw(){raf=0;const k=Math.min(devicePixelRatio*1.4,2304/stage.clientWidth,1512/stage.clientHeight);
 const w=Math.round(stage.clientWidth*k), h=Math.round(stage.clientHeight*k); render(w,h,Math.min(h/height,w/(height*(fitting()))))}
function queue(){if(!raf)raf=requestAnimationFrame(draw)}
function save(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),8000)}
async function exportGLB(){
 const root=new THREE.Group(); root.name='Zhuhai 72x50';
 for(const group of Object.values(model.layers))if(group.visible)root.add(group.clone());
 const bin=await new GLTFExporter().parseAsync(root,{binary:true,onlyVisible:true});
 save(new Blob([bin]),cut?'Zhuhai-72x50-Cut.glb':'Zhuhai-72x50.glb')
}
function photo(w=1920,h=1080,ppm=32,aa=2){render(w,h,ppm,aa);return renderer.domElement.toDataURL()}
function getSceneMeta(){
 const p=projectWorld(0,0,0), dx=projectWorld(1,0,0), dz=projectWorld(0,0,1);
 return {logical_width:LOGICAL_W,logical_height:LOGICAL_H,ortho_px_per_m:ORTHO_PX_PER_M,camera:{type:'ortho_2to1_dimetric',azimuth_deg:45,elevation_deg:30,center:center.toArray()},cut,
 sanity_gates:{...sanityGates,logical_size:[LOGICAL_W,LOGICAL_H],ortho_px_per_m:ORTHO_PX_PER_M,char_height_px:1.78*ORTHO_PX_PER_M*Math.cos(Math.PI/6),
 ortho_axis_error_px:Math.max(...[dx,dz].map(a=>Math.abs(Math.abs(a.u-p.u)-2*Math.abs(a.v-p.v))))},
 source:model.source,drawn:model.drawn,placed:model.placed,blocks:model.blocks,detail,extra:model.extra,trees:model.trees,interacts:model.marks.map(m=>({...m,screen:projectWorld(...m.world)})),solids:model.solids,floors:model.floors}
}
function frame(k,v=presets[k][4]){preset(k);setCut(v);cancelAnimationFrame(raf);raf=0}
function setFocus(x,y,z,v=true){center.set(x,y,z);setCut(v);cancelAnimationFrame(raf);raf=0}
window.__GREYBOX_API__={sanityGates,projectWorld,getSceneMeta,frame,setFocus,photo,exportGLB,settings,planView,pass:n=>dataPass(renderer,scene,camera,ORTHO_PX_PER_M,n)};
$('#png').onclick=()=>{const ar=stage.clientWidth/stage.clientHeight,w=2400,h=Math.min(3000,Math.round(w/ar));render(w,h,Math.min(h/height,w/(height*(fitting()))));renderer.domElement.toBlob(blob=>save(blob,'Zhuhai-72x50.png'));queue()};
$('#glb').onclick=exportGLB;
document.querySelectorAll('#views button').forEach((el,i)=>el.onclick=()=>preset(i));
$('#cut').onclick=()=>{setCut(!cut);hideRef();if(index<2){center.y=cut?1.1:7.2;height=cut?62:76;}queue()};
stage.onpointerdown=e=>{drag=[e.clientX,e.clientY];stage.setPointerCapture(e.pointerId)};
stage.onpointerup=stage.onpointercancel=()=>drag=null;
stage.onpointermove=e=>{if(!drag)return;const f=(camera.right-camera.left)/stage.clientWidth/Math.sqrt(2),dx=(e.clientX-drag[0])*f,dy=(e.clientY-drag[1])*2*f;center.x-=dx+dy;center.z+=dx-dy;drag=[e.clientX,e.clientY];queue()};
stage.onwheel=e=>{e.preventDefault();height=THREE.MathUtils.clamp(height*Math.exp(e.deltaY*.0011),4,128);queue()};
onkeydown=e=>{if(e.code==='KeyC')$('#cut').click();if(e.code==='Space'){e.preventDefault();preset(0)}};
function planView(){
 const pos=camera.position.clone(),quat=camera.quaternion.clone(),up=camera.up.clone(),params=[camera.left,camera.right,camera.top,camera.bottom],before=cut;
 setCut(true); camera.up.set(0,0,-1); camera.position.set(0,120,0); camera.lookAt(0,0,0);
 Object.assign(camera,{left:-45,right:45,top:31.25,bottom:-31.25}); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
 renderer.setSize(1728,1200,false); renderer.render(scene,camera);
 const result=renderer.domElement.toDataURL();
 camera.position.copy(pos); camera.quaternion.copy(quat); camera.up.copy(up);
 [camera.left,camera.right,camera.top,camera.bottom]=params; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); setCut(before);
 return result;
}
function hideRef(){$('#compare').hidden=true;$('#ref').classList.remove('on');$('#ref').textContent='原图对照'}
function showRef(){
 $('#original').src='data:image/png;base64,__REFERENCE__';
 $('#plan').src=planView(); $('#compare').hidden=false; $('#ref').classList.add('on'); $('#ref').textContent='返回斜二视图'; queue();
}
$('#ref').onclick=()=>$('#compare').hidden?showRef():hideRef();
$('#compare').onclick=hideRef;
for(const btn of document.querySelectorAll('[data-k]'))btn.onclick=()=>{const k=btn.dataset.k;settings(k,!detail[k]);if(!$('#compare').hidden)showRef();queue()};
$('#clean').onclick=()=>{let v=!Object.values(detail).some(Boolean);for(const k of Object.keys(detail))settings(k,v);$('#clean').textContent=v?'隐藏增补':'恢复增补';if(!$('#compare').hidden)showRef();queue()};
onresize=queue; preset(0);
