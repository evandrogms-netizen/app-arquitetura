import * as THREE from 'three';
import type { FloorplanProject, Point, RoofConfig } from '../../types/floorplan';
import { cmToMeters, computeRoofFootprint, toWorld3D } from './sceneMath';

function makeRoofMaterial(colorHex: string, style: RoofConfig['style']): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: style === 'telhado-verde' ? '#4E8253' : colorHex,
    roughness: style === 'metalico' ? 0.38 : style === 'telhado-verde' ? 0.92 : 0.78,
    metalness: style === 'metalico' ? 0.42 : 0.05,
    side: THREE.DoubleSide,
  });
}

function buildGableRoof(
  w: number,
  d: number,
  ridgeH: number,
  overhangM: number,
  roofMat: THREE.Material,
  gableMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const halfW = w / 2;
  const halfD = d / 2;
  const slopeLen = Math.hypot(halfD, ridgeH);
  const angle = Math.atan2(ridgeH, halfD);

  const frontSlope = new THREE.Mesh(new THREE.BoxGeometry(w, 0.09, slopeLen), roofMat);
  frontSlope.position.set(0, ridgeH / 2, halfD / 2);
  frontSlope.rotation.x = angle;
  frontSlope.castShadow = true;
  frontSlope.receiveShadow = true;
  g.add(frontSlope);

  const backSlope = new THREE.Mesh(new THREE.BoxGeometry(w, 0.09, slopeLen), roofMat);
  backSlope.position.set(0, ridgeH / 2, -halfD / 2);
  backSlope.rotation.x = -angle;
  backSlope.castShadow = true;
  backSlope.receiveShadow = true;
  g.add(backSlope);

  // Empenas triangulares apoiadas nas paredes da casa (recuadas pelo beiral)
  const gableX = Math.max(0.21, halfW - overhangM);
  const tri = new THREE.Shape();
  tri.moveTo(-halfD, 0);
  tri.lineTo(halfD, 0);
  tri.lineTo(0, ridgeH);
  tri.closePath();
  const triGeo = new THREE.ShapeGeometry(tri);

  const leftGable = new THREE.Mesh(triGeo, gableMat);
  leftGable.rotation.y = Math.PI / 2;
  leftGable.position.set(-gableX, 0, 0);
  g.add(leftGable);

  const rightGable = new THREE.Mesh(triGeo, gableMat);
  rightGable.rotation.y = -Math.PI / 2;
  rightGable.position.set(gableX, 0, 0);
  g.add(rightGable);

  return g;
}

/**
 * Constrói a cobertura real da casa inteira no Three.js para os 8 estilos de telhado.
 */
export function buildRoofMesh(
  project: Pick<FloorplanProject, 'walls' | 'rooms' | 'heightCm' | 'roof'>,
  centerCm: Point,
): THREE.Group | null {
  const roof = project.roof;
  if (!roof || !roof.visible || roof.style === 'nenhum') return null;

  const overhang =
    roof.style === 'colonial'
      ? 70
      : roof.style === 'laje-plana' || roof.style === 'telhado-verde'
        ? 15
        : 40;
  const footprint = computeRoofFootprint(project.walls, project.rooms, overhang);
  if (!footprint) return null;

  const w = cmToMeters(footprint.widthCm);
  const d = cmToMeters(footprint.depthCm);
  const overhangM = cmToMeters(overhang);
  const baseY = cmToMeters(project.heightCm || 280);
  const pos = toWorld3D(footprint.centerCm, centerCm);

  const group = new THREE.Group();
  group.position.set(pos.x, baseY, pos.z);

  const roofMat = makeRoofMaterial(roof.color, roof.style);

  switch (roof.style) {
    case 'duas-aguas':
    case 'colonial': {
      const gableMat = new THREE.MeshStandardMaterial({
        color: '#EAE5DC',
        roughness: 0.85,
        side: THREE.DoubleSide,
      });
      const ridgeH = Math.max(1.1, Math.min(2.4, d * 0.28));
      group.add(buildGableRoof(w, d, ridgeH, overhangM, roofMat, gableMat));
      break;
    }

    case 'quatro-aguas': {
      const maxDim = Math.max(w, d);
      const ridgeH = Math.max(1.0, Math.min(2.2, Math.min(w, d) * 0.3));
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(maxDim * Math.SQRT1_2, ridgeH, 4),
        roofMat,
      );
      cone.rotation.y = Math.PI / 4;
      cone.scale.set(w / maxDim, 1, d / maxDim);
      cone.position.y = ridgeH / 2;
      cone.castShadow = true;
      cone.receiveShadow = true;
      group.add(cone);
      break;
    }

    case 'uma-agua':
    case 'metalico': {
      const slopeH = Math.max(0.55, d * 0.14);
      const slopeLen = Math.hypot(d, slopeH);
      const angle = Math.atan2(slopeH, d);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, slopeLen), roofMat);
      slab.position.set(0, slopeH / 2, 0);
      slab.rotation.x = angle;
      slab.castShadow = true;
      slab.receiveShadow = true;
      group.add(slab);
      break;
    }

    case 'laje-plana':
    case 'telhado-verde': {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, d), roofMat);
      slab.position.y = 0.11;
      slab.castShadow = true;
      slab.receiveShadow = true;
      group.add(slab);

      const parapetMat =
        roof.style === 'telhado-verde'
          ? new THREE.MeshStandardMaterial({ color: '#6E5A49', roughness: 0.8 })
          : new THREE.MeshStandardMaterial({
              color: '#EAE5DC',
              roughness: 0.85,
              side: THREE.DoubleSide,
            });

      // Platibanda baixa ao redor
      const pH = 0.42;
      const t = 0.16;
      const wallsDef: Array<[number, number, number, number]> = [
        [w, t, 0, -d / 2 + t / 2],
        [w, t, 0, d / 2 - t / 2],
        [t, d, -w / 2 + t / 2, 0],
        [t, d, w / 2 - t / 2, 0],
      ];
      for (const [pw, pd, px, pz] of wallsDef) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(pw, pH, pd), parapetMat);
        p.position.set(px, pH / 2, pz);
        p.castShadow = true;
        group.add(p);
      }
      break;
    }
  }

  return group;
}
