import { Colors, Font, Radius } from "@/constants/theme";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

interface StatBoxProps {
  value: string | number;
  label: string;
  accent?: "teal" | "amber";
}

export const StatBox = ({value, label, accent = "teal"}: StatBoxProps) => {
  const color = accent === "amber" ? Colors.amber : Colors.teal;
  const bg = accent === "amber" ? Colors.amberFaint : Colors.tealFaint;
  const border = accent === "amber" ? "rgba(255,176,48,0.18)" : Colors.cardBorder;

  return (
    <View style={[styles.box, {backgroundColor: bg, borderColor: border}]}>
      <Text style={[styles.value, {color}]}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  box: {
    flex: 1,
    borderRadius: Radius.md,
    borderWidth: 0.5,
    padding: 14,
    alignItems: "flex-start",
  },
  value: {
    fontSize: 26,
    fontFamily: Font.black,
    lineHeight: 30,
  },
  label: {
    fontSize: 10,
    fontFamily: Font.regular,
    color: Colors.whiteMid,
    marginTop: 2,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
});
