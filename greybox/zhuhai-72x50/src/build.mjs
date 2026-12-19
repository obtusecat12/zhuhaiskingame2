import fs from 'node:fs';
import {build} from 'esbuild';
const read=f=>fs.readFileSync(f,'utf8');
const source=read('template.html').split('<script type="module">')[1];
const projection=source.slice(source.indexOf('function projectWorld'),source.indexOf("document.getElementById('resLabel')")).replace('1.78 * ORTHO_PX_PER_M','1.78 * Math.cos(Math.PI/6) * ORTHO_PX_PER_M');
let main=read('main.js').replace('__REFERENCE__',fs.readFileSync('reference.png').toString('base64')).replace('/*TEMPLATE_CAMERA*/',source.slice(source.indexOf('const halfW'),source.indexOf('const renderer'))+source.slice(source.indexOf('const camera'),source.indexOf('scene.background'))).replace('/*TEMPLATE_PROJECT*/',projection);
const result=await build({stdin:{contents:main,resolveDir:process.cwd()},bundle:true,format:'iife',write:false,minify:true,target:'es2020'});
fs.writeFileSync('../Zhuhai-72x50.html',read('ui.html')+'\n<script>\n'+result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'\n</script>\n<!--\n'+read('Three-LICENSE')+'\n'+read('Template-LICENSE')+'\n-->\n</body></html>');
console.log('Built ../Zhuhai-72x50.html');
