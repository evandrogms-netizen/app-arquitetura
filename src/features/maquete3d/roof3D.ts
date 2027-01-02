import * as THREE from 'three';
import type { FloorplanProject, Point, RoofConfig } from '../../types/floorplan';
import { getRepeatedProceduralTexture } from './proceduralTextures';
import { cmToMeters, computeRoofFootprint, toWorld3D } from './sceneMath';

function makeRoofMaterial(
  colorHex: string,
  style: RoofConfig['style'],
  widthM: number,
  depthM: number,
): THREE.MeshStandardMaterial {
  const repX = Math.max(1.5, widthM / 2.6);
  const repY = Math.max(1.5, depthM / 2.2);
  const map =
    style === 'telhado-verde'
      ? getRepeatedProceduralTexture('grass', repX, repY)
      : style === 'metalico'
        ? getRepeatedProceduralTexture('metalRoof', repX * 1.2, repY)
        : style === 'laje-plana'
          ? getRepeatedProceduralTexture('stone', repX, repY)
          : getRepeatedProceduralTexture('roof', repX, repY);

  return new THREE.MeshStandardMaterial({
    color: style === 'telhado-verde' ? '#4E8253' : colorHex,
    map,
    roughness: style === 'metalico' ? 0.34 : style === 'telhado-verde' ? 0.92 : 0.78,
    metalness: style === 'metalico' ? 0.46 : 0.04,
    side: THREE.DoubleSide,
  });
}

function makeGableMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: '#EAE5DC',
    roughness: 0.86,
    side: THREE.DoubleSide,
  });
}

function makeCeilingMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: '#F5F2EB',
    roughness: 0.92,
    side: THREE.DoubleSide,
  });
}

/**
 * Gera o forro/laje de fechamento contínuo exatamente no topo das paredes (y = 0 local do telhado)
 * para cada cômodo fechado (suporta plantas em L, U e múltiplos cômodos sem vãos ao olhar por dentro).
 */
function buildCeilingGroup(
  project: Pick<FloorplanProject, 'rooms'>,
  centerCm: Point,
  footprintCenterCm: Point,
  innerW: number,
  innerD: number,
  ceilingMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const ceilingGroup = new THREE.Group();
  const validRooms = project.rooms.filter((r) => r.polygon.length >= 3);

  const relOffsetX = cmToMeters(centerCm.x - footprintCenterCm.x);
  const relOffsetZ = cmToMeters(centerCm.y - footprintCenterCm.y);

  if (validRooms.length > 0) {
    for (const room of validRooms) {
      const shape = new THREE.Shape();
      const first = toWorld3D(room.polygon[0], centerCm);
      shape.moveTo(first.x, -first.z);
      for (let i = 1; i < room.polygon.length; i++) {
        const p = toWorld3D(room.polygon[i], centerCm);
        shape.lineTo(p.x, -p.z);
      }
      shape.closePath();

      const geo = new THREE.ShapeGeometry(shape);
      const mesh = new THREE.Mesh(geo, ceilingMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(relOffsetX, -0.01, relOffsetZ);
      mesh.receiveShadow = true;
      ceilingGroup.add(mesh);
    }
  } else {
    // Fallback quando não há cômodos fechados detectados: fecha toda a área interna das paredes
    const slab = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.06, innerD), ceilingMat);
    slab.position.set(0, 0.01, 0);
    slab.receiveShadow = true;
    ceilingGroup.add(slab);
  }

  return ceilingGroup;
}

function buildGableRoof(
  w: number,
  d: number,
  innerD: number,
  ridgeH: number,
  overhangM: number,
  roofMat: THREE.Material,
  gableMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const halfW = w / 2;
  const halfD = d / 2;
  const slopeLen = Math.hypot(halfD, ridgeH) + 0.06;
  const angle = Math.atan2(ridgeH, halfD);

  const frontSlope = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, slopeLen), roofMat);
  frontSlope.position.set(0, ridgeH / 2 - 0.02, halfD / 2);
  frontSlope.rotation.x = angle;
  frontSlope.castShadow = true;
  frontSlope.receiveShadow = true;
  g.add(frontSlope);

  const backSlope = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, slopeLen), roofMat);
  backSlope.position.set(0, ridgeH / 2 - 0.02, -halfD / 2);
  backSlope.rotation.x = -angle;
  backSlope.castShadow = true;
  backSlope.receiveShadow = true;
  g.add(backSlope);

  // Cumeeira fechando o topo entre as duas águas
  const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.12, 0.18), roofMat);
  ridgeCap.position.set(0, ridgeH - 0.01, 0);
  ridgeCap.castShadow = true;
  g.add(ridgeCap);

  // Empenas triangulares espessas apoiadas nas paredes (sem fresta no encontro)
  const gableX = Math.max(0.21, halfW - overhangM);
  const innerHalfD = Math.max(0.3, innerD / 2);
  const wallSlopeH = Math.max(0.2, ridgeH * (innerHalfD / Math.max(0.3, halfD)));
  const gableDepth = 0.16;

  const tri = new THREE.Shape();
  tri.moveTo(-innerHalfD, -0.02);
  tri.lineTo(innerHalfD, -0.02);
  tri.lineTo(0, ridgeH + 0.01);
  tri.closePath();

  const triGeo = new THREE.ExtrudeGeometry(tri, {
    depth: gableDepth,
    bevelEnabled: false,
  });
  triGeo.translate(0, 0, -gableDepth / 2);

  const leftGable = new THREE.Mesh(triGeo, gableMat);
  leftGable.rotation.y = Math.PI / 2;
  leftGable.position.set(-gableX, 0, 0);
  leftGable.castShadow = true;
  leftGable.receiveShadow = true;
  g.add(leftGable);

  const rightGable = new THREE.Mesh(triGeo, gableMat);
  rightGable.rotation.y = -Math.PI / 2;
  rightGable.position.set(gableX, 0, 0);
  rightGable.castShadow = true;
  rightGable.receiveShadow = true;
  g.add(rightGable);

  // Pequena viga lateral de vedação entre beiral e topo da parede frontal/traseira
  const eavesSealH = Math.max(0.08, ridgeH - wallSlopeH + 0.04);
  if (eavesSealH > 0.08) {
    const eavesSealGeo = new THREE.BoxGeometry(gableX * 2 + 0.08, eavesSealH, 0.16);
    const sealY = eavesSealH / 2 - 0.02;
    const frontSeal = new THREE.Mesh(eavesSealGeo, gableMat);
    frontSeal.position.set(0, sealY, innerHalfD - 0.06);
    g.add(frontSeal);

    const backSeal = new THREE.Mesh(eavesSealGeo, gableMat);
    backSeal.position.set(0, sealY, -innerHalfD + 0.06);
    g.add(backSeal);
  }

  return g;
}

/**
 * Constrói um telhado de uma água / metálico com fechamento total das laterais (oitões)
 * e parede alta do fundo encostada no topo das paredes (ZERO vão).
 */
function buildMonoPitchRoof(
  w: number,
  d: number,
  innerD: number,
  overhangM: number,
  roofMat: THREE.Material,
  gableMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const halfW = w / 2;
  const innerHalfD = Math.max(0.3, innerD / 2);
  const gableX = Math.max(0.21, halfW - overhangM);

  const slopeH = Math.max(0.65, d * 0.15);
  const slopeLen = Math.hypot(d, slopeH) + 0.08;
  const angle = Math.atan2(slopeH, d);

  // Laje inclinada: na frente (+z) encosta em y = 0; no fundo (-z) sobe até slopeH
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, slopeLen), roofMat);
  slab.position.set(0, slopeH / 2 - 0.01, 0);
  slab.rotation.x = angle;
  slab.castShadow = true;
  slab.receiveShadow = true;
  g.add(slab);

  // Altura exata da telha exatamente nas linhas das paredes internas (frente e fundo)
  const heightAt = (z: number) => Math.max(0, slopeH / 2 - z * (slopeH / d));
  const frontY = heightAt(innerHalfD);
  const backY = heightAt(-innerHalfD);

  // Parede alta de fechamento no fundo (entre topo da parede e underside da telha)
  const backWallH = Math.max(0.18, backY + 0.04);
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(gableX * 2 + 0.16, backWallH, 0.16),
    gableMat,
  );
  backWall.position.set(0, backWallH / 2 - 0.02, -innerHalfD + 0.08);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  g.add(backWall);

  // Fechamento frontal se houver altura acima do topo da parede
  if (frontY > 0.02) {
    const frontWallH = frontY + 0.04;
    const frontWall = new THREE.Mesh(
      new THREE.BoxGeometry(gableX * 2 + 0.16, frontWallH, 0.16),
      gableMat,
    );
    frontWall.position.set(0, frontWallH / 2 - 0.02, innerHalfD - 0.08);
    frontWall.castShadow = true;
    frontWall.receiveShadow = true;
    g.add(frontWall);
  }

  // Oitões laterais trapezoidais/triangulares espessos fechando 100% da lateral
  // No plano XY antes da rotação Y = PI/2: x_shape -> -z_world
  const sideShape = new THREE.Shape();
  sideShape.moveTo(-innerHalfD, -0.02); // frente (z = +innerHalfD)
  sideShape.lineTo(innerHalfD, -0.02); // fundo (z = -innerHalfD)
  sideShape.lineTo(innerHalfD, backY + 0.02);
  if (frontY > 0.02) {
    sideShape.lineTo(-innerHalfD, frontY + 0.02);
  }
  sideShape.closePath();

  const sideThickness = 0.16;
  const sideGeo = new THREE.ExtrudeGeometry(sideShape, {
    depth: sideThickness,
    bevelEnabled: false,
  });
  sideGeo.translate(0, 0, -sideThickness / 2);

  const leftSide = new THREE.Mesh(sideGeo, gableMat);
  leftSide.rotation.y = Math.PI / 2;
  leftSide.position.set(-gableX, 0, 0);
  leftSide.castShadow = true;
  leftSide.receiveShadow = true;
  g.add(leftSide);

  const rightSide = new THREE.Mesh(sideGeo, gableMat);
  rightSide.rotation.y = Math.PI / 2;
  rightSide.position.set(gableX, 0, 0);
  rightSide.castShadow = true;
  rightSide.receiveShadow = true;
  g.add(rightSide);

  return g;
}

/**
 * Constrói a cobertura real da casa inteira no Three.js para os 8 estilos de telhado,
 * com forro contínuo sobre cada cômodo fechado e oitões 100% aderidos às paredes.
 */
export function buildRoofMesh(
  project: Pick<FloorplanProject, 'walls' | 'rooms' | 'heightCm' | 'roof'>,
  centerCm: Point,
  baseYOverrideM?: number,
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
  const innerW = Math.max(0.6, w - overhangM * 2);
  const innerD = Math.max(0.6, d - overhangM * 2);
  const baseY =
    typeof baseYOverrideM === 'number' && Number.isFinite(baseYOverrideM)
      ? baseYOverrideM
      : cmToMeters(project.heightCm || 280);
  const pos = toWorld3D(footprint.centerCm, centerCm);

  const group = new THREE.Group();
  group.position.set(pos.x, baseY, pos.z);

  const roofMat = makeRoofMaterial(roof.color, roof.style, w, d);
  const ceilingMat = makeCeilingMaterial();

  // Forro/laje inferior contínua fechando todo o teto interno dos cômodos
  group.add(buildCeilingGroup(project, centerCm, footprint.centerCm, innerW, innerD, ceilingMat));

  switch (roof.style) {
    case 'duas-aguas':
    case 'colonial': {
      const gableMat = makeGableMaterial();
      const ridgeH = Math.max(1.1, Math.min(2.4, d * 0.28));
      group.add(buildGableRoof(w, d, innerD, ridgeH, overhangM, roofMat, gableMat));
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
      cone.position.y = ridgeH / 2 + 0.02;
      cone.castShadow = true;
      cone.receiveShadow = true;
      group.add(cone);

      // Laje de beiral posicionada acima do forro interno (y = -0.01) para eliminar Z-fighting
      const soffit = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.04, d),
        ceilingMat,
      );
      soffit.position.y = 0.025;
      soffit.receiveShadow = true;
      group.add(soffit);
      break;
    }

    case 'uma-agua':
    case 'metalico': {
      const gableMat = makeGableMaterial();
      group.add(buildMonoPitchRoof(w, d, innerD, overhangM, roofMat, gableMat));
      break;
    }

    case 'laje-plana':
    case 'telhado-verde': {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, d), roofMat);
      slab.position.y = 0.09;
      slab.castShadow = true;
      slab.receiveShadow = true;
      group.add(slab);

      const parapetMat =
        roof.style === 'telhado-verde'
          ? new THREE.MeshStandardMaterial({ color: '#6E5A49', roughness: 0.8 })
          : makeGableMaterial();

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
        p.position.set(px, pH / 2 - 0.02, pz);
        p.castShadow = true;
        p.receiveShadow = true;
        group.add(p);
      }
      break;
    }
  }

  return group;
}
