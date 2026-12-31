export function createCrowd(THREE, scene, materialFactory) {
  const bodyGeometry = new THREE.CapsuleGeometry(.16, .25, 3, 6);
  const headGeometry = new THREE.SphereGeometry(.12, 7, 6);
  const armGeometry = new THREE.CapsuleGeometry(.045, .22, 3, 5);
  const colours = [0xeeeeee, 0x4ca9c7, 0xe8a24b, 0xd65c64, 0x8d9fd0, 0x78b77b, 0xf0d66c];
  const fans = [];
  for (const side of [-1, 1]) {
    for (let row = 0; row < 6; row++) {
      for (let i = 0; i < 58; i++) {
        const x = -35 + i * 1.22 + (Math.random() - .5) * .3;
        const z = side * (25.8 + row * 1.42);
        fans.push({
          x, z, row, side, phase: Math.random() * Math.PI * 2,
          bodyColour: colours[(i + row * 3) % colours.length],
          armColour: colours[(i + row + 2) % colours.length]
        });
      }
    }
  }
  const bodyMesh = new THREE.InstancedMesh(bodyGeometry, materialFactory(0xffffff), fans.length);
  const headMesh = new THREE.InstancedMesh(headGeometry, materialFactory(0xffffff), fans.length);
  const leftArmMesh = new THREE.InstancedMesh(armGeometry, materialFactory(0xffffff), fans.length);
  const rightArmMesh = new THREE.InstancedMesh(armGeometry, materialFactory(0xffffff), fans.length);
  for (const mesh of [bodyMesh, headMesh, leftArmMesh, rightArmMesh]) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
  }
  const transform = new THREE.Object3D();
  for (let i = 0; i < fans.length; i++) {
    const fan = fans[i];
    bodyMesh.setColorAt(i, new THREE.Color(fan.bodyColour));
    headMesh.setColorAt(i, new THREE.Color(0xd5a17c));
    leftArmMesh.setColorAt(i, new THREE.Color(fan.armColour));
    rightArmMesh.setColorAt(i, new THREE.Color(fan.armColour));
    transform.position.set(fan.x, 2 + fan.row * .85, fan.z);
    transform.updateMatrix();
    bodyMesh.setMatrixAt(i, transform.matrix);
    transform.position.y = 2.26 + fan.row * .85;
    transform.updateMatrix();
    headMesh.setMatrixAt(i, transform.matrix);
    transform.position.y = 2.04 + fan.row * .85;
    transform.position.x = fan.x - .17;
    transform.updateMatrix();
    leftArmMesh.setMatrixAt(i, transform.matrix);
    transform.position.x = fan.x + .17;
    transform.updateMatrix();
    rightArmMesh.setMatrixAt(i, transform.matrix);
  }
  for (const mesh of [bodyMesh, headMesh, leftArmMesh, rightArmMesh]) {
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
  return { fans, bodyMesh, headMesh, leftArmMesh, rightArmMesh, transform };
}

export function animateCrowd(crowd, elapsed, intensity) {
  for (let i = 0; i < crowd.fans.length; i++) {
    const fan = crowd.fans[i];
    const wave = Math.sin(elapsed * (intensity > .55 ? 5.2 : 1.8) + fan.phase);
    const bob = wave * (.055 + intensity * .15);
    crowd.transform.position.set(fan.x, 2 + fan.row * .85 + bob, fan.z);
    crowd.transform.rotation.set(0, 0, 0);
    crowd.transform.updateMatrix();
    crowd.bodyMesh.setMatrixAt(i, crowd.transform.matrix);
    crowd.transform.position.y = 2.26 + fan.row * .85 + bob;
    crowd.transform.updateMatrix();
    crowd.headMesh.setMatrixAt(i, crowd.transform.matrix);
    crowd.transform.position.y = 2.04 + fan.row * .85 + bob;
    crowd.transform.position.x = fan.x - .17;
    crowd.transform.rotation.z = -.25 - Math.max(0, wave) * (1.1 + intensity * .7);
    crowd.transform.updateMatrix();
    crowd.leftArmMesh.setMatrixAt(i, crowd.transform.matrix);
    crowd.transform.position.x = fan.x + .17;
    crowd.transform.rotation.z = .25 + Math.max(0, wave) * (1.1 + intensity * .7);
    crowd.transform.updateMatrix();
    crowd.rightArmMesh.setMatrixAt(i, crowd.transform.matrix);
  }
  for (const mesh of [crowd.bodyMesh, crowd.headMesh, crowd.leftArmMesh, crowd.rightArmMesh]) {
    mesh.instanceMatrix.needsUpdate = true;
  }
}

export function createCrowdAudio() {
  let context = null;
  let gain = null;
  let source = null;
  let filter = null;
  let enabled = true;
  function start() {
    if (!enabled) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!context) {
      context = new AudioContextClass();
      const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * .55;
      source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 520;
      filter.Q.value = .55;
      gain = context.createGain();
      gain.gain.value = .016;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(context.destination);
      source.start();
    }
    if (context.state === 'suspended') context.resume();
  }
  function update(intensity) {
    if (!context || !gain || context.state !== 'running') return;
    const target = enabled ? .014 + Math.max(0, Math.min(1, intensity)) * .13 : 0;
    gain.gain.setTargetAtTime(target, context.currentTime, .18);
    if (enabled && filter) filter.frequency.setTargetAtTime(430 + intensity * 360, context.currentTime, .25);
  }
  function setEnabled(value) {
    enabled = Boolean(value);
    if (!enabled && gain && context?.state === 'running') {
      gain.gain.setTargetAtTime(0, context.currentTime, .08);
    }
    if (enabled) start();
  }
  return { start, update, setEnabled };
}
