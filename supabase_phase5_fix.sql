-- Phase 5: Fix - Drop old foreign keys and recreate with auth.users reference
-- Run this in Supabase SQL Editor

-- Drop existing foreign key constraints
ALTER TABLE exercise_logs DROP CONSTRAINT IF EXISTS exercise_logs_user_id_fkey;
ALTER TABLE meal_logs DROP CONSTRAINT IF EXISTS meal_logs_user_id_fkey;
ALTER TABLE water_logs DROP CONSTRAINT IF EXISTS water_logs_user_id_fkey;

-- Recreate foreign keys referencing auth.users instead of profiles
ALTER TABLE exercise_logs ADD CONSTRAINT exercise_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE meal_logs ADD CONSTRAINT meal_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE water_logs ADD CONSTRAINT water_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
