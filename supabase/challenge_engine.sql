-- Zentra Challenge Automation Engine
-- This script handles:
-- 1. Finding winners for completed challenges
-- 2. Distributing prize pools to winner wallets
-- 3. Spawning new daily challenges automatically

-- Function to handle payouts
CREATE OR REPLACE FUNCTION public.process_challenge_payouts()
RETURNS void AS $$
DECLARE
    challenge_record RECORD;
    winner_record RECORD;
BEGIN
    -- Loop through active challenges that have reached their end date
    FOR challenge_record IN 
        SELECT * FROM public.challenges 
        WHERE status = 'active' AND end_date <= NOW()
    LOOP
        -- Find the winner (highest steps)
        SELECT * INTO winner_record 
        FROM public.challenge_participants 
        WHERE challenge_id = challenge_record.id 
        ORDER BY current_steps DESC 
        LIMIT 1;

        IF FOUND THEN
            -- 1. Mark participant as won
            UPDATE public.challenge_participants 
            SET status = 'won' 
            WHERE id = winner_record.id;

            -- 2. Credit the winner's wallet
            UPDATE public.profiles 
            SET wallet_balance = wallet_balance + challenge_record.prize_pool,
                total_earned = total_earned + challenge_record.prize_pool
            WHERE id = winner_record.user_id;

            -- 3. Log the transaction
            INSERT INTO public.wallet_transactions (user_id, challenge_id, amount, type, title)
            VALUES (winner_record.user_id, challenge_record.id, challenge_record.prize_pool, 'add', 'WON: ' || challenge_record.title);
        END IF;

        -- 4. Mark challenge as completed
        UPDATE public.challenges 
        SET status = 'completed' 
        WHERE id = challenge_record.id;
    END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to spawn a new daily challenge
CREATE OR REPLACE FUNCTION public.spawn_daily_challenge()
RETURNS public.challenges AS $$
DECLARE
    new_challenge public.challenges;
BEGIN
    INSERT INTO public.challenges (
        title, 
        description, 
        start_date, 
        end_date, 
        step_goal, 
        prize_pool, 
        entry_fee, 
        status, 
        type
    )
    VALUES (
        'Daily Emerald Sprint ' || TO_CHAR(NOW() + INTERVAL '1 day', 'YYYY-MM-DD'),
        'Step up to the challenge! The top walker with at least 10k steps wins the prize pool.',
        (CURRENT_DATE + INTERVAL '1 day')::TIMESTAMPTZ,
        (CURRENT_DATE + INTERVAL '1 day' + INTERVAL '23 hours 59 minutes')::TIMESTAMPTZ,
        10000,
        50.00,
        3.99,
        'upcoming',
        'daily'
    )
    RETURNING * INTO new_challenge;
    
    RETURN new_challenge;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Note: To automate this, you should set up a CRON job in Supabase dashboard 
-- (Project Settings -> API -> SQL Editor) or use pg_cron if available:
-- SELECT cron.schedule('0 0 * * *', 'SELECT process_challenge_payouts(); SELECT spawn_daily_challenge();');
