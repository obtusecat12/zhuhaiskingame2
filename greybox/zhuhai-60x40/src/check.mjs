import {buildWorld} from './world.js';
import * as T from 'three';
import fs from 'node:fs';
const s=new T.Scene(),m=buildWorld(s);
s.traverse(o=>{if(o.geometry&&!o.geometry.attributes.position.array.every(Number.isFinite))throw Error(o.name)});
delete m.layers;
fs.writeFileSync('../exports/layout.json',JSON.stringify(m));
