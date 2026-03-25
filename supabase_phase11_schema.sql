-- Phase 11 Schema: Push Notifications & Automated Challenge Rotation

-- 1. Add Push Token to Profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS push_token TEXT;

-- 2. Automated Daily Challenge Rotation Function
CREATE OR REPLACE FUNCTION public.daily_challenge_rotation()
RETURNS void AS $$
DECLARE
  current_challenge_id UUID;
  new_challenge_id UUID;
  tomorrow_start TIMESTAMPTZ;
  tomorrow_end TIMESTAMPTZ;
BEGIN
  -- Find the currently active daily challenge
  SELECT id INTO current_challenge_id
  FROM public.challenges
  WHERE status = 'active' AND type = 'daily'
  ORDER BY start_date DESC
  LIMIT 1;

  IF current_challenge_id IS NOT NULL THEN
    -- Process the payout for the active challenge
    PERFORM public.process_challenge_payout(current_challenge_id);

    -- Mark this challenge as completed
    UPDATE public.challenges 
    SET status = 'completed' 
    WHERE id = current_challenge_id;
  END IF;

  -- Calculate the window for the new challenge (next 24 hours UTC)
  tomorrow_start := date_trunc('day', NOW() + INTERVAL '1 day');
  tomorrow_end := tomorrow_start + INTERVAL '24 hours' - INTERVAL '1 second';

  -- Create the new daily challenge
  INSERT INTO public.challenges (title, description, start_date, end_date, step_goal, prize_pool, entry_fee, participants_count, status, type)
  VALUES (
    'Daily Step Challenge - ' || to_char(tomorrow_start, 'Mon DD'),
    'Hit your daily steps and compete globally for the prize pool!',
    tomorrow_start,
    tomorrow_end,
    10000, -- default step goal
    0.00,  -- initial prize pool (increases with entries)
    3.99,  -- standard entry fee
    0,
    'active',
    'daily'
  ) RETURNING id INTO new_challenge_id;
  
  -- (Optional: send a notification webhook here to users announcing the new challenge)

END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. To Schedule this using pg_cron automatically inside Supabase
-- Run this in your Supabase SQL Editor:
-- SELECT cron.schedule('daily_challenge_rotation', '0 0 * * *', $$SELECT public.daily_challenge_rotation();$$);
