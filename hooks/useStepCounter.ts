import { Pedometer } from 'expo-sensors';
import { useEffect, useState, useRef } from 'react';
import { Platform } from 'react-native';
import { supabase } from '../lib/supabase';
import { useAuth } from './useAuth';

export function useStepCounter() {
  const { user, profile } = useAuth();
  const [isPedometerAvailable, setIsPedometerAvailable] = useState('checking');
  const [currentStepCount, setCurrentStepCount] = useState(0);
  const dailyGoal = profile?.step_goal || 10000;
  
  const lastSyncedRef = useRef(0);
  const currentStepRef = useRef(0);

  // Sync to database
  useEffect(() => {
    if (!user?.id) return;
    
    const syncToDb = async () => {
      const steps = currentStepRef.current;
      if (steps === lastSyncedRef.current || steps === 0) return;
      
      try {
        const today = new Date().toISOString().split('T')[0];
        const { error } = await supabase
          .from('daily_steps')
          .upsert(
            { 
              user_id: user.id, 
              date: today, 
              step_count: steps,
              goal_met: steps >= dailyGoal
            },
            { onConflict: 'user_id,date' }
          );
        
        if (!error) {
          // Update total_steps in profile with the difference since last sync
          const diff = steps - lastSyncedRef.current;
          if (diff > 0) {
            try {
              await supabase.rpc('increment_total_steps', { user_row_id: user.id, step_inc: diff });
            } catch {
              await supabase.from('profiles').update({ total_steps: (profile?.total_steps || 0) + diff }).eq('id', user.id);
            }
          }
          lastSyncedRef.current = steps;
        }

        // Keep the Global Daily Contest synchronized
        await supabase
          .from('challenge_participants')
          .update({ current_steps: steps })
          .match({ user_id: user.id, challenge_id: '00000000-0000-0000-0000-000000000001' });

      } catch (err) {
        console.error('Failed to sync steps', err);
      }
    };

    // Sync every 15 seconds
    const interval = setInterval(syncToDb, 15000);
    
    // Initial sync attempt after 2 seconds
    const timeout = setTimeout(syncToDb, 2000);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [user?.id, dailyGoal]);

  useEffect(() => {
    let subscription: Pedometer.Subscription | null = null;
    let isMock = false;

    const subscribe = async () => {
      const isAvailable = await Pedometer.isAvailableAsync();
      setIsPedometerAvailable(String(isAvailable));

      if (isAvailable) {
        const end = new Date();
        const start = new Date();
        start.setHours(0, 0, 0, 0);

        if (Platform.OS === 'ios') {
          try {
            const pastStepCountResult = await Pedometer.getStepCountAsync(start, end);
            if (pastStepCountResult) {
              setCurrentStepCount(pastStepCountResult.steps);
              currentStepRef.current = pastStepCountResult.steps;
            }
          } catch (error) {
            console.warn('Could not get past steps on iOS', error);
          }
        } else {
          // On Android, restore today's saved steps from DB as baseline
          try {
            const today = new Date().toISOString().split('T')[0];
            const { data } = await supabase
              .from('daily_steps')
              .select('step_count')
              .eq('user_id', user?.id)
              .eq('date', today)
              .single();
            if (data && data.step_count > 0) {
              console.log('Android: Restored baseline from DB:', data.step_count);
              setCurrentStepCount(data.step_count);
              currentStepRef.current = data.step_count;
              lastSyncedRef.current = data.step_count;
            }
          } catch {
            console.log('Android: No baseline found, starting from 0');
          }
        }

        subscription = Pedometer.watchStepCount(result => {
          console.log('Step event received:', result.steps);
          setCurrentStepCount(prev => {
            const newCount = prev + result.steps;
            currentStepRef.current = newCount;
            return newCount;
          });
        });
      } else {
        isMock = true;
      }

      if (isMock) {
        // Mock data for development if pedometer is unavailable (e.g., emulator)
        setCurrentStepCount(3450); 
        currentStepRef.current = 3450;
        
        // Simulate walking disabled per user request
        // const interval = setInterval(() => {
        //   setCurrentStepCount(prev => {
        //     const newCount = prev + 12;
        //     currentStepRef.current = newCount;
        //     return newCount;
        //   });
        // }, 5000);
        // return () => clearInterval(interval);
      }
    };

    subscribe();

    return () => {
      if (subscription) {
        subscription.remove();
      }
    };
  }, []);

  return {
    isPedometerAvailable,
    currentStepCount,
    dailyGoal,
    progress: Math.min(currentStepCount / dailyGoal, 1),
  };
}
