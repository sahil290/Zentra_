-- Phase 8: Additional Schema Updates
-- Run in Supabase SQL Editor

-- Add goal and BMI columns to profiles (if not exist)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS step_goal INTEGER DEFAULT 10000;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS calorie_goal INTEGER DEFAULT 500;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS water_goal INTEGER DEFAULT 8;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS exercise_goal INTEGER DEFAULT 30;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS height_cm REAL DEFAULT NULL;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS weight_kg REAL DEFAULT NULL;

-- Ensure daily_steps table exists (should already exist)
CREATE TABLE IF NOT EXISTS daily_steps (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  step_count INTEGER DEFAULT 0,
  goal_met BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, date)
);

ALTER TABLE daily_steps ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can manage own daily_steps" ON daily_steps;
CREATE POLICY "Users can manage own daily_steps" ON daily_steps FOR ALL USING (auth.uid() = user_id);

-- Challenge payout function
-- Call this from your admin panel or via a cron job at contest end
CREATE OR REPLACE FUNCTION process_challenge_payout(challenge_uuid UUID)
RETURNS void AS $$
DECLARE
  winner_id UUID;
  prize_pool NUMERIC;
  participant_count INTEGER;
BEGIN
  -- Count participants
  SELECT COUNT(*) INTO participant_count
  FROM challenge_participants
  WHERE challenge_id = challenge_uuid AND status = 'active';

  IF participant_count = 0 THEN
    RETURN;
  END IF;

  -- Calculate prize pool (entry_fee * count * 0.9 — 10% platform fee)
  prize_pool := 3.99 * participant_count * 0.9;

  -- Find winner (most steps)
  SELECT user_id INTO winner_id
  FROM challenge_participants
  WHERE challenge_id = challenge_uuid AND status = 'active'
  ORDER BY current_steps DESC
  LIMIT 1;

  -- Update winner status
  UPDATE challenge_participants SET status = 'won'
  WHERE challenge_id = challenge_uuid AND user_id = winner_id;

  -- Update loser statuses
  UPDATE challenge_participants SET status = 'lost'
  WHERE challenge_id = challenge_uuid AND user_id != winner_id AND status = 'active';

  -- Credit winner wallet
  UPDATE profiles SET wallet_balance = wallet_balance + prize_pool, total_earned = total_earned + prize_pool
  WHERE id = winner_id;

  -- Log the payout transaction
  INSERT INTO wallet_transactions (user_id, challenge_id, amount, type, title)
  VALUES (winner_id, challenge_uuid, prize_pool, 'credit', 'Challenge Prize: $' || ROUND(prize_pool, 2));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
