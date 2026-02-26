import { Minus, Plus } from "lucide-react";

import { MainframeNetworkScene } from "@/components/mainframe/network-scene";
import { Button } from "@/components/ui/button";
import type { ExecutionStatus } from "@/lib/cobol-runtime";

type TransferBurst = {
  id: number;
  from: string;
  to: string;
  status: ExecutionStatus;
};

type VisualizationPanelProps = {
  status: ExecutionStatus;
  amount: number;
  from: string;
  to: string;
  animationSpeed: number;
  onAnimationSpeedChange: (speed: number) => void;
  zoomDistance: number;
  onZoomDistanceChange: (distance: number) => void;
  activeTransfers: TransferBurst[];
};

const speedOptions = [
  { label: "0.4x", value: 0.4 },
  { label: "0.6x", value: 0.6 },
  { label: "0.8x", value: 0.8 },
  { label: "1.0x", value: 1.0 }
];

const nodeCoords: Record<string, { lat: number; lon: number }> = {
  NYC: { lat: 40.7128, lon: -74.006 },
  SFO: { lat: 37.7749, lon: -122.4194 },
  LON: { lat: 51.5072, lon: -0.1276 },
  FRA: { lat: 50.1109, lon: 8.6821 },
  TKY: { lat: 35.6764, lon: 139.6501 },
  SHA: { lat: 31.2304, lon: 121.4737 },
  MUM: { lat: 19.076, lon: 72.8777 },
  MOW: { lat: 55.7558, lon: 37.6173 },
  SGP: { lat: 1.3521, lon: 103.8198 },
  CAI: { lat: 30.0444, lon: 31.2357 },
  JNB: { lat: -26.2041, lon: 28.0473 },
  SAO: { lat: -23.5505, lon: -46.6333 },
  BUE: { lat: -34.6037, lon: -58.3816 },
  SYD: { lat: -33.8688, lon: 151.2093 }
};

function toRadians(value: number): number {
  return value * (Math.PI / 180);
}

function getDistanceKm(from: string, to: string): number {
  const a = nodeCoords[from] ?? nodeCoords.NYC;
  const b = nodeCoords[to] ?? nodeCoords.LON;
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const dLat = lat2 - lat1;
  const dLon = toRadians(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(6371 * c);
}

export function VisualizationPanel({
  status,
  amount,
  from,
  to,
  animationSpeed,
  onAnimationSpeedChange,
  zoomDistance,
  onZoomDistanceChange,
  activeTransfers
}: VisualizationPanelProps) {
  const badgeClass =
    status === "error"
      ? "border-red-500/50 bg-red-500/10 text-red-300"
      : "border-amber/50 bg-amber/10 text-amber";

  const badgeText = status === "error" ? "System Abend" : "Cross-region Wire Active";
  const distanceKm = getDistanceKm(from, to);
  const inFlight = activeTransfers.length;
  const speedProfile = status === "error" ? "Degraded" : status === "success" ? "Healthy" : "Nominal";
  const settlementSeconds = Math.max(2.2, (distanceKm / 4600) * (1.1 / Math.max(0.2, animationSpeed)));
  const stateChipClass =
    status === "error"
      ? "border-red-500/50 bg-red-500/10 text-red-300"
      : status === "success"
        ? "border-neon/50 bg-neon/10 text-neon"
        : "border-electric/50 bg-electric/10 text-electric";

  return (
    <section className="h-full min-h-0 overflow-y-auto rounded-xl border border-neon/25 bg-black/45 p-4">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-mono text-xs uppercase tracking-[0.24em] text-neon">Live Mainframe Visualization</h2>
        <span className={`rounded-full border px-2 py-1 font-mono text-[10px] uppercase tracking-wider ${badgeClass}`}>
          {badgeText}
        </span>
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/40 p-2">
        <div className="flex items-center gap-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-foreground/65">Transfer Speed</p>
          <div className="flex items-center gap-1">
            {speedOptions.map((option) => (
              <Button
                key={option.value}
                variant={Math.abs(animationSpeed - option.value) < 0.001 ? "terminal" : "ghost"}
                className="h-7 rounded-none px-2 text-[10px] uppercase"
                onClick={() => onAnimationSpeedChange(option.value)}
              >
                {option.label}
              </Button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1">
          <p className="mr-1 font-mono text-[10px] uppercase tracking-[0.14em] text-foreground/65">Zoom</p>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => onZoomDistanceChange(Math.min(12, zoomDistance + 0.6))}
          >
            <Minus className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => onZoomDistanceChange(Math.max(4.8, zoomDistance - 0.6))}
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <MainframeNetworkScene
        status={status}
        from={from} // retained for panel summary and future focus logic
        to={to}
        animationSpeed={animationSpeed}
        zoomDistance={zoomDistance}
        containerClassName="h-[520px] rounded-none border-0 bg-transparent"
        activeTransfers={activeTransfers}
      />

      <div className="mt-3 rounded-lg border border-white/10 bg-black/45 p-3">
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-foreground/75">
            Active Flow: {from} to {to}
          </p>
          <span className={`rounded-full border px-2 py-1 font-mono text-[10px] uppercase tracking-wider ${stateChipClass}`}>
            {speedProfile}
          </span>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          <div className="rounded border border-white/10 bg-black/35 p-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-foreground/55">Amount</p>
            <p className="mt-1 font-mono text-xs uppercase tracking-[0.08em] text-amber">USD {amount.toFixed(2)}</p>
          </div>
          <div className="rounded border border-white/10 bg-black/35 p-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-foreground/55">Route Distance</p>
            <p className="mt-1 font-mono text-xs uppercase tracking-[0.08em] text-electric">{distanceKm.toLocaleString()} KM</p>
          </div>
          <div className="rounded border border-white/10 bg-black/35 p-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-foreground/55">In-Flight Transfers</p>
            <p className="mt-1 font-mono text-xs uppercase tracking-[0.08em] text-neon">{inFlight}</p>
          </div>
          <div className="rounded border border-white/10 bg-black/35 p-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-foreground/55">Animation Speed</p>
            <p className="mt-1 font-mono text-xs uppercase tracking-[0.08em] text-electric">{animationSpeed.toFixed(1)}x</p>
          </div>
          <div className="rounded border border-white/10 bg-black/35 p-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-foreground/55">Camera Zoom</p>
            <p className="mt-1 font-mono text-xs uppercase tracking-[0.08em] text-electric">{zoomDistance.toFixed(1)}</p>
          </div>
          <div className="rounded border border-white/10 bg-black/35 p-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-foreground/55">Est. Settlement</p>
            <p className="mt-1 font-mono text-xs uppercase tracking-[0.08em] text-neon">{settlementSeconds.toFixed(1)} SEC</p>
          </div>
        </div>
      </div>
    </section>
  );
}
