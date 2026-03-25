// Supabase Edge Function: create-razorpay-order
// Generates a secure Razorpay Order ID for server-side authorized payments.
//
// Required Supabase Secrets (set via Supabase Dashboard -> Edge Functions -> Secrets):
//   RAZORPAY_KEY_ID     = rzp_live_XXXXXXXXXXXXXXXX
//   RAZORPAY_KEY_SECRET = XXXXXXXXXXXXXXXXXXXXXXXX


// Declare Deno to fix TypeScript "Cannot find name 'Deno'" errors
declare const Deno: any;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { amount, currency = "INR", notes = {} } = await req.json() as any;

    if (!amount || amount <= 0) {
      return new Response(JSON.stringify({ error: "Invalid amount" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const keyId = Deno.env.get("RAZORPAY_KEY_ID");
    const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");

    if (!keyId || !keySecret) {
      // Diagnostic logging
      if (!keyId) console.error("MISSING SECRET: RAZORPAY_KEY_ID");
      if (!keySecret) console.error("MISSING SECRET: RAZORPAY_KEY_SECRET");

      // Fallback for development: return a simulated order
      console.warn("Razorpay keys not set. Returning simulated order.");
      return new Response(
        JSON.stringify({
          id: `order_SIMULATED_${Date.now()}`,
          amount,
          currency,
          status: "created",
          simulated: true,
          error: "Missing Razorpay Keys in Supabase Secrets",
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Create a real Razorpay order
    const credentials = btoa(`${keyId}:${keySecret}`);
    const rzpAmount = Math.round(amount);
    
    console.log(`Creating Razorpay order: ${rzpAmount} ${currency} (units: smallest)`);
    
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${credentials}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: rzpAmount, // Razorpay expects amount in paisa (integer)
        currency,
        notes,
      }),
    });

    const order = await response.json() as any;
    console.log("Razorpay Response:", JSON.stringify(order, null, 2));

    if (!response.ok) {
      const errorMsg = order.error?.description || "Failed to create Razorpay order";
      const errorStep = order.error?.step || "unknown";
      const errorCode = order.error?.code || "unknown";
      throw new Error(`${errorMsg} (Code: ${errorCode}, Step: ${errorStep})`);
    }

    return new Response(JSON.stringify({ ...order, keyId }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
