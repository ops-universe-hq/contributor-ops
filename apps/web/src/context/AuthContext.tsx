import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  isSupabaseEnabled: boolean;
  authError: string | null;
  signInWithGitHub: () => Promise<void>;
  signInWithEmail: (email: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  session: null,
  user: null,
  isLoading: false,
  isSupabaseEnabled: false,
  authError: null,
  signInWithGitHub: async () => {},
  signInWithEmail: async () => ({ error: null }),
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) {
      setIsLoading(false);
      return;
    }

    // A stale initial read must not overwrite a newer session event.
    let active = true;
    let changed = false;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      changed = true;
      setSession(nextSession);
      setIsLoading(false);
    });
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active || changed) return;
      setSession(error ? null : data.session);
      if (error) setAuthError("Unable to restore your session. Please sign in again.");
    }).catch(() => {
      if (!active || changed) return;
      setSession(null);
      setAuthError("Unable to restore your session. Please sign in again.");
    }).finally(() => { if (active && !changed) setIsLoading(false); });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  const signInWithGitHub = useCallback(async () => {
    if (!supabase) return;
    setAuthError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "github",
      options: {
        redirectTo: window.location.origin + window.location.pathname,
        scopes: "read:user",
      },
    });
    if (error) throw new Error("GitHub sign-in could not start. Please try again.");
  }, []);

  const signInWithEmail = useCallback(async (email: string): Promise<{ error: string | null }> => {
    if (!supabase) return { error: null };
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin + window.location.pathname },
    });
    return { error: error?.message ?? null };
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    setAuthError(null);
    try {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
      setSession(null);
    } catch {
      setAuthError("Sign-out could not be confirmed. Please retry.");
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        isLoading,
        isSupabaseEnabled: isSupabaseConfigured,
        authError,
        signInWithGitHub,
        signInWithEmail,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
