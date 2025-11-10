import { NativeEventEmitter, NativeModules, Platform } from "react-native";

export type ShakeEventPayload = {
  strength: number;
  timestamp: number;
};

export type ShakeStartOptions = {
  threshold?: number;
  intervalMs?: number;
};

type NativeAlarmShakeModule = {
  start(options?: ShakeStartOptions): Promise<unknown>;
  stop(): Promise<unknown>;
};

const MODULE_NAME = "AlarmShakeModule";
const EVENT_NAME = "AlarmShakeEvent";

const nativeModule = NativeModules[MODULE_NAME] as NativeAlarmShakeModule | undefined;

if (Platform.OS === "android" && !nativeModule) {
  console.warn(`[${MODULE_NAME}] Native module not found. Falling back to manual shake controls.`);
}

const createDummySubscription = () => ({
  remove() {
    // no-op for unsupported platforms
  },
});

let eventEmitter: NativeEventEmitter | null = null;

const getEventEmitter = () => {
  if (!nativeModule) return null;
  if (!eventEmitter) {
    eventEmitter = new NativeEventEmitter(nativeModule as any);
  }
  return eventEmitter;
};

export const ShakeModule = {
  isSupported: Platform.OS === "android" && !!nativeModule,

  start(options?: ShakeStartOptions): Promise<unknown> {
    if (!nativeModule) {
      return Promise.reject(new Error("Shake detection is not available on this platform."));
    }
    const payload: ShakeStartOptions = {};
    if (options && typeof options.threshold === "number") {
      payload.threshold = options.threshold;
    }
    if (options && typeof options.intervalMs === "number") {
      payload.intervalMs = options.intervalMs;
    }
    return nativeModule.start(payload);
  },

  stop(): Promise<unknown> {
    if (!nativeModule) {
      return Promise.resolve();
    }
    return nativeModule.stop();
  },

  addListener(listener: (event: ShakeEventPayload) => void) {
    const emitter = getEventEmitter();
    if (!emitter) {
      return createDummySubscription();
    }
    const subscription = emitter.addListener(EVENT_NAME, listener);
    return subscription;
  },
};
