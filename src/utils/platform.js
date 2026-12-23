import { Capacitor } from '@capacitor/core';

// Google sign-in is switched off on every platform: the Google provider is
// disabled in the Firebase project, and a native sign-in for the Android app
// is planned (decision 2026-12-23). To bring it back on the web, enable the
// provider in Firebase and set this to true.
export const GOOGLE_LOGIN_ENABLED = false;

// The Google popup login cannot complete inside the Android WebView. Even when
// enabled, the option is offered on the web only until a native sign-in exists.
export const isGoogleLoginAvailable = (
  isNative = Capacitor.isNativePlatform(),
  isEnabled = GOOGLE_LOGIN_ENABLED,
) => isEnabled && !isNative;
