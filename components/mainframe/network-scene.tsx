"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Line, OrbitControls, Text } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import landGeo from "@/app/geojson/ne_110m_land.json";
import coastGeo from "@/app/geojson/ne_110m_coastline.json";
import { cn } from "@/lib/utils";

import type { ExecutionStatus } from "@/lib/cobol-runtime";

type BankNode = {
  name: string;
  lat: number;
  lon: number;
};

type LonLatPoint = [number, number];

type MainframeNetworkSceneProps = {
  status: ExecutionStatus;
  from: string;
  to: string;
  animationSpeed: number;
  zoomDistance: number;
  containerClassName?: string;
  crtOverlay?: boolean;
  activeTransfers: Array<{
    id: number;
    from: string;
    to: string;
    status: ExecutionStatus;
  }>;
};

const GLOBE_RADIUS = 3.06;
const NODE_RADIUS = 0.025;
const ROUTE_BASE_RADIUS = GLOBE_RADIUS + 0.01;

const bankNodes: BankNode[] = [
  { name: "NYC", lat: 40.7128, lon: -74.006 },
  { name: "SFO", lat: 37.7749, lon: -122.4194 },
  { name: "LON", lat: 51.5072, lon: -0.1276 },
  { name: "FRA", lat: 50.1109, lon: 8.6821 },
  { name: "TKY", lat: 35.6764, lon: 139.6501 },
  { name: "SHA", lat: 31.2304, lon: 121.4737 },
  { name: "MUM", lat: 19.076, lon: 72.8777 },
  { name: "MOW", lat: 55.7558, lon: 37.6173 },
  { name: "SGP", lat: 1.3521, lon: 103.8198 },
  { name: "CAI", lat: 30.0444, lon: 31.2357 },
  { name: "JNB", lat: -26.2041, lon: 28.0473 },
  { name: "SAO", lat: -23.5505, lon: -46.6333 },
  { name: "BUE", lat: -34.6037, lon: -58.3816 },
  { name: "SYD", lat: -33.8688, lon: 151.2093 },
];

function createAllRoutes(nodeCount: number): Array<[number, number]> {
  const all: Array<[number, number]> = [];
  for (let i = 0; i < nodeCount; i += 1) {
    for (let j = i + 1; j < nodeCount; j += 1) {
      all.push([i, j]);
    }
  }
  return all;
}

const routes: Array<[number, number]> = createAllRoutes(bankNodes.length);

function normalizeNode(input: string): string {
  const map: Record<string, string> = {
    NYC: "NYC",
    NEW: "NYC",
    LON: "LON",
    LONDON: "LON",
    FRA: "FRA",
    FRANKFURT: "FRA",
    TOK: "TKY",
    TKY: "TKY",
    TOKYO: "TKY",
    SHA: "SHA",
    SHANGHAI: "SHA",
    CHN: "SHA",
    MUM: "MUM",
    MUMBAI: "MUM",
    BOM: "MUM",
    IND: "MUM",
    MOW: "MOW",
    MOSCOW: "MOW",
    RUS: "MOW",
    SIN: "SGP",
    SGP: "SGP",
    SINGAPORE: "SGP",
    CAI: "CAI",
    CAIRO: "CAI",
    JNB: "JNB",
    JOHANNESBURG: "JNB",
    SAO: "SAO",
    SAOPAULO: "SAO",
    BUE: "BUE",
    BUENOSAIRES: "BUE",
    SYD: "SYD",
    SFO: "SFO"
  };
  return map[input.toUpperCase()] ?? "NYC";
}

function latLonToVec3(lat: number, lon: number, radius: number): [number, number, number] {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  const x = -(radius * Math.sin(phi) * Math.cos(theta));
  const y = radius * Math.cos(phi);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  return [x, y, z];
}

function createArcPoints(
  from: [number, number, number],
  to: [number, number, number],
  radius: number,
  arcHeight = 0.18,
  segments = 48
): [number, number, number][] {
  const vFrom = new THREE.Vector3(...from).normalize();
  const vTo = new THREE.Vector3(...to).normalize();
  const identity = new THREE.Quaternion();
  const targetQuat = new THREE.Quaternion().setFromUnitVectors(vFrom, vTo);
  const stepQuat = new THREE.Quaternion();
  const points: [number, number, number][] = [];

  for (let i = 0; i <= segments; i += 1) {
    if (i === 0) {
      points.push([from[0], from[1], from[2]]);
      continue;
    }
    if (i === segments) {
      points.push([to[0], to[1], to[2]]);
      continue;
    }
    const t = i / segments;
    stepQuat.copy(identity).slerp(targetQuat, t);
    const normal = new THREE.Vector3().copy(vFrom).applyQuaternion(stepQuat).normalize();
    // Keep endpoint tangent smooth by having zero lift + zero slope at both ends.
    const lift = arcHeight * Math.pow(Math.sin(Math.PI * t), 2.2);
    const point = normal.multiplyScalar(radius + lift);
    points.push([point.x, point.y, point.z]);
  }

  return points;
}

function sampleArcPoint(points: [number, number, number][], t: number): [number, number, number] {
  if (points.length === 0) return [0, 0, 0];
  if (points.length === 1) return points[0];
  const clamped = Math.min(0.9999, Math.max(0, t));
  const scaled = clamped * (points.length - 1);
  const index = Math.floor(scaled);
  const nextIndex = Math.min(points.length - 1, index + 1);
  const localT = scaled - index;
  const a = points[index];
  const b = points[nextIndex];
  return [
    a[0] + (b[0] - a[0]) * localT,
    a[1] + (b[1] - a[1]) * localT,
    a[2] + (b[2] - a[2]) * localT
  ];
}

function pathLength(points: [number, number, number][]): number {
  if (points.length < 2) return 1;
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    total += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  }
  return Math.max(total, 1e-6);
}

function edgeKey(a: number, b: number): string {
  return `${Math.min(a, b)}-${Math.max(a, b)}`;
}

function computeLabelQuaternion(position: [number, number, number]): [number, number, number, number] {
  const normal = new THREE.Vector3(...position).normalize();
  const worldUp = new THREE.Vector3(0, 1, 0);
  let tangentUp = worldUp.clone().projectOnPlane(normal);
  if (tangentUp.lengthSq() < 1e-6) {
    tangentUp = new THREE.Vector3(1, 0, 0).projectOnPlane(normal);
  }
  tangentUp.normalize();

  const tangentRight = new THREE.Vector3().crossVectors(tangentUp, normal).normalize();
  const basis = new THREE.Matrix4().makeBasis(tangentRight, tangentUp, normal);
  const quat = new THREE.Quaternion().setFromRotationMatrix(basis);
  return [quat.x, quat.y, quat.z, quat.w];
}

function findNodePath(start: number, end: number): number[] | null {
  if (start === end) return [start];

  const adjacency = new Map<number, number[]>();
  for (const [a, b] of routes) {
    if (!adjacency.has(a)) adjacency.set(a, []);
    if (!adjacency.has(b)) adjacency.set(b, []);
    adjacency.get(a)?.push(b);
    adjacency.get(b)?.push(a);
  }

  const queue: number[] = [start];
  const visited = new Set<number>([start]);
  const prev = new Map<number, number>();

  while (queue.length > 0) {
    const node = queue.shift();
    if (node === undefined) break;
    if (node === end) break;
    const neighbors = adjacency.get(node) ?? [];
    for (const next of neighbors) {
      if (visited.has(next)) continue;
      visited.add(next);
      prev.set(next, node);
      queue.push(next);
    }
  }

  if (!visited.has(end)) return null;

  const path: number[] = [];
  let cursor: number | undefined = end;
  while (cursor !== undefined) {
    path.push(cursor);
    if (cursor === start) break;
    cursor = prev.get(cursor);
  }

  path.reverse();
  return path[0] === start ? path : null;
}

function buildStitchedPath(
  from: string,
  to: string,
  edgeCurveMap: Map<string, [number, number, number][]>
): [number, number, number][] | null {
  const normalizedFrom = normalizeNode(from);
  const normalizedTo = normalizeNode(to);
  const fromIndex = bankNodes.findIndex((node) => node.name === normalizedFrom);
  const toIndex = bankNodes.findIndex((node) => node.name === normalizedTo);
  if (fromIndex === -1 || toIndex === -1) return null;

  const nodePath = findNodePath(fromIndex, toIndex);
  if (!nodePath || nodePath.length < 2) return null;

  const stitched: [number, number, number][] = [];
  for (let i = 0; i < nodePath.length - 1; i += 1) {
    const a = nodePath[i];
    const b = nodePath[i + 1];
    const curve = edgeCurveMap.get(edgeKey(a, b));
    if (!curve || curve.length === 0) continue;

    const oriented = routes.some(([rA, rB]) => rA === a && rB === b) ? curve : [...curve].reverse();
    if (i === 0) {
      stitched.push(...oriented);
    } else {
      stitched.push(...oriented.slice(1));
    }
  }

  return stitched.length > 1 ? stitched : null;
}

function drawThreeGeo(
  geoJson: any,
  onPath: (path: LonLatPoint[]) => void,
  coordinateStride = 2
) {
  const addRing = (ring: any[]) => {
    const path: LonLatPoint[] = [];
    for (let i = 0; i < ring.length; i += coordinateStride) {
      const coord = ring[i];
      if (!coord || coord.length < 2) continue;
      path.push([coord[0], coord[1]]);
    }
    if (path.length >= 2) onPath(path);
  };

  for (const featureItem of geoJson.features ?? []) {
    const geometry = featureItem.geometry;
    if (!geometry) continue;
    if (geometry.type === "Polygon") {
      for (const ring of geometry.coordinates ?? []) addRing(ring);
    } else if (geometry.type === "MultiPolygon") {
      for (const polygon of geometry.coordinates ?? []) {
        for (const ring of polygon ?? []) addRing(ring);
      }
    }
  }
}

function CountryBoundaryLayer({ status }: { status: ExecutionStatus }) {
  const geoPaths = useMemo(() => {
    const paths: LonLatPoint[][] = [];
    drawThreeGeo(landGeo as any, (path) => paths.push(path), 2);
    drawThreeGeo(coastGeo as any, (path) => paths.push(path), 2);
    return paths;
  }, []);

  const linePaths = useMemo(
    () => geoPaths.map((path) => path.map(([lon, lat]) => latLonToVec3(lat, lon, GLOBE_RADIUS + 0.022))),
    [geoPaths]
  );

  return (
    <group renderOrder={7}>
      {linePaths.map((points, index) => (
        <Line
          key={`country-line-${index}`}
          points={points}
          color={status === "error" ? "#ff8b86" : "#7df2ff"}
          lineWidth={0.35}
          transparent
          opacity={0.55}
          depthTest
        />
      ))}
    </group>
  );
}

function CameraRig({
  zoomDistance,
  focusPosition,
  focusEventId,
  controlsRef
}: {
  zoomDistance: number;
  focusPosition: [number, number, number] | null;
  focusEventId: number | null;
  controlsRef: RefObject<OrbitControlsImpl | null>;
}) {
  const { camera } = useThree();
  const focusZoomFactor = 0.76;
  const minFocusDistance = 4.8;
  const startCamera = useRef(new THREE.Vector3());
  const endCamera = useRef(new THREE.Vector3(0, 0.8, zoomDistance));
  const startTarget = useRef(new THREE.Vector3(0, 0, 0));
  const endTarget = useRef(new THREE.Vector3(0, 0, 0));
  const animStart = useRef(0);
  const animDurationMs = 950;
  const animating = useRef(false);
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    camera.position.set(0, 0.8, zoomDistance);
    camera.updateProjectionMatrix();
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    } else {
      camera.lookAt(0, 0, 0);
    }
    initialized.current = true;
  }, [camera, controlsRef, zoomDistance]);

  useEffect(() => {
    const controls = controlsRef.current;
    const target = controls?.target.clone() ?? new THREE.Vector3(0, 0, 0);
    const direction = camera.position.clone().sub(target).normalize();
    if (direction.lengthSq() < 1e-6) direction.set(0, 0.1, 1).normalize();
    camera.position.copy(target.clone().add(direction.multiplyScalar(zoomDistance)));
    camera.updateProjectionMatrix();
    controls?.update();
  }, [camera, controlsRef, zoomDistance]);

  useEffect(() => {
    if (!focusPosition || focusEventId === null) return;

    const controls = controlsRef.current;
    startCamera.current.copy(camera.position);
    startTarget.current.copy(controls?.target ?? new THREE.Vector3(0, 0, 0));

    const sourceNormal = new THREE.Vector3(...focusPosition).normalize();
    const focusDistance = Math.max(minFocusDistance, zoomDistance * focusZoomFactor);
    endTarget.current.set(0, 0, 0);
    endCamera.current.copy(sourceNormal.multiplyScalar(focusDistance));

    animStart.current = performance.now();
    animating.current = true;
  }, [camera, controlsRef, focusEventId, focusPosition, zoomDistance]);

  useFrame(() => {
    if (!animating.current) return;

    const elapsed = performance.now() - animStart.current;
    const t = Math.min(1, elapsed / animDurationMs);
    const eased = 1 - Math.pow(1 - t, 3);

    camera.position.lerpVectors(startCamera.current, endCamera.current, eased);
    camera.updateProjectionMatrix();

    const controls = controlsRef.current;
    if (controls) {
      controls.target.lerpVectors(startTarget.current, endTarget.current, eased);
      controls.update();
    } else {
      const lookTarget = new THREE.Vector3().lerpVectors(startTarget.current, endTarget.current, eased);
      camera.lookAt(lookTarget);
    }

    if (t >= 1) animating.current = false;
  });

  return null;
}

function AmbientRoutePackets({
  status,
  animationSpeed,
  routeCurves,
  routeLengths
}: {
  status: ExecutionStatus;
  animationSpeed: number;
  routeCurves: Array<[number, number, number][]>;
  routeLengths: number[];
}) {
  const packetRef = useRef<THREE.InstancedMesh>(null);
  const helper = useMemo(() => new THREE.Object3D(), []);
  const particlesPerRoute = 10;
  const count = routeCurves.length * particlesPerRoute;

  useFrame(({ clock }) => {
    if (!packetRef.current) return;

    const density = status === "success" ? 0.92 : status === "error" ? 0.42 : 0.72;
    const activeCount = Math.max(1, Math.floor(count * density));
    const elapsed = clock.elapsedTime;
    const globalSpeed = Math.max(0.2, animationSpeed);

    for (let i = 0; i < count; i += 1) {
      if (i >= activeCount) {
        helper.position.set(999, 999, 999);
        helper.scale.setScalar(0);
        helper.updateMatrix();
        packetRef.current.setMatrixAt(i, helper.matrix);
        continue;
      }

      const routeIndex = Math.floor(i / particlesPerRoute);
      const indexInRoute = i % particlesPerRoute;

      const curve = routeCurves[routeIndex];
      const curveLength = routeLengths[routeIndex] ?? 1;
      const speedBoost = status === "success" ? 1.15 : status === "error" ? 0.6 : 0.85;
      const speedUnits = 0.62 * speedBoost * globalSpeed;
      const t = ((elapsed * speedUnits) / curveLength + indexInRoute / particlesPerRoute) % 1;
      const pos = sampleArcPoint(curve, t);

      helper.position.set(pos[0], pos[1], pos[2]);
      helper.scale.setScalar(0.008 + (indexInRoute % 3) * 0.0018);
      helper.updateMatrix();
      packetRef.current.setMatrixAt(i, helper.matrix);
    }

    packetRef.current.instanceMatrix.needsUpdate = true;
  });

  const color = status === "error" ? "#ff5f57" : "#29a8ff";
  return (
    <instancedMesh ref={packetRef} args={[undefined, undefined, count]}>
      <sphereGeometry args={[1, 6, 6]} />
      <meshBasicMaterial color={color} />
    </instancedMesh>
  );
}

function TransactionBurstPackets({
  status,
  path,
  pathLengthValue,
  animationSpeed,
  transferActive
}: {
  status: ExecutionStatus;
  path: [number, number, number][] | null;
  pathLengthValue: number;
  animationSpeed: number;
  transferActive?: boolean;
}) {
  const packetRef = useRef<THREE.InstancedMesh>(null);
  const helper = useMemo(() => new THREE.Object3D(), []);
  const burstStartRef = useRef<number | null>(null);
  const count = 18;

  useFrame(({ clock }) => {
    if (!packetRef.current || !path) return;

    if (!transferActive) {
      burstStartRef.current = null;
      for (let i = 0; i < count; i += 1) {
        helper.position.set(999, 999, 999);
        helper.scale.setScalar(0);
        helper.updateMatrix();
        packetRef.current.setMatrixAt(i, helper.matrix);
      }
      packetRef.current.instanceMatrix.needsUpdate = true;
      return;
    }

    if (burstStartRef.current === null) {
      burstStartRef.current = clock.elapsedTime;
    }

    const activeCount = status === "success" ? 10 : status === "error" ? 6 : 8;
    const elapsed = clock.elapsedTime - burstStartRef.current;
    const globalSpeed = Math.max(0.2, animationSpeed);
    const speedBoost = status === "success" ? 1.15 : status === "error" ? 0.6 : 0.85;
    const speedUnits = 0.825 * globalSpeed * speedBoost;
    const head = (elapsed * speedUnits) / Math.max(pathLengthValue, 1e-6);
    const spacingUnits = status === "error" ? 0.3 : 0.22;
    const spacing = spacingUnits / Math.max(pathLengthValue, 1e-6);

    for (let i = 0; i < count; i += 1) {
      if (i >= activeCount) {
        helper.position.set(999, 999, 999);
        helper.scale.setScalar(0);
        helper.updateMatrix();
        packetRef.current.setMatrixAt(i, helper.matrix);
        continue;
      }

      const t = head - i * spacing;
      if (t < 0 || t > 1.2) {
        helper.position.set(999, 999, 999);
        helper.scale.setScalar(0);
        helper.updateMatrix();
        packetRef.current.setMatrixAt(i, helper.matrix);
        continue;
      }
      const sampledT = Math.min(t, 1);
      const pos = sampleArcPoint(path, sampledT);
      helper.position.set(pos[0], pos[1], pos[2]);
      const baseScale = (status === "error" ? 0.009 : 0.012) + (i % 2) * 0.002;
      const destinationFade = t > 0.86 ? Math.max(0, (1.2 - t) / 0.34) : 1;
      const sourceFade = sampledT < 0.08 ? Math.max(0, sampledT / 0.08) : 1;
      helper.scale.setScalar(baseScale * destinationFade * sourceFade);
      helper.updateMatrix();
      packetRef.current.setMatrixAt(i, helper.matrix);
    }

    packetRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={packetRef} args={[undefined, undefined, count]}>
      <sphereGeometry args={[1, 10, 10]} />
      <meshBasicMaterial color={status === "error" ? "#ff5f57" : "#ffb300"} />
    </instancedMesh>
  );
}

function GlobeCore({ status }: { status: ExecutionStatus }) {
  const wireColor = status === "error" ? "#ff5f57" : "#55b490";

  return (
    <mesh>
      <sphereGeometry args={[GLOBE_RADIUS, 72, 72]} />
      <meshBasicMaterial
        color={wireColor}
        wireframe
        transparent
        opacity={status === "error" ? 0.36 : 0.05}
        depthWrite={false}
      />
    </mesh>
  );
}

function PulsingNode({
  position,
  status
}: {
  position: [number, number, number];
  status: ExecutionStatus;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const seed = useMemo(() => position[0] * 13.37 + position[1] * 7.91 + position[2] * 5.33, [position]);
  const phase = useMemo(() => (Math.abs(seed) % 1) * Math.PI * 2, [seed]);
  const rate = useMemo(() => 0.9 + ((Math.abs(seed * 1.73) % 1) * 0.75), [seed]);
  const amp = useMemo(() => 0.1 + ((Math.abs(seed * 2.41) % 1) * 0.08), [seed]);

  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const pulse = (Math.sin(clock.elapsedTime * rate + phase) + 1) * 0.5;
    const scale = 1 + amp * pulse * 0.45;
    meshRef.current.scale.setScalar(scale);
    const material = meshRef.current.material as THREE.MeshStandardMaterial;
    material.emissiveIntensity = status === "error" ? 0.62 + pulse * 0.52 : 0.78 + pulse * 0.58;
  });

  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[NODE_RADIUS, 12, 12]} />
      <meshStandardMaterial
        color={status === "error" ? "#ff8b86" : "#00ff9d"}
        emissive={status === "error" ? "#ff5f57" : "#00ff9d"}
        emissiveIntensity={0.9}
      />
    </mesh>
  );
}

export function MainframeNetworkScene({
  status,
  from,
  to,
  animationSpeed,
  zoomDistance,
  containerClassName,
  crtOverlay = true,
  activeTransfers
}: MainframeNetworkSceneProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const latestTransfer = activeTransfers.length > 0 ? activeTransfers[activeTransfers.length - 1] : null;
  const nodePositions = useMemo(() => bankNodes.map((node) => latLonToVec3(node.lat, node.lon, GLOBE_RADIUS)), []);
  const focusPosition = useMemo(() => {
    const focusSource = latestTransfer ? latestTransfer.from : from;
    const index = bankNodes.findIndex((node) => node.name === normalizeNode(focusSource));
    return index >= 0 ? nodePositions[index] : null;
  }, [from, latestTransfer, nodePositions]);
  const routeCurves = useMemo(
    () =>
      routes.map(([fromNode, toNode]) =>
        createArcPoints(nodePositions[fromNode], nodePositions[toNode], ROUTE_BASE_RADIUS, 0.19, 56)
      ),
    [nodePositions]
  );
  const routeLengths = useMemo(() => routeCurves.map((curve) => pathLength(curve)), [routeCurves]);
  const labelQuaternions = useMemo(() => nodePositions.map((position) => computeLabelQuaternion(position)), [nodePositions]);
  const edgeCurveMap = useMemo(() => {
    const map = new Map<string, [number, number, number][]>();
    routes.forEach(([a, b], index) => {
      map.set(edgeKey(a, b), routeCurves[index]);
    });
    return map;
  }, [routeCurves]);
  const transferBursts = useMemo(
    () =>
      activeTransfers
        .map((transfer) => {
          const path = buildStitchedPath(transfer.from, transfer.to, edgeCurveMap);
          if (!path) return null;
          return {
            id: transfer.id,
            status: transfer.status,
            path,
            pathLength: pathLength(path)
          };
        })
        .filter((value): value is { id: number; status: ExecutionStatus; path: [number, number, number][]; pathLength: number } => Boolean(value)),
    [activeTransfers, edgeCurveMap]
  );

  return (
    <div
      className={cn(
        "relative h-[420px] w-full rounded-xl border border-neon/20 bg-black/50",
        crtOverlay && "crt-overlay",
        containerClassName
      )}
    >
      <Canvas camera={{ position: [0, 0.8, zoomDistance], fov: 55 }}>
        <CameraRig
          zoomDistance={zoomDistance}
          focusPosition={focusPosition}
          focusEventId={latestTransfer?.id ?? null}
          controlsRef={controlsRef}
        />
        <ambientLight intensity={0.8} />
        <pointLight position={[4, 4, 5]} intensity={1.2} color={status === "error" ? "#ff5f57" : "#29A8FF"} />
        <GlobeCore status={status} />

        {bankNodes.map((node, index) => (
          <group key={node.name} position={nodePositions[index]}>
            <PulsingNode position={nodePositions[index]} status={status} />
            <group quaternion={labelQuaternions[index]}>
              <Text
                fontSize={0.11}
                position={[0, 0, NODE_RADIUS + 0.095]}
                color="#ffd166"
                anchorX="center"
                anchorY="middle"
                material-depthTest
                material-toneMapped={false}
                frustumCulled={false}
              >
                {node.name}
              </Text>
            </group>
          </group>
        ))}

        {routeCurves.map((points, index) => (
          <Line
            key={`route-${index}`}
            points={points}
            color={status === "error" ? "#8b4a4e" : "#1f7ab8"}
            lineWidth={0.85}
            transparent
            opacity={0.5}
            depthTest
          />
        ))}

        <AmbientRoutePackets
          status={status}
          animationSpeed={animationSpeed}
          routeCurves={routeCurves}
          routeLengths={routeLengths}
        />
        {transferBursts.map((burst) => (
          <TransactionBurstPackets
            key={burst.id}
            status={burst.status}
            path={burst.path}
            pathLengthValue={burst.pathLength}
            animationSpeed={animationSpeed}
            transferActive
          />
        ))}
        <OrbitControls
          ref={controlsRef}
          enablePan={false}
          enableZoom
          minDistance={4.8}
          maxDistance={12}
          autoRotate
          autoRotateSpeed={0.28}
          enableDamping
          dampingFactor={0.08}
        />
      </Canvas>
    </div>
  );
}
