import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

export async function registerForPushNotificationsAsync() {
  // Expo Go does not support Push Notifications in SDK 53+. 
  // We bypass the module entirely to prevent the app from crashing.
  if (Constants.appOwnership === 'expo') {
    console.warn('Push notifications are ignored inside Expo Go. Use a Custom Dev Client to test them.');
    return null;
  }

  // Use dynamic require so the module is never evaluated if we are in Expo Go
  let Notifications;
  try {
    Notifications = require('expo-notifications');
  } catch (error) {
    return null;
  }

  let token;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#00E5D4',
    });
  }

  if (Device.isDevice) {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    
    if (finalStatus !== 'granted') {
      console.log('Failed to get push token for push notification!');
      return null;
    }
    
    try {
      const projectId =
        Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
        
      if (!projectId) {
         token = (await Notifications.getExpoPushTokenAsync()).data;
      } else {
         token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
      }
    } catch (e: any) {
      console.log('Error getting push token: ', e);
    }
  } else {
    console.log('Must use physical device for Push Notifications');
  }

  return token;
}
