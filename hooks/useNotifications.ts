import { useState, useEffect } from 'react';
import { Platform } from 'react-native';
// Note: expo-notifications is typically used here, but for this MVP,
// we will mock the notification triggers to prevent needing extra config.

export const useNotifications = () => {
  const [expoPushToken, setExpoPushToken] = useState('');
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);

  useEffect(() => {
    // Mocking notification permission request
    setTimeout(() => {
      setNotificationsEnabled(true);
      setExpoPushToken('Mock-Token-12345');
      
      // Simulate an incoming notification "Reminder: 2k steps left!"
      console.log("[Smart Notifications] Registered successfully for Zentra reminders.");
    }, 1000);
  }, []);

  const sendMockLocalReminder = (title: string, body: string) => {
    console.log(`[Notification Fired] Title: ${title} | Body: ${body}`);
  };

  return {
    expoPushToken,
    notificationsEnabled,
    sendMockLocalReminder,
  };
};
