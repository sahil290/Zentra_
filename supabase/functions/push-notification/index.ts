import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

// Declare Deno to fix TypeScript "Cannot find name 'Deno'" errors in non-Deno environments
declare const Deno: any;

interface WebhookPayload {
  type: 'INSERT' | 'UPDATE' | 'DELETE';
  table: string;
  schema: string;
  record: any;
  old_record: any;
}

serve(async (req: Request) => {
  try {
    // Only accept POST requests
    if (req.method !== 'POST') {
      return new Response('Method Not Allowed', { status: 405 });
    }

    const payload: WebhookPayload = await req.json();

    // Only process INSERTs into the friendships table where status is pending
    if (payload.table === 'friendships' && payload.type === 'INSERT' && payload.record.status === 'pending') {
      
      const supabaseAdmin = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
      );

      const senderId = payload.record.user_id;
      const receiverId = payload.record.friend_id;

      // Fetch the sender's display name
      const { data: sender } = await supabaseAdmin
        .from('profiles')
        .select('display_name')
        .eq('id', senderId)
        .single();
        
      // Fetch the receiver's push token
      const { data: receiver } = await supabaseAdmin
        .from('profiles')
        .select('push_token')
        .eq('id', receiverId)
        .single();

      if (receiver?.push_token) {
        const senderName = sender?.display_name || 'Someone';
        
        // Prepare exactly what the native push notification will look like on their phone
        const message = {
          to: receiver.push_token,
          sound: 'default',
          title: 'New Friend Request! 🤝',
          body: `${senderName} wants to step it up with you on Zentra.`,
          data: { route: '/friends', type: 'friend_request', senderId },
        };

        // Fire the notification via Expo's secure Push servers
        const expoResponse = await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Accept-encoding': 'gzip, deflate',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(message),
        });

        const receipt = await expoResponse.json();
        
        return new Response(JSON.stringify({ success: true, receipt }), {
          headers: { 'Content-Type': 'application/json' },
          status: 200,
        });
      } else {
        return new Response(JSON.stringify({ success: false, reason: 'Receiver has no push token.' }), {
          headers: { 'Content-Type': 'application/json' },
          status: 200, // return 200 so the Supabase webhook knows it didn't fail network-wise
        });
      }
    }

    return new Response(JSON.stringify({ message: 'Payload ignored.' }), {
      headers: { 'Content-Type': 'application/json' },
      status: 200,
    });
    
  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { 'Content-Type': 'application/json' },
      status: 400,
    });
  }
});
