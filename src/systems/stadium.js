export function addStadiumDetails(THREE, scene, materialFactory) {
  // Upper-tier roof fascia and structural supports add depth behind the animated supporters.
  for (const side of [-1, 1]) {
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(74, .65, .8), materialFactory(0x101f2a));
    fascia.position.set(0, 8.2, side * 35.1);
    scene.add(fascia);
    for (let x = -32; x <= 32; x += 16) {
      const support = new THREE.Mesh(new THREE.CylinderGeometry(.12, .18, 7.5, 8), materialFactory(0x344b58));
      support.position.set(x, 4.3, side * 34.5);
      scene.add(support);
    }
  }
}
