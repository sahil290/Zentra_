import { Colors, Font } from "@/constants/theme";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

interface StepRingProps {
  steps: number;
  goal: number;
  progress: number;
}

export const StepRing = ({steps, goal, progress}: StepRingProps) => {
  const size = 180;
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <View style={styles.container}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke="rgba(255,255,255,0.06)" strokeWidth={strokeWidth} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={Colors.teal}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View style={styles.inner}>
        <Text style={styles.steps}>{steps.toLocaleString()}</Text>
        <Text style={styles.label}>steps</Text>
        <Text style={styles.goal}>/ {goal.toLocaleString()}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
  },
  inner: {
    position: "absolute",
    alignItems: "center",
  },
  steps: {
    fontSize: 32,
    fontFamily: Font.black,
    color: Colors.whiteHigh,
    lineHeight: 36,
  },
  label: {
    fontSize: 12,
    fontFamily: Font.regular,
    color: Colors.whiteMid,
    marginTop: 2,
  },
  goal: {
    fontSize: 11,
    fontFamily: Font.regular,
    color: Colors.whiteLow,
    marginTop: 1,
  },
});
