"use client";

import { MainframeNetworkScene } from "@/components/mainframe/network-scene";

export function WorldGlobe() {
  return (
    <MainframeNetworkScene
      status="idle"
      from="NYC"
      to="LON"
      animationSpeed={0.6}
      zoomDistance={7.2}
      crtOverlay={false}
      containerClassName="h-[68vh] min-h-[520px] rounded-none border-0 bg-transparent"
      activeTransfers={[]}
    />
  );
}
