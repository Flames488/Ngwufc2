import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const assetUrl = `${import.meta.env.BASE_URL}assets/players/footballer.glb`;
let assetPromise;
const materialVariants = new Map();

export function loadFootballer() {
  assetPromise ??= new GLTFLoader().loadAsync(assetUrl).then(async asset => {
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}assets/players/football-actions.json`);
      if (response.ok) {
        const actions = await response.json();
        asset.animations.push(...Object.values(actions).map(data => THREE.AnimationClip.parse(data)));
      }
    } catch (error) { console.warn('Football action clips unavailable', error); }
    return asset;
  });
  return assetPromise;
}

export function attachFootballer(player, asset) {
  const model = clone(asset.scene);
  model.visible = false;
  // The source faces +Z; existing players face -Z at rotation zero.
  model.rotation.y = Math.PI;
  model.scale.setScalar(1.32);
  let sharedSkeleton;
  model.traverse(node => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;
    if (node.isSkinnedMesh) {
      if (!sharedSkeleton) sharedSkeleton = node.skeleton;
      else node.bind(sharedSkeleton, node.bindMatrix);
    }
    if (node.material) {
      const source = node.material;
      const name = source.name.toLowerCase();
      const tint = name.includes('kit_red') ? player.team.colour : name.includes('kit_white') || name.includes('sock_red') ? player.team.trim : null;
      if (tint !== null) {
        const key = `${source.uuid}:${tint}`;
        if (!materialVariants.has(key)) {
          const material = source.clone();
          material.color.setHex(tint);
          materialVariants.set(key, material);
        }
        node.material = materialVariants.get(key);
      }
    }
  });
  player.g.add(model);
  const mixer = new THREE.AnimationMixer(model);
  const actions = Object.fromEntries(asset.animations.map(clip => [clip.name.toLowerCase(), mixer.clipAction(clip)]));
  if (!actions.idle || !actions.walk || !actions.run) {
    player.g.remove(model);
    mixer.stopAllAction();
    return false;
  }
  player.rig = { model, mixer, actions, current: null, actionUntil: 0 };
  player.g.children.forEach(child => { if (child !== model && child !== player.selectionRing) child.visible = true; });
  actions.idle.play();
  player.rig.current = actions.idle;
  return true;
}

export function playPlayerAction(player, name, duration = .4) {
  if (!player?.rig) return;
  const action = player.rig.actions[name];
  if (!action) return; // Source GLB has no football-specific action clips.
  player.rig.actionUntil = performance.now() + Math.min(duration, action.getClip().duration) * 1000;
  player.rig.current?.fadeOut(.12);
  action.reset().setLoop(THREE.LoopOnce, 1).fadeIn(.08).play();
  if (name === 'pass' || name === 'shoot') action.time = action.getClip().duration * (name === 'pass' ? .48 : .55);
  player.rig.current = action;
}

export function updatePlayerAnimation(player, dt, speed) {
  const rig = player.rig;
  if (!rig || !rig.model.visible) return false;
  const moving = speed > .35;
  const target = !moving ? rig.actions.idle : player.dribbling && rig.actions.dribble ? rig.actions.dribble : speed < 5 ? rig.actions.walk : rig.actions.run;
  if (rig.actionUntil < performance.now() && rig.current !== target) {
    rig.current?.fadeOut(.18);
    target.reset().fadeIn(.18).play();
    rig.current = target;
  }
  rig.actions.walk.timeScale = Math.max(.65, Math.min(1.6, speed / 3));
  rig.actions.run.timeScale = Math.max(.75, Math.min(1.5, speed / 6.5));
  if (rig.actions.dribble) rig.actions.dribble.timeScale = Math.max(.7, Math.min(1.4, speed / 5));
  rig.mixer.update(dt);
  return true;
}

export function setPlayerDetail(player, detailed, shadows = false) {
  if (!player.rig) return;
  if (player.rig.model.visible === detailed && player.rig.shadows === shadows) return;
  player.rig.model.visible = detailed;
  player.rig.shadows = shadows;
  player.rig.model.traverse(node => { if (node.isMesh) node.castShadow = shadows; });
  player.g.children.forEach(child => {
    if (child !== player.rig.model && child !== player.selectionRing) child.visible = !detailed;
  });
}

export function releaseFootballer(player) {
  const rig = player.rig;
  if (!rig) return;
  rig.mixer.stopAllAction();
  rig.mixer.uncacheRoot(rig.model);
  rig.model.traverse(node => { if (node.isSkinnedMesh && node.skeleton) node.skeleton.dispose(); });
  player.g.remove(rig.model);
  player.rig = null;
}
