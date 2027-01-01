import { PerformanceMonitor } from "@react-three/drei";

/** A slow machine loses the shadows and the fine pixels, never the shop. */
export default function Quality({ onSlow }: { onSlow(): void }) {
  // Below 30 frames for a second, and not on the first bad moment.
  return (
    <PerformanceMonitor
      bounds={() => [30, 60]}
      iterations={6}
      onDecline={onSlow}
    />
  );
}
