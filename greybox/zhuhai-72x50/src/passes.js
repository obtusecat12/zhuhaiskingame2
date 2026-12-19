import * as T from 'three';
// Use the same camera and exact visible surfaces for every data pass.
// Raw bytes, no tone mapping, gamma conversion, MSAA or alpha blending.
export function dataPass(renderer,scene,camera,ppm,pass){
 const swaps=[],old=scene.background;
 scene.background=new T.Color(0);
 scene.traverse(o=>{
 if(!o.isMesh)return;
 const layer=o.parent.name;
 const water=layer==='Water',ground=layer==='Ground'||layer.endsWith('-Deck');
 const overhead=layer==='Cycle-shed'||layer==='Yard-Shed'||layer==='Utility'||layer.endsWith('Envelope');
 swaps.push([o,o.material]);
 o.material=new T.ShaderMaterial({uniforms:{ppm:{value:ppm},ground:{value:ground},overhead:{value:overhead},water:{value:water},pass:{value:pass}},
 vertexShader:`varying vec3 world,N;void main(){N=normalize(mat3(modelMatrix)*normal);world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 world,N;uniform float ppm;uniform bool ground,water,overhead;uniform int pass;
 void main(){
 
 float h=world.y*ppm*.8660254;
 float base=floor(${renderer.domElement.height}.0-gl_FragCoord.y+h+.5);
 bool block=!(water||ground);
 vec3 value;
 if(pass==0)value=vec3(block?1.:0.,water?1.:0.,ground?1.:0.);
 else if(pass==1)value=vec3(floor(base/256.),overhead&&world.y>2.1?128.:0.,mod(base,256.))/255.;
 else if(pass==2)value=normalize(N)*.5+.5;
 else value=vec3(clamp((world.y+.1)/24.,0.,1.));
 gl_FragColor=vec4(value,1.);
 }`})
 });
 renderer.render(scene,camera);
 const data=renderer.domElement.toDataURL();
 for(const [o,m] of swaps){o.material.dispose();o.material=m}
 scene.background=old;
 return data
}
