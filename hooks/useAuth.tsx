import { Session, User } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { registerForPushNotificationsAsync } from '../lib/notifications';

type Profile = {
  id: string;
  email: string;
  display_name: string;
  avatar_url: string | null;
  wallet_balance: number;
  total_steps: number;
  total_earned: number;
  step_goal: number;
  calorie_goal: number;
  water_goal: number;
  exercise_goal: number;
  height_cm: number | null;
  weight_kg: number | null;
  is_subscribed: boolean;
};

type AuthContextType = {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  isLoading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  profile: null,
  isLoading: true,
  signOut: async () => {},
  refreshProfile: async () => {},
});

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchProfile = async (userId: string, email: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
        
      if (error && error.code === 'PGRST116') {
        // Profile not found, let's create it
        const newProfile = {
          id: userId,
          email: email || '',
          display_name: email ? email.split('@')[0] : 'Walker',
          wallet_balance: 0,
          total_steps: 0,
          total_earned: 0,
          step_goal: 10000,
          calorie_goal: 500,
          water_goal: 8,
          exercise_goal: 30,
          height_cm: null,
          weight_kg: null,
          is_subscribed: false,
        };
        const { data: insertedData, error: insertError } = await supabase
          .from('profiles')
          .insert([newProfile])
          .select()
          .single();
          
        if (!insertError && insertedData) setProfile(insertedData);
      } else if (data) {
        setProfile(data);
      }
    } catch (err) {
      console.log('Error fetching/creating profile:', err);
    }
  };

  const initAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    setSession(session);
    setUser(session?.user ?? null);
    
    if (session?.user) {
      await fetchProfile(session.user.id, session.user.email || '');
      const token = await registerForPushNotificationsAsync();
      if (token) {
        await supabase.from('profiles').update({ push_token: token }).eq('id', session.user.id);
      }
    }
    setIsLoading(false);
  };

  useEffect(() => {
    initAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        await fetchProfile(session.user.id, session.user.email || '');
        const token = await registerForPushNotificationsAsync();
        if (token) {
          await supabase.from('profiles').update({ push_token: token }).eq('id', session.user.id);
        }
      } else {
        setProfile(null);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const refreshProfile = async () => {
    if (user) {
      await fetchProfile(user.id, user.email || '');
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ session, user, profile, isLoading, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
