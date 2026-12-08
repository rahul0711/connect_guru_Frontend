package expo.modules.smsotp

import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import androidx.core.content.ContextCompat
import com.google.android.gms.auth.api.phone.SmsRetriever
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.android.gms.common.api.Status
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Android SMS User Consent: while the OTP screen is open, Android shows a one-tap prompt
 * ("Allow Connect Guru to read this message?") when the OTP SMS arrives. If the user allows,
 * the message text is sent to JS as `onMessage`; the app takes the 6-digit code from it.
 * No SMS permission and no change to the SMS text are needed. Listening stops after 5 minutes.
 */
class SmsOtpModule : Module() {
  private var receiver: BroadcastReceiver? = null

  override fun definition() = ModuleDefinition {
    Name("SmsOtp")
    Events("onMessage", "onTimeout")

    Function("start") { start() }
    Function("stop") { stop() }

    OnActivityResult { _, payload ->
      if (payload.requestCode != REQUEST_CODE) return@OnActivityResult
      if (payload.resultCode == Activity.RESULT_OK) {
        val message = payload.data?.getStringExtra(SmsRetriever.EXTRA_SMS_MESSAGE)
        if (message != null) sendEvent("onMessage", mapOf("message" to message))
      }
    }

    OnDestroy { stop() }
  }

  private fun start() {
    val activity = appContext.currentActivity ?: return
    stop()
    SmsRetriever.getClient(activity).startSmsUserConsent(null)

    val r = object : BroadcastReceiver() {
      override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != SmsRetriever.SMS_RETRIEVED_ACTION) return
        val extras = intent.extras ?: return
        val status = if (Build.VERSION.SDK_INT >= 33) {
          extras.getParcelable(SmsRetriever.EXTRA_STATUS, Status::class.java)
        } else {
          @Suppress("DEPRECATION") extras.get(SmsRetriever.EXTRA_STATUS) as? Status
        }
        when (status?.statusCode) {
          CommonStatusCodes.SUCCESS -> {
            val consent = if (Build.VERSION.SDK_INT >= 33) {
              extras.getParcelable(SmsRetriever.EXTRA_CONSENT_INTENT, Intent::class.java)
            } else {
              @Suppress("DEPRECATION") extras.getParcelable(SmsRetriever.EXTRA_CONSENT_INTENT)
            }
            val current = appContext.currentActivity
            if (consent != null && current != null) {
              try {
                current.startActivityForResult(consent, REQUEST_CODE)
              } catch (_: Exception) {
                // The prompt couldn't open; the user can still type or paste the code.
              }
            }
          }
          CommonStatusCodes.TIMEOUT -> sendEvent("onTimeout", emptyMap<String, Any>())
        }
      }
    }
    ContextCompat.registerReceiver(
      activity,
      r,
      IntentFilter(SmsRetriever.SMS_RETRIEVED_ACTION),
      SmsRetriever.SEND_PERMISSION,
      null,
      ContextCompat.RECEIVER_EXPORTED,
    )
    receiver = r
  }

  private fun stop() {
    val r = receiver ?: return
    receiver = null
    try {
      appContext.currentActivity?.unregisterReceiver(r)
    } catch (_: Exception) {
    }
  }

  companion object {
    private const val REQUEST_CODE = 0x5E7
  }
}
