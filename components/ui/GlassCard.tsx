import { Colors, Radius } from "@/constants/theme";
import React from "react";
import { StyleSheet, View, ViewStyle } from "react-native";

interface GlassCardProps {
  children: React.ReactNode;
  style_new?: ViewStyle;
  accent?: "teal" | "amber" | "danger";
}

export const GlassCard = ({children, style_new, accent = "teal"}: GlassCardProps) => {
  const borderColor = accent === "amber" ? "rgba(255,176,48,0.22)" : accent === "danger" ? "rgba(255,77,77,0.22)" : Colors.cardBorder;

  const bgColor = accent === "amber" ? Colors.amberFaint : accent === "danger" ? Colors.dangerFaint : Colors.card;

  return <View style={[styles.card, {backgroundColor: bgColor, borderColor}, style_new]}>{children}</View>;
};

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: 0.5,
    padding: 16,
  },
});
