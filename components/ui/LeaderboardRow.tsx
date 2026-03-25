import { Colors, Font, Radius } from "@/constants/theme";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

interface LeaderboardRowProps {
  rank: number;
  name: string;
  steps: number;
  isYou?: boolean;
}

export const LeaderboardRow = ({rank, name, steps, isYou = false}: LeaderboardRowProps) => {
  const isTop3 = rank <= 3;
  const rankColor = rank === 1 ? "#FFD700" : rank === 2 ? "#C0C0C0" : rank === 3 ? "#CD7F32" : Colors.whiteLow;

  return (
    <View style={[styles.row, isYou && styles.youRow]}>
      <Text style={[styles.rank, {color: rankColor}]}>{isTop3 ? ["🥇", "🥈", "🥉"][rank - 1] : `#${rank}`}</Text>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text>
      </View>
      <Text style={[styles.name, isYou && styles.youText]} numberOfLines={1}>
        {name} {isYou && "(You)"}
      </Text>
      <Text style={[styles.steps, isYou && {color: Colors.teal}]}>{steps.toLocaleString()}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    marginBottom: 6,
    backgroundColor: Colors.whiteFaint,
    gap: 10,
  },
  youRow: {
    backgroundColor: Colors.tealFaint,
    borderWidth: 0.5,
    borderColor: Colors.cardBorder,
  },
  rank: {
    fontSize: 13,
    fontFamily: Font.bold,
    width: 28,
    textAlign: "center",
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: Radius.full,
    backgroundColor: "rgba(0,229,212,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 12,
    fontFamily: Font.bold,
    color: Colors.teal,
  },
  name: {
    flex: 1,
    fontSize: 13,
    fontFamily: Font.regular,
    color: Colors.whiteHigh,
  },
  youText: {
    fontFamily: Font.bold,
    color: Colors.whiteHigh,
  },
  steps: {
    fontSize: 12,
    fontFamily: Font.bold,
    color: Colors.whiteMid,
  },
});
