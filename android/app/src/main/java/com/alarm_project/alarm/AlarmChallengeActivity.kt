package com.alarm_project.alarm

import android.annotation.SuppressLint
import android.app.Activity
import android.app.KeyguardManager
import android.os.Build
import android.os.Bundle
import android.util.Log
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.FrameLayout
import android.widget.TextView
import com.alarm_project.R
import com.facebook.react.ReactApplication
import com.facebook.react.ReactRootView

class AlarmChallengeActivity : Activity(), AlarmChallengeCoordinator.Listener {
    private lateinit var reactContainer: FrameLayout
    private lateinit var fallbackContainer: View
    private lateinit var messageView: TextView
    private lateinit var dismissButton: Button
    private lateinit var snoozeButton: Button
    private var reactRootView: ReactRootView? = null
    private var config: AlarmChallengeCoordinator.Config? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Log.d("AlarmChallengeActivity", "onCreate called")
        applyFullScreenFlags()
        applyLockScreenTraits()
        setContentView(R.layout.activity_alarm_challenge)

        val alarmId = intent.getStringExtra("alarm_id")
        if (alarmId.isNullOrEmpty()) {
            Log.e("AlarmChallengeActivity", "Missing alarm_id extra, finishing activity")
            finish()
            return
        }

        val policyMode = intent.getStringExtra("policy_mode") ?: "normal"
        val policyPayload = intent.getStringExtra("policy_payload")
        val snoozeMinutes = intent.getIntegerArrayListExtra("policy_snooze_minutes")?.toList()

        config = AlarmChallengeCoordinator.Config(
            alarmId = alarmId,
            policyMode = policyMode,
            policyPayload = policyPayload,
            snoozeMinutes = snoozeMinutes,
        ).also { AlarmChallengeCoordinator.setConfig(it) }

        AlarmChallengeCoordinator.attachListener(this)
        Log.d("AlarmChallengeActivity", "Attached coordinator listener for mode=$policyMode")

        bindViews()
        startReactApplication()
    }

    private fun bindViews() {
        reactContainer = findViewById(R.id.challengeReactContainer)
        fallbackContainer = findViewById(R.id.challengeFallbackContainer)
        messageView = findViewById(R.id.alarmMessage)
        dismissButton = findViewById(R.id.alarmDismissButton)
        snoozeButton = findViewById(R.id.alarmSnoozeButton)

        fallbackContainer.visibility = View.GONE
        messageView.text = getString(R.string.alarm_running_message)

        config?.snoozeMinutes?.firstOrNull()?.let { minutes ->
            snoozeButton.text = "${minutes}분 뒤 다시"
        }

        dismissButton.setOnClickListener {
            config?.alarmId?.let { AlarmEngineModuleHelper.sendDismiss(this, it) }
            finish()
        }

        snoozeButton.setOnClickListener {
            val minutes = config?.snoozeMinutes?.firstOrNull()
            config?.alarmId?.let { AlarmEngineModuleHelper.sendSnooze(this, it, minutes) }
            finish()
        }
    }

    private fun startReactApplication() {
        val reactApp = application as ReactApplication
        val reactInstanceManager = reactApp.reactNativeHost.reactInstanceManager
        val rootView = ReactRootView(this)
        reactRootView = rootView
        rootView.startReactApplication(reactInstanceManager, "AlarmChallenge", null)
        reactContainer.addView(
            rootView,
            FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT),
        )
        Log.d("AlarmChallengeActivity", "React application started")
    }

    override fun onDestroy() {
        AlarmChallengeCoordinator.detachListener(this)
        AlarmChallengeCoordinator.clear()
        reactRootView?.unmountReactApplication()
        reactRootView = null
        AlarmEngineModuleHelper.sendStopNative(this)
        Log.d("AlarmChallengeActivity", "onDestroy")
        super.onDestroy()
    }

    override fun onChallengeReady() {
        // No-op: RN content already visible by default
    }

    override fun onChallengeComplete(result: AlarmChallengeCoordinator.Result) {
        config?.alarmId?.let { AlarmEngineModuleHelper.sendDismiss(this, it) }
        finish()
    }

    override fun onChallengeSnooze(minutes: Int?) {
        val resolvedMinutes = minutes ?: config?.snoozeMinutes?.firstOrNull()
        config?.alarmId?.let { AlarmEngineModuleHelper.sendSnooze(this, it, resolvedMinutes) }
        finish()
    }

    override fun onChallengeFail(reason: String?) {
        showFallback(reason)
    }

    override fun onChallengeExit(reason: String?) {
        showFallback(reason)
    }

    private fun showFallback(reason: String?) {
        reactRootView?.let { root ->
            reactContainer.removeView(root)
            root.unmountReactApplication()
            reactRootView = null
        }
        fallbackContainer.visibility = View.VISIBLE
        reactContainer.visibility = View.GONE
        if (!reason.isNullOrBlank()) {
            messageView.text = reason
        }
    }

    private fun applyLockScreenTraits() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
            val km = getSystemService(KEYGUARD_SERVICE) as KeyguardManager
            km.requestDismissKeyguard(this, null)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                    WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
                    WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD,
            )
        }
    }

    @SuppressLint("InlinedApi")
    private fun applyFullScreenFlags() {
        window.addFlags(
            WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON or
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
                WindowManager.LayoutParams.FLAG_FULLSCREEN,
        )
    }
}
