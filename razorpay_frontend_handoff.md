# Zentra Razorpay Frontend Integration Handoff

This document details the exact requirements for the Vercel-hosted Landing Page (Frontend) to integrate seamlessly with the new Supabase Edge Functions for Razorpay payments.

## 1. Environment Variables Needed on Vercel
Ensure the following are set in the Vercel Dashboard for the frontend project:
- `NEXT_PUBLIC_SUPABASE_URL`: e.g., `https://gzteuoqireumewxhtxbh.supabase.co`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Your Supabase Anon Key.
- `NEXT_PUBLIC_RAZORPAY_KEY_ID`: Your Razorpay Key ID (e.g., `rzp_live_...` or `rzp_test_...`).

## 2. Step 1: Create the Order (Backend Call)
When a user clicks "Pay" or "Join Challenge", the frontend MUST call the `create-razorpay-order` Edge Function first.

**CRITICAL REQUIREMENT:** The `notes` object must contain `uid` (the user's Supabase ID) and `appName` ("Zentra Challenge" or "Zentra Premium"). The webhook relies on these to credit the right account.

```javascript
// Example API Call from Frontend
const createOrder = async (userId) => {
  const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/create-razorpay-order`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: 100, // Amount in paise (100 = ₹1.00 or $1.00 depending on your currency config)
      currency: "INR",
      notes: { 
        uid: userId, // CRITICAL: The user's Supabase ID
        appName: "Zentra Challenge" // Or "Zentra Premium"
      }
    })
  });
  
  if (!response.ok) {
    throw new Error("Failed to create order");
  }
  
  return await response.json(); // Returns { id: "order_...", amount, currency, keyId, ... }
};
```

## 3. Step 2: Open Razorpay Checkout
Once the order is created, use the returned `order.id` to open the Razorpay modal.

```javascript
// Example Razorpay checkout initialization
const handlePayment = async (order) => {
  const options = {
    key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID, 
    amount: order.amount, 
    currency: order.currency,
    name: "Zentra",
    description: "Join Emerald Showdown",
    order_id: order.id, // CRITICAL: This is the ID from step 1
    handler: function (paymentResponse) {
      // Payment successful!
      // Razorpay will hit the webhook (razorpay-webhook) in the background.
      alert("Payment Successful!");
      
      // Optional: Delay slightly and redirect back to the app via deep link
      // setTimeout(() => { window.location.href = "zentra://"; }, 2000);
    },
    prefill: {
      name: "User Name", // Optional: prefill if you have it
      email: "user@example.com" // Optional
    },
    theme: {
      color: "#3399cc" // Zentra brand color
    }
  };
  
  const rzp = new window.Razorpay(options);
  rzp.open();
};
```

## 4. What the Webhook Does (Backend - Already Implemented)
Once `handler` triggers on the frontend, Razorpay sends a secure `payment.captured` webhook to the Supabase backend.
- The webhook verifies the signature.
- It reads the `uid` and `appName` from the payment notes.
- It creates the `challenge_participants` record or updates the `profiles` subscription status.
- It logs the transaction in `wallet_transactions`.

**Frontend Developers:** You do NOT need to update the database after payment. Just handle the UI success state and let the backend webhook do the rest securely.
