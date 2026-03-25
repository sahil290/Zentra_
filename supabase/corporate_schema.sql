-- Corporate Challenges Infrastructure
-- Enables private, organization-scoped challenges for enterprise customers

-- 1. Organizations table (no RLS yet — applied after org_members exists)
CREATE TABLE public.organizations (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  join_code TEXT UNIQUE NOT NULL DEFAULT upper(substring(md5(random()::text) from 1 for 8)),
  owner_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Organization Members table (must exist BEFORE orgs RLS that references it)
CREATE TABLE public.org_members (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(org_id, user_id)
);

-- 3. Now enable RLS on organizations (org_members exists now)
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Orgs are viewable by members." ON public.organizations FOR SELECT USING (
  auth.uid() = owner_id OR
  EXISTS (SELECT 1 FROM public.org_members WHERE org_id = organizations.id AND user_id = auth.uid())
);
CREATE POLICY "Owners can manage orgs." ON public.organizations FOR ALL USING (auth.uid() = owner_id);

-- 4. Enable RLS on org_members
ALTER TABLE public.org_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members can view their org." ON public.org_members FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can join orgs." ON public.org_members FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins can manage members." ON public.org_members FOR DELETE USING (
  EXISTS (SELECT 1 FROM public.org_members m WHERE m.org_id = org_members.org_id AND m.user_id = auth.uid() AND m.role = 'admin')
);

-- 5. Add org_id to challenges (nullable — null = public, set = private corporate)
ALTER TABLE public.challenges ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL;

-- 6. Update challenge visibility RLS (private challenges only visible to org members)
DROP POLICY IF EXISTS "Challenges are viewable by everyone." ON public.challenges;
CREATE POLICY "Public challenges are viewable by all." ON public.challenges FOR SELECT USING (
  org_id IS NULL OR
  EXISTS (SELECT 1 FROM public.org_members WHERE org_id = challenges.org_id AND user_id = auth.uid())
);

