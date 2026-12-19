import { Capacitor } from '@capacitor/core';

// The Google popup login cannot complete inside the Android WebView.
// Until a native sign-in is wired up, the option is offered on the web only.
export const isGoogleLoginAvailable = (isNative = Capacitor.isNativePlatform()) => !isNative;
