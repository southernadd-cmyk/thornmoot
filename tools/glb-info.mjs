import { readFileSync } from 'node:fs';
for (const f of process.argv.slice(2)) {
  const b = readFileSync(f), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n));
  console.log(f.split('/').pop(), { nodes: j.nodes.map(x => x.name), skins: j.skins?.length || 0, anims: j.animations?.length || 0, ext: j.extensionsUsed, mats: j.materials?.map(m => m.name), images: j.images?.map(i => [i.name, i.mimeType, j.bufferViews[i.bufferView].byteLength]) });
  for (const m of j.meshes) for (const p of m.primitives) console.log('  ', m.name, 'verts', j.accessors[p.attributes.POSITION].count, 'tris', j.accessors[p.indices].count / 3, 'morphs', p.targets?.length || 0, Object.keys(p.attributes).join(), JSON.stringify([j.accessors[p.attributes.POSITION].min, j.accessors[p.attributes.POSITION].max]));
}
