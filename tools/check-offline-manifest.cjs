'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),site=path.resolve(process.argv[2]||path.join(root,'site')),mf=path.join(site,'offline-manifest.json');
const first=fs.readFileSync(mf),manifest=JSON.parse(first),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const files=[],excluded=new Set(['offline-manifest.json','offline-worker.js','README.md']); // README is documentation, not a runtime resource.
function walk(folder=''){
 for(const e of fs.readdirSync(path.join(site,folder),{withFileTypes:true})){
  const rel=folder?folder+'/'+e.name:e.name;if(e.isSymbolicLink())throw Error('Unexpected staging symlink '+rel);
  if(e.isDirectory())walk(rel);else if(e.isFile()&&!excluded.has(rel)){const b=fs.readFileSync(path.join(site,rel));files.push({path:rel,bytes:b.length,sha256:sha(b)});}
 }
}
walk();files.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
assert.deepEqual(manifest,{schemaVersion:1,gameId:'thornmoot',version:sha(JSON.stringify(files)),entry:'index.html',files,totalBytes:files.reduce((n,f)=>n+f.bytes,0)});
for(const f of ['index.html','js/game.mjs','js/session.mjs','js/speech.js','hub.config.json','assets/faces/bram.webp','assets/fonts/AtkinsonNext.ttf','assets/fonts/AtkinsonNext-OFL.txt','assets/fonts/Flavors.ttf','assets/fonts/Flavors-OFL.txt','vendor/three/three.module.min.js','vendor/three/GLTFLoader.js','vendor/three/LICENSE','CREDITS.md'])assert(files.some(x=>x.path===f),'Missing runtime '+f);
const models=files.filter(x=>x.path.endsWith('.glb'));assert.equal(models.length,5);
for(const model of models){
 const b=fs.readFileSync(path.join(site,model.path));assert.equal(b.readUInt32LE(0),0x46546c67);
 const n=b.readUInt32LE(12);assert.equal(b.readUInt32LE(16),0x4e4f534a);
 const g=JSON.parse(b.subarray(20,20+n).toString('utf8'));
 assert((g.buffers||[]).every(x=>!x.uri),model.path+': external buffer');
 assert((g.images||[]).every(x=>!x.uri&&Number.isInteger(x.bufferView)),model.path+': external image');
}
assert.deepEqual(fs.readFileSync(path.join(site,'offline-worker.js')),fs.readFileSync(path.join(root,'offline-worker.js')));
execFileSync(process.execPath,[path.join(__dirname,'generate-offline-manifest.cjs'),site,'thornmoot',...files.map(f=>f.path).reverse()],{stdio:'inherit'});
assert.deepEqual(fs.readFileSync(mf),first,'Same release produces deterministic manifest');
console.log('Verified complete staged Thornmoot runtime:',files.length,manifest.totalBytes,manifest.version);
