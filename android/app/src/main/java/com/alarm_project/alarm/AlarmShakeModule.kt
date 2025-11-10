package com.alarm_project.alarm

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.SystemClock
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.ReadableType
import com.facebook.react.modules.core.DeviceEventManagerModule
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

class AlarmShakeModule(
    private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext), SensorEventListener, LifecycleEventListener {

    companion object {
        private const val MODULE_NAME = "AlarmShakeModule"
        private const val EVENT_NAME = "AlarmShakeEvent"
        private const val DEFAULT_THRESHOLD_G = 2.5f
        private const val DEFAULT_INTERVAL_MS = 450L
        private const val MIN_THRESHOLD_G = 0.8f
        private const val MAX_THRESHOLD_G = 8.0f
        private const val MIN_INTERVAL_MS = 120L
    }

    private val sensorManager: SensorManager? =
        reactContext.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
    private val accelerometer: Sensor? = sensorManager?.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)

    private var threshold = DEFAULT_THRESHOLD_G
    private var intervalMs = DEFAULT_INTERVAL_MS
    private var listening = false
    private var registered = false
    private var lastShakeAt = 0L

    init {
        reactContext.addLifecycleEventListener(this)
    }

    override fun getName(): String = MODULE_NAME

    @ReactMethod
    fun start(options: ReadableMap?, promise: Promise) {
        if (accelerometer == null || sensorManager == null) {
            promise.reject("no_sensor", "Accelerometer sensor unavailable on this device.")
            return
        }

        threshold = (options?.getDoubleOrNull("threshold") ?: DEFAULT_THRESHOLD_G.toDouble()).toFloat()
        threshold = min(max(threshold, MIN_THRESHOLD_G), MAX_THRESHOLD_G)

        intervalMs = (options?.getDoubleOrNull("intervalMs") ?: DEFAULT_INTERVAL_MS.toDouble()).toLong()
        if (intervalMs < MIN_INTERVAL_MS) intervalMs = MIN_INTERVAL_MS

        listening = true
        lastShakeAt = 0L
        registerListener()

        promise.resolve(true)
    }

    @ReactMethod
    fun stop(promise: Promise) {
        listening = false
        unregisterListener()
        promise.resolve(true)
    }

    override fun onSensorChanged(event: SensorEvent) {
        if (!listening) return
        val gX = event.values[0] / SensorManager.GRAVITY_EARTH
        val gY = event.values[1] / SensorManager.GRAVITY_EARTH
        val gZ = event.values[2] / SensorManager.GRAVITY_EARTH

        val gForce = sqrt(gX * gX + gY * gY + gZ * gZ)
        if (gForce < threshold) return

        val now = SystemClock.elapsedRealtime()
        if (now - lastShakeAt < intervalMs) return
        lastShakeAt = now

        emitShake(gForce.toDouble(), now)
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit

    private fun registerListener() {
        if (registered || !listening || accelerometer == null) return
        sensorManager?.registerListener(this, accelerometer, SensorManager.SENSOR_DELAY_GAME)
        registered = true
    }

    private fun unregisterListener() {
        if (!registered) return
        sensorManager?.unregisterListener(this)
        registered = false
    }

    private fun emitShake(strength: Double, timestamp: Long) {
        if (!reactContext.hasActiveReactInstance()) return
        val payload = Arguments.createMap().apply {
            putDouble("strength", strength)
            putDouble("timestamp", timestamp.toDouble())
        }
        reactContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(EVENT_NAME, payload)
    }

    override fun onHostResume() {
        registerListener()
    }

    override fun onHostPause() {
        unregisterListener()
    }

    override fun onHostDestroy() {
        listening = false
        unregisterListener()
        reactContext.removeLifecycleEventListener(this)
    }

    private fun ReadableMap.getDoubleOrNull(key: String): Double? {
        if (!hasKey(key) || isNull(key)) return null
        return when (getType(key)) {
            ReadableType.Number -> getDouble(key)
            else -> null
        }
    }
}
