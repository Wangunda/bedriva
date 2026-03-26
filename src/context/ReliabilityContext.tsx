import React, { ReactNode, createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import {
  getNetworkSnapshot,
  markBrowserConnectivity,
  NetworkSnapshot,
  pingBackend,
  subscribeNetworkSnapshot,
} from '../services/networkStatus';

type ReliabilityContextValue = {
  network: NetworkSnapshot;
  refreshConnectivity: () => Promise<boolean>;
};

const ReliabilityContext = createContext<ReliabilityContextValue | undefined>(undefined);

export function ReliabilityProvider({ children }: { children: ReactNode }) {
  const [network, setNetwork] = useState(getNetworkSnapshot());

  useEffect(() => subscribeNetworkSnapshot(setNetwork), []);

  useEffect(() => {
    void pingBackend();
    const intervalId = setInterval(() => {
      void pingBackend();
    }, 30000);

    return () => {
      clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      return;
    }

    const browserWindow = globalThis as typeof globalThis & {
      addEventListener?: (name: string, listener: () => void) => void;
      removeEventListener?: (name: string, listener: () => void) => void;
      navigator?: {
        onLine?: boolean;
      };
    };

    if (typeof browserWindow.addEventListener !== 'function') {
      return;
    }

    const handleOnline = () => {
      markBrowserConnectivity(true);
      void pingBackend();
    };

    const handleOffline = () => {
      markBrowserConnectivity(false);
    };

    if (typeof browserWindow.navigator?.onLine === 'boolean') {
      markBrowserConnectivity(browserWindow.navigator.onLine);
    }

    browserWindow.addEventListener('online', handleOnline);
    browserWindow.addEventListener('offline', handleOffline);

    return () => {
      browserWindow.removeEventListener?.('online', handleOnline);
      browserWindow.removeEventListener?.('offline', handleOffline);
    };
  }, []);

  const value = useMemo<ReliabilityContextValue>(
    () => ({
      network,
      refreshConnectivity: pingBackend,
    }),
    [network]
  );

  return <ReliabilityContext.Provider value={value}>{children}</ReliabilityContext.Provider>;
}

export function useReliabilityContext() {
  const context = useContext(ReliabilityContext);

  if (!context) {
    throw new Error('useReliabilityContext must be used inside ReliabilityProvider.');
  }

  return context;
}
