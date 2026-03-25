-- Supabase Schema for Zentra

-- 1. Users Extension Table (Profiles)
CREATE TABLE public.profiles (
  id UUID REFERENCES auth.users(id) PRIMARY KEY,
  email TEXT NOT NULL,
  display_name TEXT NOT NULL,
  avatar_url TEXT,
  wallet_balance DECIMAL(10, 2) DEFAULT 0.00,
  total_steps INTEGER DEFAULT 0,
  total_earned DECIMAL(10, 2) DEFAULT 0.00,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for Profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public profiles are viewable by everyone." ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users can update own profile." ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- 2. Daily Steps Table
CREATE TABLE public.daily_steps (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  step_count INTEGER DEFAULT 0,
  goal_met BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, date)
);

-- Enable RLS for Daily Steps
ALTER TABLE public.daily_steps ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own steps." ON public.daily_steps FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own steps." ON public.daily_steps FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own steps." ON public.daily_steps FOR UPDATE USING (auth.uid() = user_id);

-- 3. Challenges Table
CREATE TABLE public.challenges (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  start_date TIMESTAMPTZ NOT NULL,
  end_date TIMESTAMPTZ NOT NULL,
  step_goal INTEGER NOT NULL,
  prize_pool DECIMAL(10, 2) DEFAULT 0.00,
  entry_fee DECIMAL(10, 2) DEFAULT 0.00,
  participants_count INTEGER DEFAULT 0,
  status TEXT DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'active', 'completed')),
  type TEXT DEFAULT 'daily' CHECK (type IN ('daily', 'weekend', 'monthly')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for Challenges (Read Only for public)
ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Challenges are viewable by everyone." ON public.challenges FOR SELECT USING (true);

-- 4. Challenge Participants Table
CREATE TABLE public.challenge_participants (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  challenge_id UUID REFERENCES public.challenges(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  current_steps INTEGER DEFAULT 0,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'eliminated', 'won')),
  UNIQUE(challenge_id, user_id)
);

-- Enable RLS for Challenge Participants
ALTER TABLE public.challenge_participants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants are viewable by everyone." ON public.challenge_participants FOR SELECT USING (true);
CREATE POLICY "Users can join challenges." ON public.challenge_participants FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own participant record." ON public.challenge_participants FOR UPDATE USING (auth.uid() = user_id);

-- 5. Wallet Transactions Table
CREATE TABLE public.wallet_transactions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  challenge_id UUID REFERENCES public.challenges(id) ON DELETE SET NULL,
  amount DECIMAL(10, 2) NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('add', 'deduct')),
  title TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for Wallet Transactions
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own transactions." ON public.wallet_transactions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own transactions." ON public.wallet_transactions FOR INSERT WITH CHECK (auth.uid() = user_id);

-- DB Triggers for Updating Staked amount and specific counts could be added here later.
