import {buildWorld} from './world.js';
import * as T from 'three';
import fs from 'node:fs';
const scene=new T.Scene(),m=buildWorld(scene,true);
scene.traverse(o=>{if(o.geometry&&!o.geometry.attributes.position.array.every(Number.isFinite))throw Error(o.name)});
const {layers,source,drawn,...data}=m;
fs.mkdirSync('../night',{recursive:true});
fs.writeFileSync('../night/layout.json',JSON.stringify(data));
console.log(m.placed.length,m.fixtures.length);
