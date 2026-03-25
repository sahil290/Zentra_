import { useEffect, useCallback } from 'react';
import { Platform } from 'react-native';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';

/**
 * useHealthSync
 * 
 * Cross-platform hook that requests permission and syncs daily steps
 * from Apple HealthKit (iOS) or Google Fit (Android) into the
 * Supabase `daily_steps` table automatically.
 * 
 * Usage:
 *   // Call once near app root (e.g., in Dashboard) after user is authenticated
 *   useHealthSync();
 */
export function useHealthSync() {
  const { user } = useAuth();

  const syncSteps = useCallback(async () => {
    if (!user) return;

    const today = new Date().toISOString().split('T')[0];
    let nativeSteps = 0;

    try {
      if (Platform.OS === 'ios') {
        // === Apple HealthKit ===
        // Requires: npm install react-native-health
        // And add HealthKit entitlement in your Apple dev portal
        const AppleHealthKit = (await import('react-native-health')).default;
        const PERMS = AppleHealthKit.Constants.Permissions;

        await new Promise<void>((resolve, reject) =>
          AppleHealthKit.initHealthKit(
            { permissions: { read: [PERMS.Steps], write: [] } },
            (err: any) => (err ? reject(err) : resolve())
          )
        );

        nativeSteps = await new Promise<number>((resolve, reject) => {
          const startOfDay = new Date();
          startOfDay.setHours(0, 0, 0, 0);

          AppleHealthKit.getStepCount(
            { date: startOfDay.toISOString() },
            (err: any, result: any) => (err ? reject(err) : resolve(result?.value ?? 0))
          );
        });
      } else if (Platform.OS === 'android') {
        // === Google Fit ===
        // Requires: npm install react-native-google-fit
        const GoogleFit = (await import('react-native-google-fit')).default;
        const { Scopes } = await import('react-native-google-fit');

        const options = {
          scopes: [Scopes.FITNESS_ACTIVITY_READ],
        };

        const authResult = await GoogleFit.authorize(options);
        if (!authResult.success) throw new Error('Google Fit authorization failed');

        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);

        const stepsData: any[] = await GoogleFit.getDailyStepCountSamples({
          startDate: startOfDay.toISOString(),
          endDate: new Date().toISOString(),
        });

        // Find the most complete data source (usually 'estimated_steps')
        const source: any = stepsData.find((s: any) => s.source?.includes('estimated_steps')) ?? stepsData[0];
        const todayEntry: any = source?.steps?.find((s: any) => s.date === today);
        nativeSteps = todayEntry?.value ?? 0;
      }
    } catch (err) {
      // Health kit not available or permission denied — this is expected in simulators
      console.log('[HealthSync] Could not read native steps:', err);
      return;
    }

    if (nativeSteps <= 0) return;

    // Upsert to Supabase
    const { error } = await supabase.from('daily_steps').upsert(
      {
        user_id: user.id,
        date: today,
        step_count: nativeSteps,
        goal_met: nativeSteps >= 10000,
      },
      { onConflict: 'user_id,date', ignoreDuplicates: false }
    );

    if (error) console.error('[HealthSync] Supabase upsert error:', error);
    else console.log(`[HealthSync] Synced ${nativeSteps} steps for ${today}`);
  }, [user]);

  useEffect(() => {
    syncSteps();

    // Refresh every 5 minutes while app is active
    const interval = setInterval(syncSteps, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [syncSteps]);
}
