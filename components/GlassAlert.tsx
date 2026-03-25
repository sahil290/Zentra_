import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn, FadeOut, SlideInUp, SlideOutDown } from 'react-native-reanimated';
import { Colors, Font, Radius, Shadow } from '@/constants/theme';

const { width } = Dimensions.get('window');

export type AlertType = 'success' | 'error' | 'info' | 'warning';

export interface AlertButton {
  text: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
}

interface AlertOptions {
  title: string;
  message?: string;
  type?: AlertType;
  buttons?: AlertButton[];
}

interface AlertContextType {
  showAlert: (options: AlertOptions) => void;
  showSuccess: (title: string, message?: string) => void;
  showError: (title: string, message?: string) => void;
  showInfo: (title: string, message?: string) => void;
}

const AlertContext = createContext<AlertContextType | null>(null);

const TYPE_CONFIG: Record<AlertType, { icon: string; color: string; bg: string }> = {
  success: { icon: 'checkmark-circle', color: Colors.mint, bg: 'rgba(16,185,129,0.15)' },
  error:   { icon: 'close-circle',     color: '#f87171', bg: 'rgba(248,113,113,0.15)' },
  warning: { icon: 'warning',          color: '#fbbf24', bg: 'rgba(251,191,36,0.15)'  },
  info:    { icon: 'information-circle', color: Colors.mint, bg: 'rgba(16,185,129,0.10)' },
};

export function AlertProvider({ children }: { children: React.ReactNode }) {
  const [visible, setVisible] = useState(false);
  const [opts, setOpts] = useState<Required<AlertOptions>>({
    title: '',
    message: '',
    type: 'info',
    buttons: [{ text: 'OK', style: 'default' }],
  });

  const showAlert = useCallback((options: AlertOptions) => {
    setOpts({
      title: options.title,
      message: options.message ?? '',
      type: options.type ?? 'info',
      buttons: options.buttons?.length ? options.buttons : [{ text: 'OK', style: 'default' }],
    });
    setVisible(true);
  }, []);

  const showSuccess = useCallback((title: string, message?: string) =>
    showAlert({ title, message, type: 'success' }), [showAlert]);

  const showError = useCallback((title: string, message?: string) =>
    showAlert({ title, message, type: 'error' }), [showAlert]);

  const showInfo = useCallback((title: string, message?: string) =>
    showAlert({ title, message, type: 'info' }), [showAlert]);

  const handleButton = (btn: AlertButton) => {
    setVisible(false);
    btn.onPress?.();
  };

  const cfg = TYPE_CONFIG[opts.type];

  return (
    <AlertContext.Provider value={{ showAlert, showSuccess, showError, showInfo }}>
      {children}
      <Modal transparent visible={visible} animationType="none" onRequestClose={() => setVisible(false)}>
        <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(200)} style={styles.backdrop}>
          <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill} />
          <Animated.View entering={SlideInUp.springify().damping(18)} exiting={SlideOutDown.duration(200)} style={styles.card}>
            <BlurView intensity={40} tint="light" style={styles.cardBlur}>
              {/* Icon Header */}
              <View style={[styles.iconWrap, { backgroundColor: cfg.bg }]}>
                <Ionicons name={cfg.icon as any} size={36} color={cfg.color} />
              </View>

              {/* Text */}
              <Text style={styles.title}>{opts.title}</Text>
              {!!opts.message && <Text style={styles.message}>{opts.message}</Text>}

              {/* Separator */}
              <View style={styles.separator} />

              {/* Buttons */}
              <View style={[styles.btnRow, opts.buttons.length === 1 && { justifyContent: 'center' }]}>
                {opts.buttons.map((btn, i) => {
                  const isDestructive = btn.style === 'destructive';
                  const isCancel = btn.style === 'cancel';
                  const isPrimary = !isDestructive && !isCancel;
                  return isPrimary ? (
                    <TouchableOpacity key={i} style={[styles.btn, { flex: opts.buttons.length > 1 ? 1 : undefined, minWidth: 120 }]} onPress={() => handleButton(btn)} activeOpacity={0.85}>
                      <LinearGradient colors={[Colors.mint, Colors.emerald]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.btnPrimary}>
                        <Text style={styles.btnPrimaryText}>{btn.text}</Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity key={i} style={[styles.btn, styles.btnGhost, isDestructive && styles.btnDestructive, { flex: opts.buttons.length > 1 ? 1 : undefined }]} onPress={() => handleButton(btn)} activeOpacity={0.7}>
                      <Text style={[styles.btnGhostText, isDestructive && { color: '#f87171' }]}>{btn.text}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </BlurView>
          </Animated.View>
        </Animated.View>
      </Modal>
    </AlertContext.Provider>
  );
}

export function useAlert() {
  const ctx = useContext(AlertContext);
  if (!ctx) throw new Error('useAlert must be used inside AlertProvider');
  return ctx;
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1, justifyContent: 'center', alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)', padding: 32,
  },
  card: {
    width: width - 64,
    borderRadius: Radius.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    ...Shadow.glow,
  },
  cardBlur: { padding: 28, alignItems: 'center' },
  iconWrap: {
    width: 72, height: 72, borderRadius: 36,
    justifyContent: 'center', alignItems: 'center',
    marginBottom: 20,
    borderWidth: 1, borderColor: Colors.glassBorder,
  },
  title: {
    fontFamily: Font.black, fontSize: 20, color: Colors.white,
    textAlign: 'center', marginBottom: 10, letterSpacing: -0.3,
  },
  message: {
    fontFamily: Font.regular, fontSize: 14, color: Colors.textSecondary,
    textAlign: 'center', lineHeight: 22, marginBottom: 4,
  },
  separator: { width: '100%', height: 1, backgroundColor: Colors.border, marginVertical: 20 },
  btnRow: { flexDirection: 'row', gap: 12, width: '100%' },
  btn: { borderRadius: Radius.full, overflow: 'hidden' },
  btnPrimary: { paddingVertical: 14, paddingHorizontal: 24, alignItems: 'center' },
  btnPrimaryText: { fontFamily: Font.black, fontSize: 13, color: '#FFF', letterSpacing: 1.5 },
  btnGhost: {
    backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1,
    borderColor: Colors.glassBorder, paddingVertical: 14, paddingHorizontal: 16,
    alignItems: 'center',
  },
  btnDestructive: { borderColor: 'rgba(248,113,113,0.3)' },
  btnGhostText: { fontFamily: Font.bold, fontSize: 13, color: Colors.textSecondary },
});
