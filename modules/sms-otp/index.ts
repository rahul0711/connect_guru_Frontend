/**
 * Reads the OTP from the incoming SMS (Android SMS User Consent; see SmsOtpModule.kt).
 * On iOS and the web there's no module: the code field's `oneTimeCode` autofill does the job.
 */
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import type { EventSubscription } from 'expo-modules-core';

type SmsOtpNative = {
  start(): void;
  stop(): void;
  addListener(event: 'onMessage', fn: (e: { message: string }) => void): EventSubscription;
  addListener(event: 'onTimeout', fn: () => void): EventSubscription;
};

const native = Platform.OS === 'android' ? requireOptionalNativeModule<SmsOtpNative>('SmsOtp') : null;

/** The first run of `length` digits in an SMS ("Your Connect Guru OTP is 482913" → "482913"). */
export function codeFromSms(message: string, length = 6): string | null {
  const m = message.match(new RegExp(`(?:^|\\D)(\\d{${length}})(?!\\d)`));
  return m ? m[1] : null;
}

/**
 * While `active`, waits for the OTP SMS and calls `onCode` with its digits.
 * Change `listenKey` (e.g. after "Resend") to start listening for the next SMS.
 */
export function useSmsOtp(active: boolean, onCode: (code: string) => void, length = 6, listenKey = 0) {
  const cb = useRef(onCode);
  cb.current = onCode;
  useEffect(() => {
    if (!active || !native) return;
    const sub = native.addListener('onMessage', ({ message }) => {
      const code = codeFromSms(message, length);
      if (code) cb.current(code);
    });
    try {
      native.start();
    } catch {
      // No Google Play services: typing or keyboard autofill still works.
    }
    return () => {
      sub.remove();
      try {
        native.stop();
      } catch {}
    };
  }, [active, length, listenKey]);
}
