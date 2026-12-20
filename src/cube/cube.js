import * as THREE from 'three';

const COLORS = {
  right: 0xe8413a, left: 0xff8a32, top: 0xf4f5f7,
  bottom: 0xf5d547, front: 0x35b875, back: 0x3478e5, inner: 0x171b24
};

export class RubiksCube {
  constructor(scene) {
    this.scene = scene;
    this.cubieSize = 0.96;
    this.spacing = 1;
    this.cubies = [];
    this.geometry = new THREE.BoxGeometry(this.cubieSize, this.cubieSize, this.cubieSize);

    this.materials = {
      right: new THREE.MeshStandardMaterial({ color: COLORS.right, roughness: 0.42 }),
      left: new THREE.MeshStandardMaterial({ color: COLORS.left, roughness: 0.42 }),
      top: new THREE.MeshStandardMaterial({ color: COLORS.top, roughness: 0.42 }),
      bottom: new THREE.MeshStandardMaterial({ color: COLORS.bottom, roughness: 0.42 }),
      front: new THREE.MeshStandardMaterial({ color: COLORS.front, roughness: 0.42 }),
      back: new THREE.MeshStandardMaterial({ color: COLORS.back, roughness: 0.42 }),
      inner: new THREE.MeshStandardMaterial({ color: COLORS.inner, roughness: 0.6 })
    };
    this.createCube();
  }

  createMaterials(x, y, z) {
    return [
      x === 1 ? this.materials.right : this.materials.inner,
      x === -1 ? this.materials.left : this.materials.inner,
      y === 1 ? this.materials.top : this.materials.inner,
      y === -1 ? this.materials.bottom : this.materials.inner,
      z === 1 ? this.materials.front : this.materials.inner,
      z === -1 ? this.materials.back : this.materials.inner
    ];
  }

  createCube() {
    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          const cubie = new THREE.Mesh(this.geometry, this.createMaterials(x, y, z));
          cubie.position.set(x * this.spacing, y * this.spacing, z * this.spacing);
          cubie.castShadow = true;
          cubie.receiveShadow = true;
          cubie.userData.position = { x, y, z };
          this.cubies.push(cubie);
          this.scene.add(cubie);
        }
      }
    }
  }

  dispose() {
    this.geometry.dispose();
    Object.values(this.materials).forEach((material) => material.dispose());
  }
}