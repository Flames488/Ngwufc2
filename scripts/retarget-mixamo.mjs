import fs from 'node:fs';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { retargetClip } from 'three/addons/utils/SkeletonUtils.js';
import { Skeleton } from 'three';

const file = fs.readFileSync('public/assets/players/footballer.glb');
const jsonLength = file.readUInt32LE(12);
const gltf = JSON.parse(file.subarray(20, 20 + jsonLength).toString());
gltf.meshes.forEach(mesh => mesh.primitives.forEach(primitive => delete primitive.material));
delete gltf.materials; delete gltf.textures; delete gltf.images; delete gltf.samplers;
const jsonBytes = Buffer.from(JSON.stringify(gltf));
const padded = Buffer.concat([jsonBytes, Buffer.alloc((4 - jsonBytes.length % 4) % 4, 32)]);
const binStart = 20 + jsonLength;
const bin = file.subarray(binStart);
const header = Buffer.alloc(20);
header.write('glTF'); header.writeUInt32LE(2, 4); header.writeUInt32LE(20 + padded.length + bin.length, 8);
header.writeUInt32LE(padded.length, 12); header.write('JSON', 16);
const data = Buffer.concat([header, padded, bin]);
const asset = await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '');
let mesh;
asset.scene.traverse(node => { if (!mesh && node.isSkinnedMesh) mesh = node; });
if (!mesh) throw new Error('Footballer skeleton missing');
const names = {
  Hips:'mixamorigHips',Spine:'mixamorigSpine',Chest:'mixamorigSpine2',Neck:'mixamorigNeck',Head:'mixamorigHead',
  UpperArm_L:'mixamorigLeftArm',LowerArm_L:'mixamorigLeftForeArm',Hand_L:'mixamorigLeftHand',
  UpperArm_R:'mixamorigRightArm',LowerArm_R:'mixamorigRightForeArm',Hand_R:'mixamorigRightHand',
  UpperLeg_L:'mixamorigLeftUpLeg',LowerLeg_L:'mixamorigLeftLeg',Foot_L:'mixamorigLeftFoot',
  UpperLeg_R:'mixamorigRightUpLeg',LowerLeg_R:'mixamorigRightLeg',Foot_R:'mixamorigRightFoot',
};
const files = {
  pass:'Soccer Pass.fbx',shoot:'Kick Soccerball.fbx',tackle:'Soccer Tackle.fbx',
  header:'Header Soccerball.fbx',dribble:'Dribble.fbx',dive:'Goalkeeper Diving Save.fbx',
  catch:'Goalkeeper Catch.fbx',celebrate:'Offensive Idle.fbx',
};
const clips = {};
for (const [name, filename] of Object.entries(files)) {
  const bytes = fs.readFileSync(`public/assets/players/incoming/${filename}`);
  const source = new FBXLoader().parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const bones = [];
  source.traverse(node => { if (node.isBone) bones.push(node); });
  source.skeleton = new Skeleton(bones);
  const clip = retargetClip(mesh, source, source.animations[0], { names, hip:'mixamorigHips', fps:20, preserveHipPosition:true, useFirstFramePosition:true });
  clip.name = name;
  clip.tracks = clip.tracks.filter(track => !track.name.endsWith('.position'));
  clip.tracks.forEach(track => { track.name = track.name.replace(/^\.bones\[([^\]]+)\]/, '$1'); });
  clips[name] = clip.toJSON();
  console.log(name, clip.duration.toFixed(2), clip.tracks.length);
}
fs.writeFileSync('public/assets/players/football-actions.json', JSON.stringify(clips));
