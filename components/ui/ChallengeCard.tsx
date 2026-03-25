import { Colors, Font, Radius } from "@/constants/theme";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { GlassCard } from "./GlassCard";

interface ChallengeCardProps {
  title: string;
  entryFee: number;
  prize: number;
  participants: number;
  daysLeft: number;
  joined?: boolean;
  onPress?: () => void;
}

export const ChallengeCard = ({title, entryFee, prize, participants, daysLeft, joined = false, onPress}: ChallengeCardProps) => {
  return (
    <GlassCard style={styles.card} accent={joined ? "teal" : "teal"}>
      <View style={styles.top}>
        <Text style={styles.title}>{title}</Text>
        {joined && (
          <View style={styles.joinedBadge}>
            <Text style={styles.joinedText}>JOINED</Text>
          </View>
        )}
      </View>
      <View style={styles.meta}>
        <Text style={styles.metaText}>{participants} participants</Text>
        <Text style={styles.dot}>·</Text>
        <Text style={styles.metaText}>{daysLeft} days left</Text>
      </View>
      <View style={styles.bottom}>
        <View>
          <Text style={styles.prizeLabel}>Prize Pool</Text>
          <Text style={styles.prize}>₹{prize.toLocaleString()}</Text>
        </View>
        {!joined && (
          <TouchableOpacity style={styles.joinBtn} onPress={onPress} activeOpacity={0.8}>
            <Text style={styles.joinText}>Join ₹{entryFee}</Text>
          </TouchableOpacity>
        )}
      </View>
    </GlassCard>
  );
};

const styles = StyleSheet.create({
  card: {
    marginBottom: 12,
  },
  top: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  title: {
    fontSize: 15,
    fontFamily: Font.bold,
    color: Colors.whiteHigh,
    flex: 1,
  },
  joinedBadge: {
    backgroundColor: Colors.tealFaint,
    borderRadius: Radius.full,
    borderWidth: 0.5,
    borderColor: Colors.cardBorder,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  joinedText: {
    fontSize: 9,
    fontFamily: Font.bold,
    color: Colors.teal,
    letterSpacing: 1,
  },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
    gap: 6,
  },
  metaText: {
    fontSize: 11,
    fontFamily: Font.regular,
    color: Colors.whiteMid,
  },
  dot: {
    color: Colors.whiteLow,
    fontSize: 11,
  },
  bottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  prizeLabel: {
    fontSize: 10,
    fontFamily: Font.regular,
    color: Colors.whiteMid,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  prize: {
    fontSize: 20,
    fontFamily: Font.black,
    color: Colors.amber,
    marginTop: 2,
  },
  joinBtn: {
    backgroundColor: Colors.tealFaint,
    borderRadius: Radius.md,
    borderWidth: 0.5,
    borderColor: Colors.cardBorder,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  joinText: {
    fontSize: 13,
    fontFamily: Font.bold,
    color: Colors.teal,
  },
});
