import * as THREE from 'three';

/** Szerokość i wysokość płata w metrach oraz gęstość siatki. */
export const FLAG = { w: 1.05, h: 0.7, nu: 18, nv: 6 };
/** Kierunek drzewca pochylonego ku rufie. */
const POLE = new THREE.Vector3(0, 1.55, -0.55).normalize();

/** Czeska flaga jako tkanina: fala biegnie od drzewca, a im słabszy pęd powietrza, tym niżej opada. */
export class Flag {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private phase: number; private slow: number; private flow = 0;
  constructor(map: THREE.Texture | null, seed = 0) {
    this.phase = seed * 2.1; this.slow = seed * 1.3;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(FLAG.w, FLAG.h, FLAG.nu, FLAG.nv), new THREE.MeshStandardMaterial({ map, roughness: 0.85, side: THREE.DoubleSide }));
    this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.update(0, 0);
  }
  /** `speed` 0..1: ułamek pełnej prędkości statku. */
  update(dt: number, speed: number) {
    this.slow += dt;
    // Lekki wiatr wieje zawsze i zmienia się w podmuchach.
    const gust = 0.5 + 0.3 * Math.sin(this.slow * 0.53) + 0.2 * Math.sin(this.slow * 1.27 + 1), aim = Math.min(1, 0.1 + 0.16 * gust + 0.8 * speed);
    this.flow += (aim - this.flow) * (1 - Math.exp(-dt * 1.6));
    const f = this.flow, g = this.mesh.geometry, p = g.getAttribute('position'), step = FLAG.w / FLAG.nu; this.phase += dt * (1.6 + 6.4 * f);
    for (let j = 0; j <= FLAG.nv; j++) {
      const v = j / FLAG.nv; let x = 0, y = POLE.y * FLAG.h * (1 - v), z = POLE.z * FLAG.h * (1 - v);
      for (let i = 0; i <= FLAG.nu; i++) {
        p.setXYZ(j * (FLAG.nu + 1) + i, x, y, z);
        // Każdy odcinek ma stałą długość, zmienia się tylko jego kierunek, więc materiał się nie rozciąga.
        const u = (i + 0.5) / FLAG.nu, grow = Math.min(1, u * 2.2), sag = (1.25 * (1 - f) + 0.1) * (0.55 + 0.45 * Math.min(1, u * 3)) + 0.1 * f * Math.sin(this.phase * 0.7 - u * 4);
        const side = grow * ((0.32 + 0.5 * f) * Math.sin(this.phase - u * 5.6 + v * 0.9) + 0.16 * Math.sin(this.phase * 1.63 - u * 13 - v * 1.7)) + 0.22 * (1 - f) * Math.sin(this.slow * 0.8 + v * 0.5);
        x += step * Math.sin(side); y -= step * Math.cos(side) * Math.sin(sag); z -= step * Math.cos(side) * Math.cos(sag);
      }
    }
    p.needsUpdate = true; g.computeVertexNormals();
  }
}

export function czechFlag(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = 384; c.height = 256; const g = c.getContext('2d')!;
  g.fillStyle = '#f4f3ee'; g.fillRect(0, 0, 384, 128); g.fillStyle = '#d01c27'; g.fillRect(0, 128, 384, 128);
  g.fillStyle = '#16407c'; g.beginPath(); g.moveTo(0, 0); g.lineTo(192, 128); g.lineTo(0, 256); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
