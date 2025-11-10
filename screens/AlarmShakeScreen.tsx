import React, { useEffect, useMemo, useRef } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { RouteProp, useNavigation } from "@react-navigation/native";

import { AlarmEngine } from "../alarm/engine";
import type { RootStackParamList } from "../types/navigation.types";
import { useShakeDetector } from "../hooks/useShakeDetector";
import { getRandomShakeTarget, sanitizeShakeTarget } from "../utils/shakeTarget";

type AlarmShakeScreenRoute = RouteProp<RootStackParamList, "AlarmShake">;

type Props = {
  route: AlarmShakeScreenRoute;
};

const AlarmShakeScreen: React.FC<Props> = ({ route }) => {
  const navigation = useNavigation();
  const { alarmId, targetShakes: rawTargetShakes } = route.params;
  const targetShakes = useMemo(() => {
    if (typeof rawTargetShakes === "number" && Number.isFinite(rawTargetShakes)) {
      return sanitizeShakeTarget(rawTargetShakes);
    }
    return getRandomShakeTarget();
  }, [rawTargetShakes]);
  const { count, remaining, state, error, incrementManually } = useShakeDetector(targetShakes, {
    threshold: 2.7,
    intervalMs: 350,
  });
  const completionRef = useRef(false);

  useEffect(() => {
    AlarmEngine.send({ type: "UI_READY", id: alarmId, timestampUtc: Date.now() }).catch(console.error);
    return AlarmEngine.addListener(event => {
      if (event.id === alarmId && event.type === "DISMISSED") {
        navigation.goBack();
      }
    });
  }, [alarmId, navigation]);

  useEffect(() => {
    if (completionRef.current) return;
    if (count < targetShakes) return;
    completionRef.current = true;
    AlarmEngine.send({ type: "DISMISS", id: alarmId }).catch(console.error);
  }, [alarmId, count, targetShakes]);

  const handleManualShake = () => {
    if (state === "active") return;
    incrementManually();
  };

  const handleSnooze = () => {
    AlarmEngine.send({ type: "SNOOZE", id: alarmId }).catch(console.error);
  };

  const statusMessage = useMemo(() => {
    if (state === "pending") return "센서를 준비하고 있어요. 휴대폰을 가만히 두세요.";
    if (state === "active") return "휴대폰을 강하게 흔들어 주세요!";
    return error ?? "센서를 사용할 수 없어 수동 모드로 전환했어요.";
  }, [error, state]);

  const canUseManualButton = state !== "active";

  return (
    <View style={styles.container}>
      <Text style={styles.title}>휴대폰을 흔들어 깨기</Text>
      <Text style={styles.status}>{statusMessage}</Text>
      <View style={styles.counterContainer}>
        <Text style={styles.counterValue}>{count}</Text>
        <Text style={styles.counterTotal}>/{targetShakes}</Text>
      </View>
      <Text style={styles.subtitle}>남은 횟수 {remaining}회</Text>
      {canUseManualButton ? (
        <Pressable style={styles.shakeButton} onPress={handleManualShake}>
          <Text style={styles.shakeLabel}>수동으로 흔들기</Text>
        </Pressable>
      ) : null}
      {!canUseManualButton ? (
        <Text style={styles.helperText}>디바이스를 실제로 흔들어 알람을 해제하세요.</Text>
      ) : null}
      <Pressable style={styles.snoozeButton} onPress={handleSnooze}>
        <Text style={styles.snoozeLabel}>5분만 더</Text>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    backgroundColor: "#0f172a",
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#f8fafc",
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 16,
    color: "#cbd5f5",
    marginBottom: 24,
    textAlign: "center",
  },
  status: {
    fontSize: 16,
    color: "#cbd5f5",
    textAlign: "center",
    marginBottom: 16,
  },
  counterContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginBottom: 12,
  },
  counterValue: {
    fontSize: 48,
    fontWeight: "700",
    color: "#f8fafc",
  },
  counterTotal: {
    fontSize: 24,
    color: "#9ca3c7",
    marginLeft: 4,
    marginBottom: 6,
  },
  shakeButton: {
    width: "80%",
    paddingVertical: 18,
    borderRadius: 999,
    backgroundColor: "#38bdf8",
    alignItems: "center",
    marginBottom: 20,
  },
  shakeLabel: {
    color: "#0f172a",
    fontSize: 18,
    fontWeight: "700",
  },
  helperText: {
    color: "#94a3b8",
    fontSize: 14,
    marginBottom: 16,
    textAlign: "center",
  },
  snoozeButton: {
    width: "80%",
    paddingVertical: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#94a3b8",
    alignItems: "center",
  },
  snoozeLabel: {
    color: "#e2e8f0",
    fontSize: 16,
    fontWeight: "600",
  },
});

export default AlarmShakeScreen;
