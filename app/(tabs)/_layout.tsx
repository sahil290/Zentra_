import { Tabs } from "expo-router";
import { Platform, StyleSheet, TouchableOpacity, View, Dimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Colors, Radius } from "@/constants/theme";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BlurView } from "expo-blur";

const SCREEN_WIDTH = Dimensions.get("window").width;

const TAB_ICONS: Record<string, { active: keyof typeof Ionicons.glyphMap; inactive: keyof typeof Ionicons.glyphMap }> = {
  index: { active: "home", inactive: "home-outline" },
  activity: { active: "barbell", inactive: "barbell-outline" },
  leaderboard: { active: "podium", inactive: "podium-outline" },
  results: { active: "trophy", inactive: "trophy-outline" },
  non_wallet: { active: "wallet", inactive: "wallet-outline" },
  profile: { active: "person", inactive: "person-outline" },
};

function CustomTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const safePaddingBottom = Math.max(insets.bottom, Platform.OS === "ios" ? 24 : 10);

  return (
    <View style={styles.tabContainer}>
      <BlurView intensity={60} tint="dark" style={styles.tabBarBlur}>
        <View style={[styles.tabBarInner, { paddingBottom: safePaddingBottom }]}>
          {state.routes.map((route, index) => {
            const isFocused = state.index === index;
            const icons = TAB_ICONS[route.name];
            if (!icons) return null;

            const onPress = () => {
              const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!isFocused && !event.defaultPrevented) navigation.navigate(route.name);
            };

            return (
              <TouchableOpacity key={route.key} activeOpacity={0.7} onPress={onPress} style={styles.tabItem}>
                <Ionicons
                  name={isFocused ? icons.active : icons.inactive}
                  size={24}
                  color={isFocused ? Colors.mint : "rgba(255, 255, 255, 0.35)"}
                />
                {isFocused && <View style={styles.activeDot} />}
              </TouchableOpacity>
            );
          })}
        </View>
      </BlurView>
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: "transparent" } }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="activity" />
      <Tabs.Screen name="leaderboard" />
      <Tabs.Screen name="results" />
      <Tabs.Screen name="non_wallet" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
  },
  tabBarBlur: {
    borderTopWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.15)",
    backgroundColor: "rgba(10, 10, 10, 0.6)",
  },
  tabBarInner: {
    flexDirection: "row",
    paddingTop: 12,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
  },
  activeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.mint,
    marginTop: 6,
  },
});
