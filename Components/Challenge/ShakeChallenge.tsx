import React, { useEffect, useMemo, useRef } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";

import { AlarmChallengeBridge } from "../../alarm/challengeBridge";
import { useShakeDetector } from "../../hooks/useShakeDetector";

export type ShakeChallengeSettings = {
  targetShakes: number;
  threshold?: number;
  intervalMs?: number;
  range?: { min: number; max: number };
};

type Props = {
  settings: ShakeChallengeSettings;
  snoozeMinutes: number[];
};

export const ShakeChallenge: React.FC<Props> = ({ settings, snoozeMinutes }) => {
  const { count, remaining, state, error } = useShakeDetector(settings.targetShakes, {
    threshold: settings.threshold,
    intervalMs: settings.intervalMs,
    autoStop: true,
  });

  const readyRef = useRef(false);
  const completionRef = useRef(false);

  useEffect(() => {
    if (state === "pending") return;

    if (state === "unavailable") {
      if (!completionRef.current) {
        completionRef.current = true;
        AlarmChallengeBridge.fail(error ?? "흔들기 센서를 초기화하지 못했습니다.");
      }
      return;
    }

    if (!readyRef.current) {
      readyRef.current = true;
      AlarmChallengeBridge.ready();
    }
  }, [error, state]);

  useEffect(() => {
    if (completionRef.current) return;
    if (state !== "active") return;
    if (count < settings.targetShakes) return;

    completionRef.current = true;
    AlarmChallengeBridge.complete({
      expression: "shake",
      userAnswer: String(count),
      correctAnswer: String(settings.targetShakes),
      isCorrect: true,
      attempts: count,
      settings: {
        targetShakes: settings.targetShakes,
        threshold: settings.threshold ?? null,
        intervalMs: settings.intervalMs ?? null,
        rangeMin: settings.range?.min ?? null,
        rangeMax: settings.range?.max ?? null,
      },
    });
  }, [count, settings.intervalMs, settings.range?.max, settings.range?.min, settings.targetShakes, settings.threshold, state]);

  const statusMessage = useMemo(() => {
    if (state === "pending") return "센서를 준비하고 있어요...";
    if (state === "active") return "휴대폰을 강하게 흔들어 주세요!";
    return error ?? "흔들기 센서를 사용할 수 없어요.";
  }, [error, state]);

  const handleSnooze = () => {
    const minutes = snoozeMinutes[0] ?? null;
    AlarmChallengeBridge.snooze(minutes);
  };

  const handleGiveUp = () => {
    completionRef.current = true;
    AlarmChallengeBridge.fail("사용자가 흔들기 도전을 포기했습니다.");
  };

  const snoozeDisabled = snoozeMinutes.length === 0;
  const snoozeLabel = snoozeDisabled ? "다시 울리기 사용 불가" : `${snoozeMinutes[0]}분 뒤 다시`;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>휴대폰을 흔들어 알람을 해제하세요</Text>
      <Text style={styles.status}>{statusMessage}</Text>
      <View style={styles.counterRow}>
        <Text style={styles.counterValue}>{count}</Text>
        <Text style={styles.counterTotal}>/{settings.targetShakes}</Text>
      </View>
      <Text style={styles.subtitle}>남은 횟수 {remaining}회</Text>

      <View style={styles.buttonColumn}>
        <Pressable
          style={[styles.secondaryButton, snoozeDisabled && styles.buttonDisabled]}
          onPress={handleSnooze}
          disabled={snoozeDisabled}
        >
          <Text style={styles.buttonLabel}>{snoozeLabel}</Text>
        </Pressable>
        <Pressable style={styles.dangerButton} onPress={handleGiveUp}>
          <Text style={styles.buttonLabel}>포기</Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#111827",
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 20,
    color: "#f9fafb",
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 18,
  },
  status: {
    fontSize: 16,
    color: "#cbd5f5",
    textAlign: "center",
    marginBottom: 22,
  },
  counterRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginBottom: 8,
  },
  counterValue: {
    fontSize: 56,
    fontWeight: "700",
    color: "#60a5fa",
  },
  counterTotal: {
    fontSize: 28,
    color: "#9ca3b8",
    marginLeft: 6,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 16,
    color: "#e2e8f0",
    marginBottom: 28,
  },
  buttonColumn: {
    width: "100%",
  },
  secondaryButton: {
    width: "100%",
    borderRadius: 12,
    paddingVertical: 14,
    backgroundColor: "#2563eb",
    alignItems: "center",
    marginBottom: 12,
  },
  dangerButton: {
    width: "100%",
    borderRadius: 12,
    paddingVertical: 14,
    backgroundColor: "#ef4444",
    alignItems: "center",
  },
  buttonLabel: {
    color: "#f1f5f9",
    fontSize: 16,
    fontWeight: "600",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
});

export default ShakeChallenge;
