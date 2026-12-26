'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from 'react';
import { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { Profile } from '@/lib/types';

interface AuthContextValue {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  isConfigured: boolean;
  pendingNoteRequests: number;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshPendingRequests: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  loading: true,
  isConfigured: isSupabaseConfigured,
  pendingNoteRequests: 0,
  signOut: async () => {},
  refreshProfile: async () => {},
  refreshPendingRequests: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [pendingNoteRequests, setPendingNoteRequests] = useState<number>(0);

  const loadProfile = useCallback(async (uid: string) => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from('profiles')
      .select('id, username, display_name, cf_handle, bio, start_date, created_at, updated_at')
      .eq('id', uid)
      .maybeSingle();

    if (!error && data) {
      setProfile(data as Profile);
    }
  }, []);

  const loadPendingCount = useCallback(async (uid: string) => {
    if (!supabase) return;
    const { count, error } = await supabase
      .from('note_requests')
      .select('id', { count: 'exact', head: true })
      .eq('owner_id', uid)
      .eq('status', 'pending');

    if (!error && typeof count === 'number') {
      setPendingNoteRequests(count);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user?.id) {
      await loadProfile(user.id);
    }
  }, [user, loadProfile]);

  const refreshPendingRequests = useCallback(async () => {
    if (user?.id) {
      await loadPendingCount(user.id);
    } else {
      setPendingNoteRequests(0);
    }
  }, [user, loadPendingCount]);

  useEffect(() => {
    if (!supabase) {
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const sessionUser = data.session?.user ?? null;
      setUser(sessionUser);
      if (sessionUser) {
        Promise.all([loadProfile(sessionUser.id), loadPendingCount(sessionUser.id)]).finally(() => {
          if (mounted) setLoading(false);
        });
      } else {
        setLoading(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        void loadProfile(nextUser.id);
        void loadPendingCount(nextUser.id);
      } else {
        setProfile(null);
        setPendingNoteRequests(0);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfile, loadPendingCount]);

  // Listen for live incoming note requests (and gently poll on tab focus)
  useEffect(() => {
    if (!supabase || !user?.id) return;
    const uid = user.id;

    const channel = supabase
      .channel(`note-requests-${uid}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'note_requests',
          filter: `owner_id=eq.${uid}`,
        },
        () => {
          void loadPendingCount(uid);
        }
      )
      .subscribe();

    const handleFocus = () => {
      void loadPendingCount(uid);
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      window.removeEventListener('focus', handleFocus);
      void supabase?.removeChannel(channel);
    };
  }, [user?.id, loadPendingCount]);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setPendingNoteRequests(0);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isConfigured: isSupabaseConfigured,
        pendingNoteRequests,
        signOut,
        refreshProfile,
        refreshPendingRequests,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
