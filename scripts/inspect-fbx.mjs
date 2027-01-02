import fs from 'node:fs';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

for (const file of process.argv.slice(2)) {
  const bytes = fs.readFileSync(file);
  try {
    const scene = new FBXLoader().parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
    const stats = { triangles: 0, meshes: 0, skinned: 0, materials: 0, bones: [], clips: [] };
    const materials = new Set();
    scene.traverse(node => {
      if (node.isBone) stats.bones.push(node.name);
      if (!node.isMesh) return;
      stats.meshes++;
      if (node.isSkinnedMesh) stats.skinned++;
      stats.triangles += node.geometry.index ? node.geometry.index.count / 3 : node.geometry.attributes.position.count / 3;
      for (const material of (Array.isArray(node.material) ? node.material : [node.material])) materials.add(material);
    });
    stats.materials = materials.size;
    stats.clips = scene.animations.map(clip => ({ name: clip.name, duration: clip.duration, tracks: clip.tracks.length }));
    console.log(JSON.stringify({ file, bytes: bytes.length, ...stats }));
  } catch (error) { console.error(file, error.message); }
}
