-- Direct Messaging Schema

-- 1. Create messages table
CREATE TABLE IF NOT EXISTS public.messages (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    sender_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    receiver_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    is_read BOOLEAN DEFAULT FALSE
);

-- 2. Enable Realtime
-- Make sure to enable this table in Supabase Dashboard -> Database -> Replication

-- 3. Enable RLS
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies
-- Users can read messages if they are the sender or the receiver
CREATE POLICY "Users can read their own messages" ON public.messages
    FOR SELECT
    USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

-- Users can only insert messages where they are the sender
CREATE POLICY "Users can insert their own messages" ON public.messages
    FOR INSERT
    WITH CHECK (auth.uid() = sender_id);
