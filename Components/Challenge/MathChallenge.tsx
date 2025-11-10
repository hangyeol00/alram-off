import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet } from "react-native";

import { AlarmChallengeBridge } from "../../alarm/challengeBridge";
import type { Operator } from "../../services/mathExpressions";
import { generateMathExpression, type GenerationOptions } from "../../services/mathExpressions";

export type MathChallengeSettings = {
  termCount: number;
  includeMultiplication: boolean;
  avoidDivideByOne: boolean;
  maxAttempts: number;
  weights?: Partial<Record<Operator, number>>;
  presencePenalty?: number;
  frequencyPenalty?: number;
};

type Props = {
  settings: MathChallengeSettings;
  snoozeMinutes: number[];
};

const evaluateExpression = (expression: string): number => {
  try {
    const fn = Function(`"use strict"; return (${expression});`);
    const result = fn();
    return typeof result === "number" && Number.isFinite(result) ? result : Number.NaN;
  } catch (error) {
    console.warn("[MathChallenge] Failed to evaluate expression", error);
    return Number.NaN;
  }
};

const toleranceEquals = (a: number, b: number, epsilon = 1e-6): boolean => Math.abs(a - b) <= epsilon;

export const MathChallenge: React.FC<Props> = ({ settings, snoozeMinutes }) => {
  const [input, setInput] = useState<string>("");
  const [attempts, setAttempts] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "success" | "failed" | "snoozed">("idle");
  const readySentRef = useRef(false);

  const generationOptions: GenerationOptions = useMemo(
    () => ({
      includeMultiplication: settings.includeMultiplication,
      avoidDivideByOne: settings.avoidDivideByOne,
      weights: settings.weights,
      presencePenalty: settings.presencePenalty ?? 0,
      frequencyPenalty: settings.frequencyPenalty ?? 0,
    }),
    [settings],
  );

  const expression = useMemo(
    () => generateMathExpression(Math.max(2, Math.round(settings.termCount)), generationOptions),
    [generationOptions, settings.termCount],
  );

  const correctAnswer = useMemo(() => evaluateExpression(expression), [expression]);

  useEffect(() => {
    if (!Number.isFinite(correctAnswer)) {
      AlarmChallengeBridge.fail("수식을 계산할 수 없습니다.");
      setStatus("failed");
      return;
    }
    if (!readySentRef.current) {
      readySentRef.current = true;
      AlarmChallengeBridge.ready();
    }
  }, [correctAnswer]);

  const handleSubmit = () => {
    if (status !== "idle") return;
    const trimmed = input.trim();
    if (!trimmed) {
      setFeedback("정답을 입력해 주세요.");
      return;
    }
    const parsed = Number(trimmed);
    if (Number.isNaN(parsed)) {
      setFeedback("숫자만 입력할 수 있습니다.");
      return;
    }

    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);

    if (toleranceEquals(parsed, correctAnswer)) {
      setStatus("success");
      setFeedback("정답입니다!");
      AlarmChallengeBridge.complete({
        expression,
        userAnswer: String(parsed),
        correctAnswer: String(correctAnswer),
        isCorrect: true,
        attempts: nextAttempts,
        settings: {
          termCount: settings.termCount,
          includeMultiplication: settings.includeMultiplication,
          avoidDivideByOne: settings.avoidDivideByOne,
          maxAttempts: settings.maxAttempts,
          presencePenalty: settings.presencePenalty ?? 0,
          frequencyPenalty: settings.frequencyPenalty ?? 0,
        },
      });
      return;
    }

    if (nextAttempts >= settings.maxAttempts) {
      setStatus("failed");
      AlarmChallengeBridge.fail("수식 문제를 해결하지 못했습니다.");
    } else {
      setFeedback(`틀렸습니다. 다시 시도하세요. (${nextAttempts}/${settings.maxAttempts})`);
    }
  };

  const handleSnooze = () => {
    if (status !== "idle") return;
    const minutes = snoozeMinutes[0] ?? null;
    setStatus("snoozed");
    AlarmChallengeBridge.snooze(minutes);
  };

  const handleGiveUp = () => {
    if (status !== "idle") return;
    setStatus("failed");
    AlarmChallengeBridge.fail("사용자가 문제 풀이를 포기했습니다.");
  };

  const disabled = status !== "idle";
  const snoozeLabel = snoozeMinutes.length > 0 ? `${snoozeMinutes[0]}분 뒤 다시` : "다시 울리기";

  return (
    <View style={styles.container}>
      <Text style={styles.title}>수학 문제를 풀어 알람을 해제하세요</Text>
      <Text style={styles.expression}>{expression} = ?</Text>
      <TextInput
        style={[styles.input, disabled && styles.inputDisabled]}
        value={input}
        editable={!disabled}
        onChangeText={setInput}
        keyboardType="numeric"
        selectionColor="#60a5fa"
        placeholder="정답 입력"
        placeholderTextColor="#9ca3af"
      />
      <Text style={styles.attempts}>시도 {attempts}/{settings.maxAttempts}</Text>
      {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}

      <View style={styles.buttonRow}>
        <Pressable
          style={[styles.button, styles.primaryButton, disabled && styles.buttonDisabled]}
          onPress={handleSubmit}
          disabled={disabled}
        >
          <Text style={styles.buttonLabel}>정답 제출</Text>
        </Pressable>
        <Pressable
          style={[styles.button, styles.secondaryButton, (disabled || snoozeMinutes.length === 0) && styles.buttonDisabled]}
          onPress={handleSnooze}
          disabled={disabled || snoozeMinutes.length === 0}
        >
          <Text style={styles.buttonLabel}>{snoozeLabel}</Text>
        </Pressable>
        <Pressable
          style={[styles.button, styles.ghostButton, disabled && styles.buttonDisabled, styles.lastButton]}
          onPress={handleGiveUp}
          disabled={disabled}
        >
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
    marginBottom: 24,
    textAlign: "center",
  },
  expression: {
    fontSize: 32,
    color: "#facc15",
    fontWeight: "700",
    marginBottom: 16,
  },
  input: {
    width: "100%",
    paddingVertical: 12,
    paddingHorizontal: 16,
    fontSize: 20,
    borderRadius: 8,
    backgroundColor: "#1f2937",
    color: "#f9fafb",
    borderWidth: 1,
    borderColor: "#374151",
  },
  inputDisabled: {
    opacity: 0.6,
  },
  attempts: {
    color: "#9ca3af",
    fontSize: 14,
    marginTop: 8,
  },
  feedback: {
    marginTop: 12,
    color: "#fca5a5",
    fontSize: 16,
    textAlign: "center",
  },
  buttonRow: {
    width: "100%",
    marginTop: 24,
  },
  button: {
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: "center",
    marginBottom: 12,
  },
  primaryButton: {
    backgroundColor: "#2563eb",
  },
  secondaryButton: {
    backgroundColor: "#10b981",
  },
  ghostButton: {
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  buttonLabel: {
    color: "#f9fafb",
    fontSize: 16,
    fontWeight: "600",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  lastButton: {
    marginBottom: 0,
  },
});

export default MathChallenge;
