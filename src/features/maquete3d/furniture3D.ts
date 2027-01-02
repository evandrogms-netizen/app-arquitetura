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
  const h = Math.max(0.03, cmToMeters(item.heightCm));
  const colorHex = item.color ?? cat?.defaultColor ?? '#DED7CB';

  let mainMat: THREE.MeshStandardMaterial | null = null;
  let woodMat: THREE.MeshStandardMaterial | null = null;
  let darkMat: THREE.MeshStandardMaterial | null = null;
  let whiteMat: THREE.MeshStandardMaterial | null = null;
  let glassMat: THREE.MeshStandardMaterial | null = null;

  const getMainMat = () => (mainMat ??= mat(colorHex));
  const getWoodMat = () => (woodMat ??= mat('#A7825A', 0.8));
  const getDarkMat = () => (darkMat ??= mat('#32363A', 0.55, 0.25));
  const getWhiteMat = () => (whiteMat ??= mat('#F4F2ED', 0.65));
  const getGlassMat = () =>
    (glassMat ??= new THREE.MeshStandardMaterial({
      color: '#BFE4F2',
      transparent: true,
      opacity: 0.48,
      roughness: 0.15,
      metalness: 0.1,
    }));

  switch (shape) {
    case 'bed-single':
    case 'bed-double': {
      // Base de madeira + colchão + cabeceira + travesseiros + coberta
      group.add(box(w, 0.18, d, getWoodMat(), 0, 0.09, 0));
      group.add(box(w - 0.06, 0.22, d - 0.06, getWhiteMat(), 0, 0.29, 0));
      group.add(box(0.08, 0.82, d, getWoodMat(), -w / 2 + 0.04, 0.41, 0));
      // Coberta
      group.add(box(w * 0.66, 0.24, d - 0.03, getMainMat(), w * 0.16, 0.31, 0));
      // Travesseiros
      if (shape === 'bed-double') {
        group.add(box(0.38, 0.12, d * 0.38, getWhiteMat(), -w / 2 + 0.28, 0.46, -d * 0.22));
        group.add(box(0.38, 0.12, d * 0.38, getWhiteMat(), -w / 2 + 0.28, 0.46, d * 0.22));
      } else {
        group.add(box(0.36, 0.12, d * 0.68, getWhiteMat(), -w / 2 + 0.27, 0.46, 0));
      }
      break;
    }

    case 'wardrobe': {
      group.add(box(w, h, d, getMainMat(), 0, h / 2, 0));
      // Divisória das portas + puxadores
      group.add(box(0.015, h - 0.08, 0.02, getDarkMat(), 0, h / 2, d / 2 + 0.005));
      group.add(box(0.02, 0.22, 0.03, getDarkMat(), -0.08, h * 0.48, d / 2 + 0.015));
      group.add(box(0.02, 0.22, 0.03, getDarkMat(), 0.08, h * 0.48, d / 2 + 0.015));
      break;
    }

    case 'desk': {
      // Tampo + pernas + monitor gamer + teclado
      group.add(box(w, 0.05, d, getMainMat(), 0, h - 0.025, 0));
      const lx = w / 2 - 0.05;
      const lz = d / 2 - 0.05;
      group.add(box(0.05, h - 0.05, 0.05, getDarkMat(), -lx, (h - 0.05) / 2, -lz));
      group.add(box(0.05, h - 0.05, 0.05, getDarkMat(), lx, (h - 0.05) / 2, -lz));
      group.add(box(0.05, h - 0.05, 0.05, getDarkMat(), -lx, (h - 0.05) / 2, lz));
      group.add(box(0.05, h - 0.05, 0.05, getDarkMat(), lx, (h - 0.05) / 2, lz));
      // Monitor
      group.add(box(0.08, 0.14, 0.08, getDarkMat(), 0, h + 0.07, -d * 0.28));
      group.add(box(0.62, 0.36, 0.04, getDarkMat(), 0, h + 0.28, -d * 0.28));
      group.add(box(0.56, 0.3, 0.01, mat('#4E94C4', 0.2, 0.2), 0, h + 0.28, -d * 0.255));
      // Teclado
      group.add(box(0.42, 0.02, 0.14, getWhiteMat(), 0, h + 0.01, 0.04));
      break;
    }

    case 'chair': {
      group.add(cyl(0.04, 0.05, 0.42, 8, getDarkMat(), 0, 0.21, 0));
      group.add(cyl(0.24, 0.26, 0.04, 8, getDarkMat(), 0, 0.03, 0));
      group.add(box(w * 0.78, 0.08, d * 0.76, getMainMat(), 0, 0.45, 0));
      group.add(box(w * 0.72, 0.48, 0.08, getMainMat(), 0, 0.7, -d * 0.32));
      break;
    }

    case 'nightstand': {
      group.add(box(w, h, d, getMainMat(), 0, h / 2, 0));
      group.add(box(w * 0.8, 0.02, 0.02, getDarkMat(), 0, h * 0.62, d / 2 + 0.01));
      group.add(box(0.12, 0.02, 0.03, getDarkMat(), 0, h * 0.78, d / 2 + 0.018));
      break;
    }

    case 'sofa-2':
    case 'sofa-3':
    case 'armchair': {
      group.add(box(w, 0.36, d, getMainMat(), 0, 0.18, 0));
      group.add(box(w, 0.44, 0.18, getMainMat(), 0, 0.54, -d / 2 + 0.09));
      group.add(box(0.15, 0.34, d, getMainMat(), -w / 2 + 0.075, 0.44, 0));
      group.add(box(0.15, 0.34, d, getMainMat(), w / 2 - 0.075, 0.44, 0));
      break;
    }

    case 'sofa-l': {
      // Braço horizontal principal
      group.add(box(w, 0.36, 0.85, getMainMat(), 0, 0.18, -d / 2 + 0.425));
      group.add(box(w, 0.42, 0.18, getMainMat(), 0, 0.52, -d / 2 + 0.09));
      // Chaise lateral
      group.add(box(0.85, 0.36, d, getMainMat(), w / 2 - 0.425, 0.18, 0));
      group.add(box(0.18, 0.42, d, getMainMat(), w / 2 - 0.09, 0.52, 0));
      break;
    }

    case 'tv-rack': {
      group.add(box(w, h, d, getMainMat(), 0, h / 2, 0));
      // TV fina em cima
      group.add(box(0.16, 0.1, 0.12, getDarkMat(), 0, h + 0.05, 0));
      group.add(box(Math.min(1.25, w * 0.72), 0.72, 0.04, getDarkMat(), 0, h + 0.44, 0));
      group.add(box(Math.min(1.18, w * 0.67), 0.65, 0.01, mat('#2C4B63', 0.25, 0.3), 0, h + 0.44, 0.022));
      break;
    }

    case 'coffee-table':
    case 'small-table':
    case 'dining-4':
    case 'dining-6':
    case 'garden-table': {
      group.add(box(w, 0.06, d, getMainMat(), 0, h - 0.03, 0));
      const lx = w / 2 - 0.07;
      const lz = d / 2 - 0.07;
      group.add(box(0.06, h - 0.06, 0.06, getWoodMat(), -lx, (h - 0.06) / 2, -lz));
      group.add(box(0.06, h - 0.06, 0.06, getWoodMat(), lx, (h - 0.06) / 2, -lz));
      group.add(box(0.06, h - 0.06, 0.06, getWoodMat(), -lx, (h - 0.06) / 2, lz));
      group.add(box(0.06, h - 0.06, 0.06, getWoodMat(), lx, (h - 0.06) / 2, lz));
      if (shape === 'dining-4' || shape === 'dining-6' || shape === 'garden-table') {
        const count = shape === 'dining-6' ? 3 : 2;
        for (let i = 0; i < count; i++) {
          const cx = -w / 2 + (w / (count + 1)) * (i + 1);
          group.add(box(0.38, 0.42, 0.36, getWoodMat(), cx, 0.21, -d / 2 - 0.16));
          group.add(box(0.38, 0.42, 0.36, getWoodMat(), cx, 0.21, d / 2 + 0.16));
        }
      }
      break;
    }

    case 'instrument': {
      if (cat?.variant === 'drums') {
        const r = Math.min(w, d) * 0.24;
        const bass = cyl(r, r, d * 0.34, 14, getMainMat(), 0, r + 0.04, 0);
        bass.rotation.x = Math.PI / 2;
        group.add(bass);
        group.add(cyl(r * 0.58, r * 0.58, 0.14, 12, getWhiteMat(), -w * 0.28, h * 0.58, d * 0.16));
        group.add(cyl(r * 0.52, r * 0.52, 0.16, 12, getWhiteMat(), w * 0.26, h * 0.56, d * 0.12));
        group.add(cyl(0.02, 0.025, h * 0.85, 6, getDarkMat(), -w * 0.34, h * 0.425, -d * 0.2));
        group.add(cyl(0.22, 0.22, 0.018, 12, mat('#D9B45A', 0.32, 0.65), -w * 0.34, h * 0.86, -d * 0.2));
      } else if (cat?.variant === 'keyboard') {
        group.add(box(w, 0.09, d * 0.82, getMainMat(), 0, h - 0.045, 0));
        group.add(box(w * 0.88, 0.02, d * 0.36, getWhiteMat(), 0, h + 0.005, d * 0.18));
        group.add(box(0.05, h - 0.09, d * 0.68, getDarkMat(), -w * 0.36, (h - 0.09) / 2, 0));
        group.add(box(0.05, h - 0.09, d * 0.68, getDarkMat(), w * 0.36, (h - 0.09) / 2, 0));
      } else if (cat?.variant === 'guitar') {
        // Amplificador compacto + guitarra apoiada
        group.add(box(w * 0.62, h * 0.46, d * 0.55, getDarkMat(), -w * 0.14, h * 0.23, 0));
        group.add(box(w * 0.24, h * 0.42, 0.06, getMainMat(), w * 0.26, h * 0.28, 0));
        group.add(box(0.06, h * 0.48, 0.04, getWoodMat(), w * 0.26, h * 0.72, 0));
      } else {
        // Piano vertical ou de cauda
        group.add(box(w, h * 0.62, d * 0.52, getMainMat(), 0, h * 0.69, -d * 0.22));
        group.add(box(w * 0.96, 0.12, d * 0.56, getMainMat(), 0, h * 0.64, d * 0.16));
        group.add(box(w * 0.86, 0.03, d * 0.26, getWhiteMat(), 0, h * 0.71, d * 0.26));
        const legH = h * 0.6;
        group.add(box(0.07, legH, 0.07, getDarkMat(), -w * 0.42, legH / 2, d * 0.34));
        group.add(box(0.07, legH, 0.07, getDarkMat(), w * 0.42, legH / 2, d * 0.34));
        group.add(box(w * 0.9, legH, 0.08, getMainMat(), 0, legH / 2, -d * 0.4));
      }
      break;
    }

    case 'game-table': {
      if (cat?.variant === 'trampoline') {
        const r = Math.min(w, d) / 2;
        const deckY = Math.min(0.45, h * 0.35);
        group.add(cyl(r, r, 0.07, 18, getMainMat(), 0, deckY, 0));
        group.add(cyl(r * 0.84, r * 0.84, 0.08, 18, getDarkMat(), 0, deckY + 0.005, 0));
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2 + Math.PI / 4;
          group.add(cyl(0.03, 0.03, h, 6, getDarkMat(), Math.cos(a) * r * 0.92, h / 2, Math.sin(a) * r * 0.92));
        }
      } else if (cat?.variant === 'rack') {
        // Varal de chão compacto
        const legH = h * 0.9;
        group.add(box(0.04, legH, d * 0.82, getDarkMat(), -w * 0.36, legH / 2, 0));
        group.add(box(0.04, legH, d * 0.82, getDarkMat(), w * 0.36, legH / 2, 0));
        group.add(box(w, 0.03, d * 0.88, getMainMat(), 0, legH, 0));
      } else {
        // Mesa de sinuca, ping-pong ou pebolim (tampo fino + moldura + 4 pernas)
        const topY = Math.min(h, 0.82);
        group.add(box(w, 0.09, d, getWoodMat(), 0, topY - 0.05, 0));
        group.add(box(w - 0.1, 0.03, d - 0.1, getMainMat(), 0, topY + 0.005, 0));
        if (cat?.variant === 'pingpong') {
          group.add(box(0.02, 0.14, d + 0.04, getWhiteMat(), 0, topY + 0.08, 0));
        }
        const lx = w / 2 - 0.09;
        const lz = d / 2 - 0.09;
        const legH = topY - 0.09;
        group.add(box(0.07, legH, 0.07, getDarkMat(), -lx, legH / 2, -lz));
        group.add(box(0.07, legH, 0.07, getDarkMat(), lx, legH / 2, -lz));
        group.add(box(0.07, legH, 0.07, getDarkMat(), -lx, legH / 2, lz));
        group.add(box(0.07, legH, 0.07, getDarkMat(), lx, legH / 2, lz));
      }
      break;
    }

    case 'fridge': {
      group.add(box(w, h, d, getMainMat(), 0, h / 2, 0));
      group.add(box(w - 0.04, 0.02, 0.02, getDarkMat(), 0, h * 0.65, d / 2 + 0.008));
      group.add(box(0.03, 0.35, 0.04, getDarkMat(), -w * 0.34, h * 0.42, d / 2 + 0.025));
      group.add(box(0.03, 0.24, 0.04, getDarkMat(), -w * 0.34, h * 0.82, d / 2 + 0.025));
      break;
    }

    case 'stove': {
      group.add(box(w, h, d, getMainMat(), 0, h / 2, 0));
      for (const [bx, bz] of [
        [-w * 0.22, -d * 0.22],
        [w * 0.22, -d * 0.22],
        [-w * 0.22, d * 0.22],
        [w * 0.22, d * 0.22],
      ]) {
        group.add(cyl(0.08, 0.09, 0.03, 12, getDarkMat(), bx, h + 0.015, bz));
      }
      group.add(box(w * 0.78, 0.36, 0.03, getDarkMat(), 0, h * 0.42, d / 2 + 0.012));
      break;
    }

    case 'sink-counter':
    case 'kitchen-island':
    case 'bath-sink': {
      group.add(box(w, h, d, getMainMat(), 0, h / 2, 0));
      if (shape !== 'kitchen-island') {
        const bw = Math.min(0.55, w * 0.42);
        const bd = Math.min(0.4, d * 0.62);
        group.add(box(bw, 0.03, bd, getGlassMat(), 0, h + 0.01, 0));
        group.add(cyl(0.02, 0.025, 0.22, 8, getDarkMat(), 0, h + 0.11, -d * 0.3));
      }
      break;
    }

    case 'washer': {
      group.add(box(w, h, d, getMainMat(), 0, h / 2, 0));
      const visor = cyl(0.18, 0.18, 0.04, 14, getGlassMat(), 0, h * 0.46, d / 2 + 0.015);
      visor.rotation.x = Math.PI / 2;
      group.add(visor);
      group.add(box(w - 0.08, 0.08, 0.02, getDarkMat(), 0, h * 0.88, d / 2 + 0.01));
      break;
    }

    case 'appliance': {
      if (cat?.variant === 'hood') {
        // Coifa com duto superior e campânula
        group.add(box(w, h * 0.26, d, getMainMat(), 0, h * 0.13, 0));
        group.add(box(w * 0.36, h * 0.74, d * 0.48, getMainMat(), 0, h * 0.63, 0));
      } else if (cat?.variant === 'charger') {
        // Totem de carregador elétrico
        group.add(box(w * 0.65, h, d * 0.6, getMainMat(), 0, h / 2, 0));
        group.add(box(w * 0.45, h * 0.24, 0.02, getGlassMat(), 0, h * 0.72, d * 0.31));
      } else {
        // Eletrodoméstico / equipamento com painel frontal escuro
        group.add(box(w, h, d, getMainMat(), 0, h / 2, 0));
        group.add(box(w * 0.68, h * 0.54, 0.02, getDarkMat(), 0, h * 0.54, d / 2 + 0.008));
        group.add(box(w * 0.16, h * 0.14, 0.025, getWhiteMat(), w * 0.28, h * 0.78, d / 2 + 0.01));
      }
      break;
    }

    case 'toilet': {
      group.add(box(w * 0.9, 0.72, 0.22, getWhiteMat(), 0, 0.36, -d / 2 + 0.11));
      group.add(cyl(w * 0.44, w * 0.34, 0.4, 12, getWhiteMat(), 0, 0.2, 0.1));
      break;
    }

    case 'shower': {
      group.add(box(w, 0.06, d, getWhiteMat(), 0, 0.03, 0));
      group.add(box(w, h * 0.92, 0.03, getGlassMat(), 0, h * 0.48, d / 2 - 0.02));
      group.add(box(0.03, h * 0.92, d, getGlassMat(), w / 2 - 0.02, h * 0.48, 0));
      group.add(cyl(0.06, 0.06, 0.04, 10, getDarkMat(), -w * 0.3, h * 0.92, -d * 0.3));
      break;
    }

    case 'bathtub': {
      group.add(box(w, h, d, getWhiteMat(), 0, h / 2, 0));
      group.add(box(w - 0.16, 0.04, d - 0.16, getGlassMat(), 0, h - 0.06, 0));
      break;
    }

    case 'bath-rug': {
      // Tapete fino de banheiro (+ banquinho de madeira se altura > 12 cm)
      group.add(box(w, 0.024, d, getMainMat(), 0, 0.012, 0));
      if (h > 0.12) {
        const sw = w * 0.68;
        const sd = d * 0.72;
        group.add(box(sw, 0.045, sd, getWoodMat(), 0, h - 0.022, 0));
        const lx = sw / 2 - 0.04;
        const lz = sd / 2 - 0.04;
        const legH = h - 0.045;
        group.add(box(0.04, legH, 0.04, getWoodMat(), -lx, legH / 2, -lz));
        group.add(box(0.04, legH, 0.04, getWoodMat(), lx, legH / 2, -lz));
        group.add(box(0.04, legH, 0.04, getWoodMat(), -lx, legH / 2, lz));
        group.add(box(0.04, legH, 0.04, getWoodMat(), lx, legH / 2, lz));
      }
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
      const stepMat = mat('#D8F0FA');
      group.add(box(0.45, 0.1, 0.2, stepMat, w / 2 - 0.45, 0.06, -d / 2 + 0.32));
      group.add(box(0.45, 0.1, 0.2, stepMat, w / 2 - 0.45, 0.04, -d / 2 + 0.54));
      break;
    }

    case 'lounger': {
      group.add(box(w, 0.12, d, getMainMat(), 0, 0.24, 0));
      const back = box(0.58, 0.08, d, getMainMat(), -w / 2 + 0.25, 0.44, 0);
      back.rotation.z = 0.48;
      group.add(back);
      group.add(box(0.06, 0.2, d - 0.08, getWoodMat(), -w * 0.35, 0.1, 0));
      group.add(box(0.06, 0.2, d - 0.08, getWoodMat(), w * 0.35, 0.1, 0));
      break;
    }

    case 'bbq': {
      // Base de tijolinho/terracota + grelha + chaminé
      group.add(box(w, 0.92, d, getMainMat(), 0, 0.46, 0));
      group.add(box(w * 0.72, 0.12, d * 0.65, getDarkMat(), 0, 0.96, 0));
      group.add(box(w * 0.62, 1.05, d * 0.58, getMainMat(), 0, 1.48, -d * 0.08));
      break;
    }

    case 'gym': {
      if (cat?.variant === 'bike') {
        group.add(box(w * 0.85, 0.08, d * 0.7, getDarkMat(), 0, 0.04, 0));
        group.add(cyl(0.2, 0.2, 0.08, 12, getMainMat(), w * 0.22, 0.28, 0));
        group.add(box(0.08, h * 0.55, 0.08, getDarkMat(), -w * 0.22, h * 0.32, 0));
        group.add(box(0.22, 0.06, 0.18, getMainMat(), -w * 0.22, h * 0.62, 0));
        group.add(box(0.08, h * 0.72, 0.08, getDarkMat(), w * 0.24, h * 0.4, 0));
        group.add(box(0.12, 0.06, d * 0.65, getDarkMat(), w * 0.24, h * 0.8, 0));
      } else if (cat?.variant === 'weights') {
        group.add(box(w * 0.82, 0.09, d * 0.56, getMainMat(), 0, h * 0.84, 0));
        group.add(box(0.06, h * 0.8, 0.06, getDarkMat(), -w * 0.32, h * 0.4, 0));
        group.add(box(0.06, h * 0.8, 0.06, getDarkMat(), w * 0.32, h * 0.4, 0));
        group.add(cyl(0.11, 0.11, 0.05, 10, getDarkMat(), -w * 0.35, 0.14, d * 0.32));
        group.add(cyl(0.11, 0.11, 0.05, 10, getDarkMat(), w * 0.35, 0.14, d * 0.32));
      } else {
        // Esteira
        group.add(box(w, 0.12, d * 0.86, getDarkMat(), 0, 0.06, 0));
        group.add(box(0.08, h * 0.88, 0.07, getMainMat(), w * 0.4, h * 0.44, -d * 0.34));
        group.add(box(0.08, h * 0.88, 0.07, getMainMat(), w * 0.4, h * 0.44, d * 0.34));
        group.add(box(0.28, 0.12, d * 0.82, getDarkMat(), w * 0.36, h * 0.9, 0));
      }
      break;
    }

    case 'sports': {
      if (cat?.variant === 'basket') {
        group.add(box(w * 0.72, 0.14, d * 0.75, getDarkMat(), 0, 0.07, -d * 0.1));
        group.add(cyl(0.045, 0.055, h * 0.85, 8, getDarkMat(), 0, h * 0.425, -d * 0.18));
        group.add(box(w * 0.92, 0.72, 0.05, getWhiteMat(), 0, h * 0.86, 0.04));
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.022, 6, 14), getMainMat());
        rim.rotation.x = Math.PI / 2;
        rim.position.set(0, h * 0.79, 0.28);
        rim.castShadow = true;
        group.add(rim);
      } else if (cat?.variant === 'net') {
        group.add(cyl(0.04, 0.045, h, 8, getDarkMat(), -w / 2 + 0.04, h / 2, 0));
        group.add(cyl(0.04, 0.045, h, 8, getDarkMat(), w / 2 - 0.04, h / 2, 0));
        group.add(box(w - 0.08, h * 0.42, 0.02, getGlassMat(), 0, h * 0.74, 0));
        group.add(box(w - 0.08, 0.05, 0.03, getWhiteMat(), 0, h * 0.95, 0));
      } else {
        // Trave aberta do gol (postes + travessão + base traseira)
        const postR = 0.04;
        group.add(cyl(postR, postR, h, 8, getMainMat(), -w / 2 + postR, h / 2, d / 2 - postR));
        group.add(cyl(postR, postR, h, 8, getMainMat(), w / 2 - postR, h / 2, d / 2 - postR));
        group.add(box(w, postR * 2, postR * 2, getMainMat(), 0, h - postR, d / 2 - postR));
        group.add(box(w, 0.05, 0.06, getMainMat(), 0, 0.025, -d / 2 + 0.03));
        group.add(box(0.05, 0.05, d, getMainMat(), -w / 2 + postR, 0.025, 0));
        group.add(box(0.05, 0.05, d, getMainMat(), w / 2 - postR, 0.025, 0));
      }
      break;
    }

    case 'tree': {
      // Tronco + copa low-poly em camadas
      const r = Math.min(w, d) / 2;
      group.add(cyl(r * 0.14, r * 0.2, h * 0.48, 8, mat('#7A5638'), 0, h * 0.24, 0));
      group.add(cyl(0, r * 0.92, h * 0.58, 7, getMainMat(), 0, h * 0.65, 0));
      const top = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r * 0.58, 0),
        getMainMat(),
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
        getMainMat(),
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
        const plant = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), getMainMat());
        plant.position.set(px, h + 0.16, 0);
        plant.castShadow = true;
        group.add(plant);
      }
      break;
    }

    case 'car': {
      // Rodas + carroceria + cabine/vidros estilizados
      const wheelMat = getDarkMat();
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
      group.add(box(w, 0.56, d * 0.9, getMainMat(), 0, 0.56, 0));
      group.add(box(w * 0.52, 0.52, d * 0.82, getGlassMat(), -w * 0.04, 1.08, 0));
      group.add(box(w * 0.42, 0.08, d * 0.8, getMainMat(), -w * 0.04, 1.35, 0));
      break;
    }

    case 'bed-bunk': {
      group.add(box(w, 0.16, d, getWoodMat(), 0, 0.18, 0));
      group.add(box(w - 0.08, 0.18, d - 0.08, getWhiteMat(), 0, 0.34, 0));
      if (cat?.variant !== 'crib' && cat?.variant !== 'hammock') {
        group.add(box(w, 0.14, d, getMainMat(), 0, h - 0.36, 0));
        group.add(box(w - 0.08, 0.16, d - 0.08, getWhiteMat(), 0, h - 0.22, 0));
      }
      for (const [px, pz] of [[-w / 2 + 0.05, -d / 2 + 0.05], [w / 2 - 0.05, -d / 2 + 0.05], [-w / 2 + 0.05, d / 2 - 0.05], [w / 2 - 0.05, d / 2 - 0.05]]) {
        group.add(box(0.06, h, 0.06, getWoodMat(), px, h / 2, pz));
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
      group.add(cyl(w * 0.28, w * 0.32, h * 0.45, 8, getDarkMat(), 0, h * 0.225, 0));
      group.add(cyl(w * 0.36, w * 0.3, h * 0.36, 10, getMainMat(), 0, h * 0.62, 0));
      const head = new THREE.Mesh(new THREE.SphereGeometry(Math.min(0.16, h * 0.11), 10, 8), mat('#F1CBA9', 0.72));
      head.position.set(0, h * 0.89, 0);
      head.castShadow = true;
      group.add(head);
      break;
    }

    case 'pet': {
      if (cat?.variant === 'house') {
        group.add(box(w, h * 0.6, d, getWoodMat(), 0, h * 0.3, 0));
        group.add(box(w + 0.1, h * 0.2, d + 0.1, getMainMat(), 0, h * 0.72, 0));
      } else if (cat?.variant === 'aquarium') {
        group.add(box(w, h * 0.45, d, getWoodMat(), 0, h * 0.225, 0));
        group.add(box(w - 0.04, h * 0.5, d - 0.04, getGlassMat(), 0, h * 0.7, 0));
      } else {
        group.add(box(w * 0.75, h * 0.48, d * 0.8, getMainMat(), 0, h * 0.42, 0));
        group.add(box(w * 0.28, h * 0.36, d * 0.55, getMainMat(), w * 0.38, h * 0.68, 0));
      }
      break;
    }

    case 'moto':
    case 'boat': {
      group.add(box(w, h * 0.45, d, getMainMat(), 0, h * 0.32, 0));
      group.add(box(w * 0.35, h * 0.42, d * 0.65, getGlassMat(), 0, h * 0.72, 0));
      break;
    }

    case 'rug': {
      if (cat?.variant === 'round') {
        const r = Math.min(w, d) / 2;
        group.add(cyl(r, r, 0.025, 24, getMainMat(), 0, 0.013, 0));
      } else {
        group.add(box(w, 0.025, d, getMainMat(), 0, 0.013, 0));
      }
      break;
    }

    case 'decor': {
      const r = Math.min(w, d) / 2;
      if (cat?.variant === 'plant') {
        group.add(cyl(r * 0.62, r * 0.48, h * 0.34, 10, getWoodMat(), 0, h * 0.17, 0));
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(r * 0.78, 0), getMainMat());
        crown.position.set(0, h * 0.62, 0);
        crown.castShadow = true;
        group.add(crown);
      } else if (cat?.variant === 'lamp') {
        group.add(cyl(r * 0.72, r * 0.8, 0.04, 10, getDarkMat(), 0, 0.02, 0));
        group.add(cyl(0.025, 0.025, h * 0.78, 8, getDarkMat(), 0, h * 0.4, 0));
        group.add(cyl(r * 0.45, r * 0.88, h * 0.24, 12, getMainMat(), 0, h * 0.86, 0));
      } else if (cat?.variant === 'mirror' || cat?.variant === 'art') {
        group.add(box(w, h, d, getWoodMat(), 0, h / 2, 0));
        group.add(
          box(w * 0.86, h * 0.88, 0.02, cat.variant === 'mirror' ? getGlassMat() : getMainMat(), 0, h / 2, d / 2 + 0.006),
        );
      } else if (cat?.variant === 'basket') {
        group.add(cyl(r, r * 0.82, h, 12, getMainMat(), 0, h / 2, 0));
      } else if (cat?.variant === 'fireplace') {
        group.add(box(w, h, d, getMainMat(), 0, h / 2, 0));
        group.add(box(w * 0.56, h * 0.54, d * 0.35, getDarkMat(), 0, h * 0.28, d * 0.34));
      } else {
        group.add(cyl(r * 0.45, r * 0.52, h * 0.62, 10, getWoodMat(), 0, h * 0.31, 0));
        group.add(cyl(r * 0.75, r * 0.75, h * 0.28, 12, getMainMat(), 0, h * 0.82, 0));
      }
      break;
    }

    case 'pergola': {
      // 4 pilares + cobertura de ripas/vidro
      const px = w / 2 - 0.08;
      const pz = d / 2 - 0.08;
      for (const [x, z] of [[-px, -pz], [px, -pz], [-px, pz], [px, pz]]) {
        group.add(box(0.12, h, 0.12, getWoodMat(), x, h / 2, z));
      }
      if (cat?.variant === 'glass' || cat?.variant === 'carport' || cat?.variant === 'awning') {
        group.add(box(w, 0.08, d, cat?.variant === 'glass' ? getGlassMat() : getMainMat(), 0, h - 0.04, 0));
      } else {
        for (let i = 0; i < 7; i++) {
          const sx = -w / 2 + ((i + 0.5) * w) / 7;
          group.add(box(0.08, 0.1, d, getMainMat(), sx, h - 0.05, 0));
        }
      }
      break;
    }

    case 'roof-detail': {
      if (cat?.variant === 'tank' || cat?.variant === 'dish') {
        const r = Math.min(w, d) / 2;
        group.add(cyl(r, r * 0.92, h, 18, getMainMat(), 0, h / 2, 0));
      } else if (cat?.variant === 'skylight') {
        group.add(box(w, h, d, getGlassMat(), 0, h / 2, 0));
      } else {
        group.add(box(w, h, d, getMainMat(), 0, h / 2, 0));
      }
      break;
    }

    case 'fountain': {
      const r = Math.min(w, d) / 2;
      if (cat?.variant === 'umbrella') {
        group.add(cyl(0.04, 0.05, h, 8, getDarkMat(), 0, h / 2, 0));
        group.add(cyl(0.05, r, 0.42, 12, getMainMat(), 0, h - 0.18, 0));
      } else {
        group.add(cyl(r, r * 0.92, h * 0.45, 16, getMainMat(), 0, h * 0.22, 0));
      }
      break;
    }

    case 'stair': {
      const steps = 10;
      if (cat?.variant === 'spiral') {
        const r = Math.min(w, d) / 2;
        group.add(cyl(0.08, 0.08, h, 10, getDarkMat(), 0, h / 2, 0));
        for (let i = 0; i < steps; i++) {
          const a = (i / steps) * Math.PI * 2;
          const sy = ((i + 0.5) * h) / steps;
          const step = box(r * 0.92, 0.05, r * 0.36, getMainMat(), 0, 0, 0);
          const pivot = new THREE.Group();
          pivot.position.set(0, sy, 0);
          pivot.rotation.y = a;
          step.position.set(r * 0.48, 0, 0);
          pivot.add(step);
          group.add(pivot);
        }
      } else if (cat?.variant === 'l-shape') {
        const half = Math.floor(steps / 2);
        const legW = Math.min(w * 0.45, 0.95);
        for (let i = 0; i < half; i++) {
          const sy = ((i + 0.5) * h) / steps;
          const sx = -w / 2 + ((i + 0.5) * (w - legW)) / half;
          group.add(box((w - legW) / half, h / steps, legW, getMainMat(), sx, sy / 2, -d / 2 + legW / 2));
        }
        for (let i = 0; i < steps - half; i++) {
          const idx = half + i;
          const sy = ((idx + 0.5) * h) / steps;
          const sz = -d / 2 + legW + ((i + 0.5) * (d - legW)) / (steps - half);
          group.add(box(legW, h / steps, (d - legW) / (steps - half), getMainMat(), w / 2 - legW / 2, sy / 2, sz));
        }
      } else {
        for (let i = 0; i < steps; i++) {
          const stepH = ((i + 1) * h) / steps;
          const stepW = w / steps;
          const sx = -w / 2 + (i + 0.5) * stepW;
          group.add(box(stepW + 0.01, stepH, d, getMainMat(), sx, stepH / 2, 0));
        }
        // Corrimão lateral leve
        group.add(box(w, 0.05, 0.05, getDarkMat(), 0, h * 0.55 + 0.45, d / 2 - 0.04));
      }
      break;
    }

    case 'elevator': {
      // Cabine metálica com porta de vidro
      group.add(box(w, h, 0.08, getMainMat(), 0, h / 2, -d / 2 + 0.04));
      group.add(box(0.08, h, d, getMainMat(), -w / 2 + 0.04, h / 2, 0));
      group.add(box(0.08, h, d, getMainMat(), w / 2 - 0.04, h / 2, 0));
      group.add(box(w, 0.1, d, getDarkMat(), 0, h - 0.05, 0));
      group.add(box(w * 0.72, h * 0.84, 0.04, getGlassMat(), 0, h * 0.42, d / 2 - 0.02));
      break;
    }

    case 'railing': {
      // Painel de vidro com postes e corrimão
      group.add(box(w, h * 0.82, Math.max(0.03, d * 0.3), getGlassMat(), 0, h * 0.48, 0));
      group.add(box(w, 0.05, Math.max(0.06, d * 0.7), getDarkMat(), 0, h - 0.025, 0));
      group.add(box(0.05, h, 0.05, getDarkMat(), -w / 2 + 0.04, h / 2, 0));
      group.add(box(0.05, h, 0.05, getDarkMat(), 0, h / 2, 0));
      group.add(box(0.05, h, 0.05, getDarkMat(), w / 2 - 0.04, h / 2, 0));
      break;
    }

    case 'ceiling-item': {
      const mountY = Math.max(2.1, 2.55);
      if (cat?.variant === 'fan') {
        group.add(cyl(0.05, 0.05, 0.25, 8, getDarkMat(), 0, mountY, 0));
        group.add(cyl(0.14, 0.14, 0.1, 12, getMainMat(), 0, mountY - 0.14, 0));
        group.add(box(w * 0.92, 0.02, 0.14, getWhiteMat(), 0, mountY - 0.14, 0));
        group.add(box(0.14, 0.02, d * 0.92, getWhiteMat(), 0, mountY - 0.14, 0));
      } else if (cat?.variant === 'chandelier') {
        group.add(cyl(0.02, 0.02, 0.45, 8, getDarkMat(), 0, mountY, 0));
        group.add(cyl(w * 0.36, w * 0.24, 0.22, 12, getMainMat(), 0, mountY - 0.26, 0));
        group.add(cyl(w * 0.16, w * 0.16, 0.14, 10, getWhiteMat(), 0, mountY - 0.3, 0));
      } else {
        // Ar-condicionado split no alto da parede
        group.add(box(w, h, d, getWhiteMat(), 0, 2.15, 0));
        group.add(box(w * 0.88, 0.04, 0.04, getDarkMat(), 0, 2.04, d / 2 - 0.02));
      }
      break;
    }

    default: {
      group.add(box(w, h, d, getMainMat(), 0, h / 2, 0));
      break;
    }
  }

  group.rotation.y = (-item.rotationDeg * Math.PI) / 180;
  return group;
}
