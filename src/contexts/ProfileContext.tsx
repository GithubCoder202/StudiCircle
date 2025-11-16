import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { Session, User } from '@supabase/supabase-js';

// This is the shape of our data from the "profiles" table
export type Profile = {
  id: string;
  name: string | null;
  grade_level: string | null;
  school: string | null;
  level: number;
  xp: number;
  streak: number;
  classes: string[];
};

// This is what our context will provide
type ProfileContextType = {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  fetchProfile: () => Promise<void>; // Function to re-fetch profile data
};

// Create the context
const ProfileContext = createContext<ProfileContextType | undefined>(undefined);

// Create the provider component
export const ProfileProvider = ({ children }: { children: React.ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  // This function fetches the profile data from our "profiles" table
  const fetchProfile = async (sessionUser?: User | null) => {
    const userToFetch = sessionUser || user;
    if (!userToFetch) return;

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userToFetch.id)
        .single();

      if (error) {
        console.error('Error fetching profile:', error);
      } else if (data) {
        setProfile(data as Profile);
      }
    } catch (error) {
      console.error('Error in fetchProfile:', error);
    }
  };

  // This useEffect hook runs once on load to get the session
  // and set up the auth state listener
  useEffect(() => {
    const getSession = async () => {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        await fetchProfile(session.user);
      }
      setLoading(false);
    };

    getSession();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        if (session?.user) {
          // User signed in
          await fetchProfile(session.user);
        } else {
          // User signed out
          setProfile(null);
        }
      }
    );

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  const value = {
    session,
    user,
    profile,
    loading,
    fetchProfile, // Expose the refetch function
  };

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
};

// This is a custom hook we'll use to access the profile in any component
export const useProfile = () => {
  const context = useContext(ProfileContext);
  if (context === undefined) {
    throw new Error('useProfile must be used within a ProfileProvider');
  }
  return context;
};