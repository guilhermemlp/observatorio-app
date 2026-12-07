import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const BANNER_DISMISSED_KEY = 'observatorio:install-banner-dismissed:v1';

let capturedPrompt: BeforeInstallPromptEvent | null = null;
let capturedInstalled = false;
let initializedCapture = false;
const promptListeners = new Set<() => void>();

function notifyListeners() {
  promptListeners.forEach((listener) => listener());
}

export function initPWAInstallCapture() {
  if (initializedCapture || typeof window === 'undefined') return;
  initializedCapture = true;

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    capturedPrompt = e as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    capturedInstalled = true;
    capturedPrompt = null;
    notifyListeners();
  });
}

function checkIsStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function getDeviceInfo() {
  if (typeof window === 'undefined') {
    return {
      isIOS: false,
      isAndroid: false,
      isMobile: false,
      isInAppBrowser: false,
    };
  }

  const ua = window.navigator.userAgent.toLowerCase();
  const isIOS =
    /iphone|ipad|ipod/.test(ua) ||
    (/macintosh/.test(ua) && window.navigator.maxTouchPoints > 1);
  const isAndroid = /android/.test(ua);
  const isInAppBrowser =
    /fban|fbav|instagram|whatsapp|line|micromessenger|wv\)/.test(ua);
  const isCoarseTouchMobile =
    window.matchMedia('(pointer: coarse)').matches && window.innerWidth <= 1024;
  const isMobile = isIOS || isAndroid || /mobile|tablet/.test(ua) || isCoarseTouchMobile;

  return {
    isIOS,
    isAndroid,
    isMobile,
    isInAppBrowser,
  };
}

function readBannerDismissed(): boolean {
  try {
    return window.localStorage.getItem(BANNER_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => capturedPrompt
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(
    () => capturedInstalled || checkIsStandalone()
  );
  const [deviceInfo, setDeviceInfo] = useState(() => getDeviceInfo());
  const [isBannerDismissed, setIsBannerDismissed] = useState<boolean>(() =>
    readBannerDismissed()
  );

  useEffect(() => {
    initPWAInstallCapture();

    const syncState = () => {
      setDeferredPrompt(capturedPrompt);
      if (capturedInstalled || checkIsStandalone()) {
        setIsInstalled(true);
      }
    };

    syncState();
    setDeviceInfo(getDeviceInfo());

    promptListeners.add(syncState);

    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = () => {
      if (checkIsStandalone()) {
        setIsInstalled(true);
      }
    };
    mediaQuery.addEventListener('change', handleDisplayModeChange);

    return () => {
      promptListeners.delete(syncState);
      mediaQuery.removeEventListener('change', handleDisplayModeChange);
    };
  }, []);

  const install = useCallback(async () => {
    const promptEvent = deferredPrompt ?? capturedPrompt;
    if (!promptEvent) return false;
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') {
      capturedInstalled = true;
      capturedPrompt = null;
      setIsInstalled(true);
      setDeferredPrompt(null);
      notifyListeners();
      return true;
    }
    return false;
  }, [deferredPrompt]);

  const dismissBanner = useCallback(() => {
    setIsBannerDismissed(true);
    try {
      window.localStorage.setItem(BANNER_DISMISSED_KEY, '1');
    } catch {
      // Ignore storage failures in restricted browsing modes.
    }
  }, []);

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS: deviceInfo.isIOS,
    isAndroid: deviceInfo.isAndroid,
    isMobile: deviceInfo.isMobile,
    isInAppBrowser: deviceInfo.isInAppBrowser,
    isBannerDismissed,
    dismissBanner,
    install,
  };
}
