import * as THREE from 'three';
import type { FurnitureItem } from '../../types/floorplan';
import { findCatalogItem } from '../../data/furnitureCatalog';
import { cmToMeters } from './sceneMath';

function mat(color: string | number, roughness = 0.72, metalness = 0.05): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function box(
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x = 0,
  y = h / 2,
  z = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function cyl(
  rTop: number,
  rBottom: number,
  h: number,
  radialSegments: number,
  material: THREE.Material,
  x = 0,
  y = h / 2,
  z = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(rTop, rBottom, h, radialSegments),
    material,
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Fábrica de mini-esculturas low-poly em estilo maquete arquitetônica
 * para os 35 itens de src/data/furnitureCatalog.ts.
 */
export function buildFurnitureMesh(item: FurnitureItem): THREE.Group {
  const group = new THREE.Group();
  const cat = findCatalogItem(item.catalogId);
  const shape = cat?.shape ?? 'small-table';

  const w = cmToMeters(item.widthCm);
  const d = cmToMeters(item.depthCm);
  const h = Math.max(0.05, cmToMeters(item.heightCm));
  const colorHex = item.color ?? cat?.defaultColor ?? '#DED7CB';

  const mainMat = mat(colorHex);
  const woodMat = mat('#A7825A', 0.8);
  const darkMat = mat('#32363A', 0.55, 0.25);
  const whiteMat = mat('#F4F2ED', 0.65);
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#BFE4F2',
    transparent: true,
    opacity: 0.48,
    roughness: 0.15,
    metalness: 0.1,
  });

  switch (shape) {
    case 'bed-single':
    case 'bed-double': {
      // Base de madeira + colchão + cabeceira + travesseiros + coberta
      group.add(box(w, 0.18, d, woodMat, 0, 0.09, 0));
      group.add(box(w - 0.06, 0.22, d - 0.06, whiteMat, 0, 0.29, 0));
      group.add(box(0.08, 0.82, d, woodMat, -w / 2 + 0.04, 0.41, 0));
      // Coberta
      group.add(box(w * 0.66, 0.24, d - 0.03, mainMat, w * 0.16, 0.31, 0));
      // Travesseiros
      if (shape === 'bed-double') {
        group.add(box(0.38, 0.12, d * 0.38, whiteMat, -w / 2 + 0.28, 0.46, -d * 0.22));
        group.add(box(0.38, 0.12, d * 0.38, whiteMat, -w / 2 + 0.28, 0.46, d * 0.22));
      } else {
        group.add(box(0.36, 0.12, d * 0.68, whiteMat, -w / 2 + 0.27, 0.46, 0));
      }
      break;
    }

    case 'wardrobe': {
      group.add(box(w, h, d, mainMat, 0, h / 2, 0));
      // Divisória das portas + puxadores
      group.add(box(0.015, h - 0.08, 0.02, darkMat, 0, h / 2, d / 2 + 0.005));
      group.add(box(0.02, 0.22, 0.03, darkMat, -0.08, h * 0.48, d / 2 + 0.015));
      group.add(box(0.02, 0.22, 0.03, darkMat, 0.08, h * 0.48, d / 2 + 0.015));
      break;
    }

    case 'desk': {
      // Tampo + pernas + monitor gamer + teclado
      group.add(box(w, 0.05, d, mainMat, 0, h - 0.025, 0));
      const lx = w / 2 - 0.05;
      const lz = d / 2 - 0.05;
      group.add(box(0.05, h - 0.05, 0.05, darkMat, -lx, (h - 0.05) / 2, -lz));
      group.add(box(0.05, h - 0.05, 0.05, darkMat, lx, (h - 0.05) / 2, -lz));
      group.add(box(0.05, h - 0.05, 0.05, darkMat, -lx, (h - 0.05) / 2, lz));
      group.add(box(0.05, h - 0.05, 0.05, darkMat, lx, (h - 0.05) / 2, lz));
      // Monitor
      group.add(box(0.08, 0.14, 0.08, darkMat, 0, h + 0.07, -d * 0.28));
      group.add(box(0.62, 0.36, 0.04, darkMat, 0, h + 0.28, -d * 0.28));
      group.add(box(0.56, 0.3, 0.01, mat('#4E94C4', 0.2, 0.2), 0, h + 0.28, -d * 0.255));
      // Teclado
      group.add(box(0.42, 0.02, 0.14, whiteMat, 0, h + 0.01, 0.04));
      break;
    }

    case 'chair': {
      group.add(cyl(0.04, 0.05, 0.42, 8, darkMat, 0, 0.21, 0));
      group.add(cyl(0.24, 0.26, 0.04, 8, darkMat, 0, 0.03, 0));
      group.add(box(w * 0.78, 0.08, d * 0.76, mainMat, 0, 0.45, 0));
      group.add(box(w * 0.72, 0.48, 0.08, mainMat, 0, 0.7, -d * 0.32));
      break;
    }

    case 'nightstand': {
      group.add(box(w, h, d, mainMat, 0, h / 2, 0));
      group.add(box(w * 0.8, 0.02, 0.02, darkMat, 0, h * 0.62, d / 2 + 0.01));
      group.add(box(0.12, 0.02, 0.03, darkMat, 0, h * 0.78, d / 2 + 0.018));
      break;
    }

    case 'sofa-2':
    case 'sofa-3':
    case 'armchair': {
      group.add(box(w, 0.36, d, mainMat, 0, 0.18, 0));
      group.add(box(w, 0.44, 0.18, mainMat, 0, 0.54, -d / 2 + 0.09));
      group.add(box(0.15, 0.34, d, mainMat, -w / 2 + 0.075, 0.44, 0));
      group.add(box(0.15, 0.34, d, mainMat, w / 2 - 0.075, 0.44, 0));
      break;
    }

    case 'sofa-l': {
      // Braço horizontal principal
      group.add(box(w, 0.36, 0.85, mainMat, 0, 0.18, -d / 2 + 0.425));
      group.add(box(w, 0.42, 0.18, mainMat, 0, 0.52, -d / 2 + 0.09));
      // Chaise lateral
      group.add(box(0.85, 0.36, d, mainMat, w / 2 - 0.425, 0.18, 0));
      group.add(box(0.18, 0.42, d, mainMat, w / 2 - 0.09, 0.52, 0));
      break;
    }

    case 'tv-rack': {
      group.add(box(w, h, d, mainMat, 0, h / 2, 0));
      // TV fina em cima
      group.add(box(0.16, 0.1, 0.12, darkMat, 0, h + 0.05, 0));
      group.add(box(Math.min(1.25, w * 0.72), 0.72, 0.04, darkMat, 0, h + 0.44, 0));
      group.add(box(Math.min(1.18, w * 0.67), 0.65, 0.01, mat('#2C4B63', 0.25, 0.3), 0, h + 0.44, 0.022));
      break;
    }

    case 'coffee-table':
    case 'small-table':
    case 'dining-4':
    case 'dining-6':
    case 'garden-table': {
      group.add(box(w, 0.06, d, mainMat, 0, h - 0.03, 0));
      const lx = w / 2 - 0.07;
      const lz = d / 2 - 0.07;
      group.add(box(0.06, h - 0.06, 0.06, woodMat, -lx, (h - 0.06) / 2, -lz));
      group.add(box(0.06, h - 0.06, 0.06, woodMat, lx, (h - 0.06) / 2, -lz));
      group.add(box(0.06, h - 0.06, 0.06, woodMat, -lx, (h - 0.06) / 2, lz));
      group.add(box(0.06, h - 0.06, 0.06, woodMat, lx, (h - 0.06) / 2, lz));
      if (shape === 'dining-4' || shape === 'dining-6' || shape === 'garden-table') {
        const count = shape === 'dining-6' ? 3 : 2;
        for (let i = 0; i < count; i++) {
          const cx = -w / 2 + (w / (count + 1)) * (i + 1);
          group.add(box(0.38, 0.42, 0.36, woodMat, cx, 0.21, -d / 2 - 0.16));
          group.add(box(0.38, 0.42, 0.36, woodMat, cx, 0.21, d / 2 + 0.16));
        }
      }
      break;
    }

    case 'fridge': {
      group.add(box(w, h, d, mainMat, 0, h / 2, 0));
      group.add(box(w - 0.04, 0.02, 0.02, darkMat, 0, h * 0.65, d / 2 + 0.008));
      group.add(box(0.03, 0.35, 0.04, darkMat, -w * 0.34, h * 0.42, d / 2 + 0.025));
      group.add(box(0.03, 0.24, 0.04, darkMat, -w * 0.34, h * 0.82, d / 2 + 0.025));
      break;
    }

    case 'stove': {
      group.add(box(w, h, d, mainMat, 0, h / 2, 0));
      for (const [bx, bz] of [
        [-w * 0.22, -d * 0.22],
        [w * 0.22, -d * 0.22],
        [-w * 0.22, d * 0.22],
        [w * 0.22, d * 0.22],
      ]) {
        group.add(cyl(0.08, 0.09, 0.03, 12, darkMat, bx, h + 0.015, bz));
      }
      group.add(box(w * 0.78, 0.36, 0.03, darkMat, 0, h * 0.42, d / 2 + 0.012));
      break;
    }

    case 'sink-counter':
    case 'kitchen-island':
    case 'bath-sink': {
      group.add(box(w, h, d, mainMat, 0, h / 2, 0));
      if (shape !== 'kitchen-island') {
        const bw = Math.min(0.55, w * 0.42);
        const bd = Math.min(0.4, d * 0.62);
        group.add(box(bw, 0.03, bd, glassMat, 0, h + 0.01, 0));
        group.add(cyl(0.02, 0.025, 0.22, 8, darkMat, 0, h + 0.11, -d * 0.3));
      }
      break;
    }

    case 'washer': {
      group.add(box(w, h, d, mainMat, 0, h / 2, 0));
      const visor = cyl(0.18, 0.18, 0.04, 14, glassMat, 0, h * 0.46, d / 2 + 0.015);
      visor.rotation.x = Math.PI / 2;
      group.add(visor);
      group.add(box(w - 0.08, 0.08, 0.02, darkMat, 0, h * 0.88, d / 2 + 0.01));
      break;
    }

    case 'toilet': {
      group.add(box(w * 0.9, 0.72, 0.22, whiteMat, 0, 0.36, -d / 2 + 0.11));
      group.add(cyl(w * 0.44, w * 0.34, 0.4, 12, whiteMat, 0, 0.2, 0.1));
      break;
    }

    case 'shower': {
      group.add(box(w, 0.06, d, whiteMat, 0, 0.03, 0));
      group.add(box(w, h * 0.92, 0.03, glassMat, 0, h * 0.48, d / 2 - 0.02));
      group.add(box(0.03, h * 0.92, d, glassMat, w / 2 - 0.02, h * 0.48, 0));
      group.add(cyl(0.06, 0.06, 0.04, 10, darkMat, -w * 0.3, h * 0.92, -d * 0.3));
      break;
    }

    case 'bathtub': {
      group.add(box(w, h, d, whiteMat, 0, h / 2, 0));
      group.add(box(w - 0.16, 0.04, d - 0.16, glassMat, 0, h - 0.06, 0));
      break;
    }

    case 'pool': {
      // Borda clara + lâmina de água azul translúcida + degraus
      group.add(box(w, 0.08, d, mat('#E6E1D6', 0.85), 0, 0.04, 0));
      const waterMat = new THREE.MeshStandardMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.82,
        roughness: 0.12,
        metalness: 0.12,
      });
      group.add(box(w - 0.28, 0.05, d - 0.28, waterMat, 0, 0.065, 0));
      // Degraus no canto
      group.add(box(0.45, 0.1, 0.2, mat('#D8F0FA'), w / 2 - 0.45, 0.06, -d / 2 + 0.32));
      group.add(box(0.45, 0.1, 0.2, mat('#D8F0FA'), w / 2 - 0.45, 0.04, -d / 2 + 0.54));
      break;
    }

    case 'lounger': {
      group.add(box(w, 0.12, d, mainMat, 0, 0.24, 0));
      const back = box(0.58, 0.08, d, mainMat, -w / 2 + 0.25, 0.44, 0);
      back.rotation.z = 0.48;
      group.add(back);
      group.add(box(0.06, 0.2, d - 0.08, woodMat, -w * 0.35, 0.1, 0));
      group.add(box(0.06, 0.2, d - 0.08, woodMat, w * 0.35, 0.1, 0));
      break;
    }

    case 'bbq': {
      // Base de tijolinho/terracota + grelha + chaminé
      group.add(box(w, 0.92, d, mainMat, 0, 0.46, 0));
      group.add(box(w * 0.72, 0.12, d * 0.65, darkMat, 0, 0.96, 0));
      group.add(box(w * 0.62, 1.05, d * 0.58, mainMat, 0, 1.48, -d * 0.08));
      break;
    }

    case 'tree': {
      // Tronco + copa low-poly em camadas
      const r = Math.min(w, d) / 2;
      group.add(cyl(r * 0.14, r * 0.2, h * 0.48, 8, mat('#7A5638'), 0, h * 0.24, 0));
      group.add(cyl(0, r * 0.92, h * 0.58, 7, mainMat, 0, h * 0.65, 0));
      const top = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r * 0.58, 0),
        mat(colorHex, 0.85),
      );
      top.position.set(0, h * 0.74, 0);
      top.castShadow = true;
      group.add(top);
      break;
    }

    case 'bush': {
      const r = Math.min(w, d) / 2;
      const crown = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r * 0.82, 0),
        mainMat,
      );
      crown.scale.set(1, 0.72, 1);
      crown.position.set(0, r * 0.52, 0);
      crown.castShadow = true;
      crown.receiveShadow = true;
      group.add(crown);
      break;
    }

    case 'planter': {
      group.add(box(w, h, d, mat('#A5886D', 0.88), 0, h / 2, 0));
      group.add(box(w - 0.12, 0.08, d - 0.12, mat('#5D9460', 0.9), 0, h + 0.01, 0));
      for (const px of [-w * 0.28, 0, w * 0.28]) {
        const plant = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), mainMat);
        plant.position.set(px, h + 0.16, 0);
        plant.castShadow = true;
        group.add(plant);
      }
      break;
    }

    case 'car': {
      // Rodas + carroceria + cabine/vidros estilizados
      const wheelMat = darkMat;
      for (const [wx, wz] of [
        [-w * 0.3, -d * 0.44],
        [w * 0.3, -d * 0.44],
        [-w * 0.3, d * 0.44],
        [w * 0.3, d * 0.44],
      ]) {
        const wheel = cyl(0.32, 0.32, 0.24, 12, wheelMat, wx, 0.32, wz);
        wheel.rotation.x = Math.PI / 2;
        group.add(wheel);
      }
      group.add(box(w, 0.56, d * 0.9, mainMat, 0, 0.56, 0));
      group.add(box(w * 0.52, 0.52, d * 0.82, glassMat, -w * 0.04, 1.08, 0));
      group.add(box(w * 0.42, 0.08, d * 0.8, mainMat, -w * 0.04, 1.35, 0));
      break;
    }

    case 'bed-bunk': {
      group.add(box(w, 0.16, d, woodMat, 0, 0.18, 0));
      group.add(box(w - 0.08, 0.18, d - 0.08, whiteMat, 0, 0.34, 0));
      if (cat?.variant !== 'crib' && cat?.variant !== 'hammock') {
        group.add(box(w, 0.14, d, mainMat, 0, h - 0.36, 0));
        group.add(box(w - 0.08, 0.16, d - 0.08, whiteMat, 0, h - 0.22, 0));
      }
      for (const [px, pz] of [[-w / 2 + 0.05, -d / 2 + 0.05], [w / 2 - 0.05, -d / 2 + 0.05], [-w / 2 + 0.05, d / 2 - 0.05], [w / 2 - 0.05, d / 2 - 0.05]]) {
        group.add(box(0.06, h, 0.06, woodMat, px, h / 2, pz));
      }
      break;
    }

    case 'pool-round': {
      const r = Math.min(w, d) / 2;
      group.add(cyl(r, r, Math.max(0.18, h), 20, mat('#EAE6DF', 0.8), 0, Math.max(0.09, h / 2), 0));
      group.add(cyl(Math.max(0.2, r - 0.14), Math.max(0.2, r - 0.14), Math.max(0.2, h + 0.01), 20, mat(colorHex, 0.18, 0.1), 0, Math.max(0.1, h / 2) + 0.01, 0));
      break;
    }

    case 'person': {
      // Bonequinho low-poly em escala humana real
      group.add(cyl(w * 0.28, w * 0.32, h * 0.45, 8, darkMat, 0, h * 0.225, 0));
      group.add(cyl(w * 0.36, w * 0.3, h * 0.36, 10, mainMat, 0, h * 0.62, 0));
      const head = new THREE.Mesh(new THREE.SphereGeometry(Math.min(0.16, h * 0.11), 10, 8), mat('#F1CBA9', 0.72));
      head.position.set(0, h * 0.89, 0);
      head.castShadow = true;
      group.add(head);
      break;
    }

    case 'pet': {
      if (cat?.variant === 'house') {
        group.add(box(w, h * 0.6, d, woodMat, 0, h * 0.3, 0));
        group.add(box(w + 0.1, h * 0.2, d + 0.1, mainMat, 0, h * 0.72, 0));
      } else if (cat?.variant === 'aquarium') {
        group.add(box(w, h * 0.45, d, woodMat, 0, h * 0.225, 0));
        group.add(box(w - 0.04, h * 0.5, d - 0.04, glassMat, 0, h * 0.7, 0));
      } else {
        group.add(box(w * 0.75, h * 0.48, d * 0.8, mainMat, 0, h * 0.42, 0));
        group.add(box(w * 0.28, h * 0.36, d * 0.55, mainMat, w * 0.38, h * 0.68, 0));
      }
      break;
    }

    case 'moto':
    case 'boat': {
      group.add(box(w, h * 0.45, d, mainMat, 0, h * 0.32, 0));
      group.add(box(w * 0.35, h * 0.42, d * 0.65, glassMat, 0, h * 0.72, 0));
      break;
    }

    case 'rug': {
      if (cat?.variant === 'round') {
        const r = Math.min(w, d) / 2;
        group.add(cyl(r, r, 0.025, 24, mainMat, 0, 0.013, 0));
      } else {
        group.add(box(w, 0.025, d, mainMat, 0, 0.013, 0));
      }
      break;
    }

    case 'pergola': {
      // 4 pilares + cobertura de ripas/vidro
      const px = w / 2 - 0.08;
      const pz = d / 2 - 0.08;
      for (const [x, z] of [[-px, -pz], [px, -pz], [-px, pz], [px, pz]]) {
        group.add(box(0.12, h, 0.12, woodMat, x, h / 2, z));
      }
      if (cat?.variant === 'glass' || cat?.variant === 'carport' || cat?.variant === 'awning') {
        group.add(box(w, 0.08, d, cat?.variant === 'glass' ? glassMat : mainMat, 0, h - 0.04, 0));
      } else {
        for (let i = 0; i < 7; i++) {
          const sx = -w / 2 + ((i + 0.5) * w) / 7;
          group.add(box(0.08, 0.1, d, mainMat, sx, h - 0.05, 0));
        }
      }
      break;
    }

    case 'roof-detail': {
      if (cat?.variant === 'tank' || cat?.variant === 'dish') {
        const r = Math.min(w, d) / 2;
        group.add(cyl(r, r * 0.92, h, 18, mainMat, 0, h / 2, 0));
      } else if (cat?.variant === 'skylight') {
        group.add(box(w, h, d, glassMat, 0, h / 2, 0));
      } else {
        group.add(box(w, h, d, mainMat, 0, h / 2, 0));
      }
      break;
    }

    case 'fountain': {
      const r = Math.min(w, d) / 2;
      if (cat?.variant === 'umbrella') {
        group.add(cyl(0.04, 0.05, h, 8, darkMat, 0, h / 2, 0));
        group.add(cyl(0.05, r, 0.42, 12, mainMat, 0, h - 0.18, 0));
      } else {
        group.add(cyl(r, r * 0.92, h * 0.45, 16, mainMat, 0, h * 0.22, 0));
      }
      break;
    }

    default: {
      group.add(box(w, h, d, mainMat, 0, h / 2, 0));
      break;
    }
  }

  group.rotation.y = (-item.rotationDeg * Math.PI) / 180;
  return group;
}
