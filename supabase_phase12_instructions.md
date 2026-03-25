# Phase 12: Deploying the Push Notification Engine

We have successfully written the backend code for your new **Push Engine** (`supabase/functions/push-notification/index.ts`). Because of how Supabase works, Edge Functions must be deployed via the command line, and Webhooks must be hooked up in the dashboard.

Follow these 3 exact steps to get it live:

### 1. Deploy the Edge Function
First, you need to link your local code to your Supabase project and deploy it.

Run these commands in your main `zenta` project terminal:

```bash
# 1. Log into Supabase CLI (it will ask you to generate an access token from the dashboard)
npx supabase login

# 2. Link to your project (Replace YOUR_PROJECT_REF with the ID found in your Supabase dashboard URL)
npx supabase link --project-ref YOUR_PROJECT_REF

# 3. Deploy the function
npx supabase functions deploy push-notification --project-ref YOUR_PROJECT_REF
```

### 2. Set Up the Database Webhook Trigger
Now we must tell your database to ping the Edge Function whenever a friend request is sent.

Go to your **Supabase Dashboard**:
1. Go to **Database** (on the left menu) -> **Webhooks**.
2. Click **Create Webhook**.
3. **Name**: `friend_request_push`
4. **Table**: `friendships`
5. **Events**: Select **Insert** only.
6. **Type**: `HTTP Request`.
7. **HTTP Request method**: `POST`.
8. **HTTP Request URL**: `https://YOUR_PROJECT_REF.supabase.co/functions/v1/push-notification`
9. Make sure **HTTP Headers** includes: `Content-Type: application/json`.
10. Click **Create webhook**.

### 3. Verify it works!
Open the Zentra app on a real device, send a friend request to your other test account, and the recipient should instantly receive an Expo Push Notification on their lock screen!
