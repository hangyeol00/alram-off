package com.alarm_project.alarm

import android.os.Handler
import android.os.Looper

object AlarmChallengeCoordinator {
    data class Config(
        val alarmId: String,
        val policyMode: String,
        val policyPayload: String?,
        val snoozeMinutes: List<Int>?,
    )

    data class Result(
        val expression: String?,
        val userAnswer: String?,
        val correctAnswer: String?,
        val isCorrect: Boolean?,
        val attempts: Int?,
        val settings: Map<String, Any?>?,
        val raw: Map<String, Any?>?,
    )

    interface Listener {
        fun onChallengeReady()
        fun onChallengeComplete(result: Result)
        fun onChallengeSnooze(minutes: Int?)
        fun onChallengeFail(reason: String?)
        fun onChallengeExit(reason: String?)
    }

    private val mainHandler = Handler(Looper.getMainLooper())

    @Volatile
    private var config: Config? = null

    @Volatile
    private var listener: Listener? = null

    @Synchronized
    fun setConfig(config: Config?) {
        this.config = config
    }

    @Synchronized
    fun getConfig(): Config? = config

    @Synchronized
    fun attachListener(listener: Listener) {
        this.listener = listener
    }

    @Synchronized
    fun detachListener(listener: Listener) {
        if (this.listener === listener) {
            this.listener = null
        }
    }

    @Synchronized
    fun clear() {
        config = null
        listener = null
    }

    fun notifyReady() {
        listener?.let { target ->
            mainHandler.post { target.onChallengeReady() }
        }
    }

    fun notifyComplete(result: Result) {
        listener?.let { target ->
            mainHandler.post { target.onChallengeComplete(result) }
        }
    }

    fun notifySnooze(minutes: Int?) {
        listener?.let { target ->
            mainHandler.post { target.onChallengeSnooze(minutes) }
        }
    }

    fun notifyFail(reason: String?) {
        listener?.let { target ->
            mainHandler.post { target.onChallengeFail(reason) }
        }
    }

    fun notifyExit(reason: String?) {
        listener?.let { target ->
            mainHandler.post { target.onChallengeExit(reason) }
        }
    }
}
