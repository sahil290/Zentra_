import { createClient } from "@supabase/supabase-js";

// Declare Deno to fix TypeScript "Cannot find name 'Deno'" errors
declare const Deno: any;


const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Read the raw body as text for signature verification
    const bodyText = await req.text()

    // Verify Webhook Signature (Security)
    const webhookSecret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET')
    const signature = req.headers.get('x-razorpay-signature')

    if (webhookSecret && signature) {
      // Create HMAC SHA256 signature
      const encoder = new TextEncoder()
      const keyData = encoder.encode(webhookSecret)
      const messageData = encoder.encode(bodyText)

      const cryptoKey = await crypto.subtle.importKey(
        'raw',
        keyData,
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['verify']
      )

      // We have to recreate the hex signature to compare because Deno's subtle crypto
      // returns a raw buffer for sign/verify that's hard to compare directly with hex.
      // Easiest is to generate our own expected signature and compare hex strings.
      const signKey = await crypto.subtle.importKey(
        'raw',
        keyData,
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
      )
      const expectedSignatureBuffer = await crypto.subtle.sign('HMAC', signKey, messageData)
      const expectedSignatureHex = Array.from(new Uint8Array(expectedSignatureBuffer))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('')

      if (expectedSignatureHex !== signature) {
        console.error('Invalid Webhook Signature')
        return new Response(JSON.stringify({ error: 'Invalid signature' }), { status: 400 })
      }
    } else if (!webhookSecret) {
      console.warn('RAZORPAY_WEBHOOK_SECRET not set, skipping signature verification.')
    }

    const payload = JSON.parse(bodyText) as any
    const event = payload.event

    // We only care about payment.captured
    if (event === 'payment.captured') {
      const payment = payload.payload.payment.entity
      const { uid, appName, description } = payment.notes

      console.log(`Payment Captured: ${payment.amount / 100} ${payment.currency} (UID: ${uid})`);

      if (!uid) {
        return new Response(JSON.stringify({ error: 'No UID in notes' }), { status: 400 })
      }

      console.log(`Processing ${event} for UID: ${uid}, App: ${appName}`)

      if (appName === 'Zentra Challenge') {
        // Find the active daily challenge
        const { data: activeChallenge } = await supabaseClient
          .from('challenges')
          .select('id')
          .eq('status', 'active')
          .eq('type', 'daily')
          .order('start_date', { ascending: false })
          .single()

        if (activeChallenge) {
          // Register User
          await supabaseClient.from('challenge_participants').insert({
            user_id: uid,
            challenge_id: activeChallenge.id,
            current_steps: 0
          })

          // Log Transaction
          await supabaseClient.from('wallet_transactions').insert({
            user_id: uid,
            amount: payment.amount / 100, // Razorpay uses smallest unit
            type: 'deduct',
            title: description || 'Emerald Showdown Entry'
          })
        }
      } else if (appName === 'Zentra Premium') {
        // Update Subscription Status
        await supabaseClient
          .from('profiles')
          .update({ is_subscribed: true })
          .eq('id', uid)

        // Log Transaction
        await supabaseClient.from('wallet_transactions').insert({
          user_id: uid,
          amount: payment.amount / 100,
          type: 'deduct',
          title: description || 'Premium Subscription'
        })
      }

      return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 })
    }

    return new Response(JSON.stringify({ message: 'Event ignored' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 })

  } catch (error: any) {
    console.error('Webhook Error:', error.message)
    return new Response(JSON.stringify({ error: error.message }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 })
  }
})
