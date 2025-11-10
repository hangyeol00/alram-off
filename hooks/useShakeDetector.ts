import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

import { ShakeModule, type ShakeStartOptions } from "../alarm/shakeModule";

export type ShakeDetectorState = "pending" | "active" | "unavailable";

type UseShakeDetectorOptions = ShakeStartOptions & {
  autoStop?: boolean;
};

export type ShakeDetectorResult = {
  count: number;
  remaining: number;
  state: ShakeDetectorState;
  error: string | null;
  incrementManually: () => void;
  reset: () => void;
};

const isAndroid = Platform.OS === "android";

export const useShakeDetector = (
  targetShakes: number,
  options: UseShakeDetectorOptions = {},
): ShakeDetectorResult => {
  const detectionTarget = Math.max(1, Math.floor(Number.isFinite(targetShakes) ? targetShakes : 1));
  const [count, setCount] = useState(0);
  const [state, setState] = useState<ShakeDetectorState>(() =>
    ShakeModule.isSupported ? "pending" : "unavailable",
  );
  const [error, setError] = useState<string | null>(() =>
    ShakeModule.isSupported ? null : isAndroid ? "흔들기 센서를 찾을 수 없어요." : "흔들기 모드는 안드로이드에서만 지원돼요.",
  );

  const threshold = typeof options.threshold === "number" ? options.threshold : undefined;
  const intervalMs = typeof options.intervalMs === "number" ? options.intervalMs : undefined;
  const autoStop = options.autoStop ?? true;

  const targetRef = useRef(detectionTarget);
  targetRef.current = detectionTarget;

  useEffect(() => {
    setCount(0);
  }, [detectionTarget]);

  useEffect(() => {
    if (!ShakeModule.isSupported) {
      setState("unavailable");
      if (!isAndroid) {
        setError("흔들기 모드는 안드로이드에서만 지원돼요.");
      }
      return;
    }

    let cancelled = false;
    setState("pending");
    setError(null);

    const subscription = ShakeModule.addListener(() => {
      if (cancelled) return;
      setCount(prev => (prev >= targetRef.current ? prev : prev + 1));
    });

    const startOptions: ShakeStartOptions = {};
    if (typeof threshold === "number") startOptions.threshold = threshold;
    if (typeof intervalMs === "number") startOptions.intervalMs = intervalMs;

    ShakeModule.start(startOptions)
      .then(() => {
        if (cancelled) return;
        setState("active");
        setError(null);
      })
      .catch(err => {
        if (cancelled) return;
        console.warn("[useShakeDetector] Failed to start shake detection", err);
        setState("unavailable");
        setError(err?.message ?? "흔들기 센서를 초기화할 수 없어요.");
        subscription.remove();
      });

    return () => {
      cancelled = true;
      subscription.remove();
      ShakeModule.stop().catch(() => {});
    };
  }, [detectionTarget, threshold, intervalMs]);

  useEffect(() => {
    if (!autoStop || state !== "active") return;
    if (count < detectionTarget) return;
    ShakeModule.stop().catch(() => {});
  }, [autoStop, state, count, detectionTarget]);

  const incrementManually = () => {
    setCount(prev => (prev >= targetRef.current ? prev : prev + 1));
  };

  const reset = () => setCount(0);

  const remaining = Math.max(targetShakes - count, 0);

  return {
    count,
    remaining,
    state,
    error,
    incrementManually,
    reset,
  };
};
