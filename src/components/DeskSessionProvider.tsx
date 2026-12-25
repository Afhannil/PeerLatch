"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export interface DeskSession {
  address: string;
  displayName: string;
  email?: string;
  authMethod: "wallet" | "address" | "email";
  signedInAt: number;
}

interface DeskSessionContextValue {
  session: DeskSession | null;
  ready: boolean;
  signIn: (next: DeskSession) => void;
  signOut: () => void;
}

const STORAGE_KEY = "peerlatch_desk_session_v1";

const DeskSessionContext = createContext<DeskSessionContextValue>({
  session: null,
  ready: false,
  signIn: () => {},
  signOut: () => {},
});

export function DeskSessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<DeskSession | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DeskSession;
        if (parsed?.address) setSession(parsed);
      }
    } catch {
      // ignore storage failure
    } finally {
      setReady(true);
    }
  }, []);

  const signIn = (next: DeskSession) => {
    setSession(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage failure
    }
  };

  const signOut = () => {
    setSession(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage failure
    }
  };

  return (
    <DeskSessionContext.Provider value={{ session, ready, signIn, signOut }}>
      {children}
    </DeskSessionContext.Provider>
  );
}

export function useDeskSession() {
  return useContext(DeskSessionContext);
}
