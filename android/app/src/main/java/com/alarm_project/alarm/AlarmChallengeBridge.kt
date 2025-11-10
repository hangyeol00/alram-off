package com.alarm_project.alarm

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.ReadableType
import android.util.Log

class AlarmChallengeBridge(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "AlarmChallengeBridge"

    @ReactMethod
    fun getConfig(promise: Promise) {
        Log.d("AlarmChallengeBridge", "getConfig invoked from JS")
        val config = AlarmChallengeCoordinator.getConfig()
        if (config == null) {
            Log.w("AlarmChallengeBridge", "Challenge config missing")
            promise.reject("challenge_config_missing", "Challenge configuration unavailable.")
            return
        }

        val map = Arguments.createMap().apply {
            putString("alarmId", config.alarmId)
            putString("policyMode", config.policyMode)
            config.policyPayload?.let { putString("policyPayload", it) }
            config.snoozeMinutes?.let { minutes ->
                val array = Arguments.createArray()
                minutes.forEach { value -> array.pushInt(value) }
                putArray("snoozeMinutes", array)
            }
        }

        Log.d("AlarmChallengeBridge", "Delivering config to JS: mode=${config.policyMode}")
        promise.resolve(map)
    }

    @ReactMethod
    fun ready() {
        AlarmChallengeCoordinator.notifyReady()
    }

    @ReactMethod
    fun complete(result: ReadableMap?) {
        val parsed = result?.let { parseResult(it) } ?: AlarmChallengeCoordinator.Result(
            expression = null,
            userAnswer = null,
            correctAnswer = null,
            isCorrect = null,
            attempts = null,
            settings = null,
            raw = null,
        )
        AlarmChallengeCoordinator.notifyComplete(parsed)
    }

    @ReactMethod
    fun snooze(minutes: Double?) {
        val value = minutes?.toInt()
        AlarmChallengeCoordinator.notifySnooze(value)
    }

    @ReactMethod
    fun fail(reason: String?) {
        AlarmChallengeCoordinator.notifyFail(reason)
    }

    @ReactMethod
    fun exit(reason: String?) {
        AlarmChallengeCoordinator.notifyExit(reason)
    }

    private fun parseResult(map: ReadableMap): AlarmChallengeCoordinator.Result {
        val raw = map.toHashMap()
        val settings = map.getMapOrNull("settings")?.toHashMap()?.mapValues { it.value }
        return AlarmChallengeCoordinator.Result(
            expression = map.getStringOrNull("expression"),
            userAnswer = map.getStringOrNull("userAnswer"),
            correctAnswer = map.getStringOrNull("correctAnswer"),
            isCorrect = map.getBooleanOrNull("isCorrect"),
            attempts = map.getIntOrNull("attempts"),
            settings = settings,
            raw = raw,
        )
    }

    private fun ReadableMap.getStringOrNull(key: String): String? {
        return if (hasKey(key) && !isNull(key)) {
            getString(key)
        } else {
            null
        }
    }

    private fun ReadableMap.getIntOrNull(key: String): Int? {
        if (!hasKey(key) || isNull(key)) return null
        return when (getType(key)) {
            ReadableType.Number -> getDouble(key).toInt()
            else -> null
        }
    }

    private fun ReadableMap.getMapOrNull(key: String): ReadableMap? {
        if (!hasKey(key) || isNull(key)) return null
        return if (getType(key) == ReadableType.Map) getMap(key) else null
    }

    private fun ReadableMap.getBooleanOrNull(key: String): Boolean? {
        if (!hasKey(key) || isNull(key)) return null
        return if (getType(key) == ReadableType.Boolean) getBoolean(key) else null
    }
}
