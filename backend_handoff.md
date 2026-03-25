# Zentra Backend Integration Guide

To make the "Paid Challenge Entry" real and secure, your **Landing Page** must call a Supabase Edge Function after a successful payment. 

## 1. Supabase Edge Function (Handoff)
Deploy this function to your Supabase project. This is the **Secure Backend** that will register the user.

**File:** `supabase/functions/process-entry/index.ts`

```typescript
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '' // IMPORTANT: Use Service Role to bypass RLS
    )

    const { userId, challengeId, amount } = await req.json()

    // 1. Double check if user is already in
    const { data: existing } = await supabaseClient
      .from('challenge_participants')
      .select('id')
      .eq('user_id', userId)
      .eq('challenge_id', challengeId)
      .single()

    if (existing) {
      return new Response(JSON.stringify({ error: 'Already joined' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 })
    }

    // 2. Register Participant
    const { error: joinError } = await supabaseClient
      .from('challenge_participants')
      .insert({ 
        user_id: userId, 
        challenge_id: challengeId,
        current_steps: 0 
      })

    if (joinError) throw joinError

    // 3. Log the "Revenue" as a transaction (optional but good for accounting)
    await supabaseClient.from('wallet_transactions').insert({
      user_id: userId,
      amount: amount,
      type: 'add', // We log it so you see the 'entry fee' history
      title: 'Challenge Entry Fee Paid'
    })

    return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 })

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 })
  }
})
```

## 2. Integration on your Landing Page
On your hosted website, after the Razorpay `onSuccess` callback:

```javascript
// Example JS on your landing page
async function onPaymentSuccess(response) {
  // Call your Supabase Edge Function
  const res = await fetch('https://your-project.supabase.co/functions/v1/process-entry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId: queryParams.uid,      // from the URL app sent
      challengeId: queryParams.cid, // from the URL app sent
      amount: queryParams.fee       // from the URL app sent
    })
  });
  
  if (res.ok) {
    // Optionally redirect back to app if desired
    // window.location.href = "zentra://"; 
  }
}
```

## 3. Security
- Use the **Service Role Key** in the Edge Function only.
- Ensure your landing page only calls this function AFTER Razorpay confirms the payment.
