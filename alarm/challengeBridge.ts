import { NativeModules, Platform } from "react-native";

const MODULE_NAME = "AlarmChallengeBridge";

type NativeChallengeModule = {
  getConfig(): Promise<ChallengeConfig>;
  ready(): void;
  complete(payload: ChallengeResultPayload): void;
  snooze(minutes?: number | null): void;
  fail(reason?: string | null): void;
  exit(reason?: string | null): void;
};

export type ChallengeConfig = {
  alarmId: string;
  policyMode: string;
  policyPayload?: string | null;
  snoozeMinutes?: number[] | null;
};

export type ChallengeResultPayload = {
  expression: string;
  userAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  attempts: number;
  settings: Record<string, unknown>;
};

const nativeModule = NativeModules[MODULE_NAME] as NativeChallengeModule | undefined;

if (Platform.OS === "android" && !nativeModule) {
  console.warn(`[${MODULE_NAME}] Native module not found. Challenge UI will fall back to native layout.`);
}

const guard = (): NativeChallengeModule => {
  if (!nativeModule) {
    throw new Error(`${MODULE_NAME} is unavailable on this platform.`);
  }
  return nativeModule;
};

export const AlarmChallengeBridge = {
  async getConfig(): Promise<ChallengeConfig> {
    const module = guard();
    return module.getConfig();
  },

  ready(): void {
    guard().ready();
  },

  complete(payload: ChallengeResultPayload): void {
    guard().complete(payload);
  },

  snooze(minutes?: number | null): void {
    guard().snooze(minutes ?? null);
  },

  fail(reason?: string | null): void {
    guard().fail(reason ?? null);
  },

  exit(reason?: string | null): void {
    guard().exit(reason ?? null);
  },
};
