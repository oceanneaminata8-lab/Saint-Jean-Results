import React, { useState } from "react";
import {
  View,
  Text,
  Image,
  ImageBackground,
  ScrollView,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

export function LandingPage({
  onSignIn,
  onRegister,
}: {
  onSignIn: () => void;
  onRegister: () => void;
}) {
  const { width: windowWidth, height } = useWindowDimensions();
  const [containerWidth, setContainerWidth] = useState(0);
  const width = containerWidth || windowWidth;
  const desktop = width >= 1024;
  const factor = desktop ? 1 : width >= 600 ? 0.9 : 0.72;
  const horizontalPadding = desktop
    ? Math.round(width * 0.12)
    : width >= 600
      ? 40
      : 24;
  const panelWidth = Math.min(
    desktop ? 700 : 660,
    width - horizontalPadding * 2,
  );
  const left = desktop ? horizontalPadding : (width - panelWidth) / 2;
  const font = (size: number) => Math.round(size * factor);
  const icon = (
    name: React.ComponentProps<typeof Ionicons>["name"],
    color: string,
    size = 27,
  ) => <Ionicons name={name} color={color} size={font(size)} />;
  return (
    <ScrollView
      style={s.background}
      contentContainerStyle={s.scrollContent}
      onLayout={({ nativeEvent }) => {
        const measured = nativeEvent.layout.width;
        if (measured > 0)
          setContainerWidth((current) =>
            Math.abs(current - measured) > 0.5 ? measured : current,
          );
      }}
      keyboardShouldPersistTaps="handled"
    >
      <ImageBackground
        source={require("../assets/study-office-background.png")}
        resizeMode="stretch"
        imageStyle={s.backgroundImage}
        style={{
          width: "100%",
          alignSelf: "stretch",
          minHeight: height,
          paddingBottom: desktop ? 180 : 85,
          flexGrow: 1,
        }}
      >
        <View
          style={{
            width: panelWidth,
            marginLeft: left,
            paddingTop: Platform.OS === "web" ? font(13) : font(20),
            gap: font(22),
          }}
        >
          <View
            style={[
              s.row,
              { justifyContent: "space-between", marginBottom: font(7) },
            ]}
          >
            <Image
              source={require("../assets/saint-jean-logo.png")}
              accessibilityLabel="Saint Jean Ingénieur"
              resizeMode="contain"
              style={{ width: font(160), height: font(78) }}
            />
            <Text
              style={{
                fontSize: font(13),
                letterSpacing: font(1.2),
                fontWeight: "800",
                color: "#004CE8",
              }}
            >
              RESULTS APP
            </Text>
          </View>
          <Text
            style={{
              fontSize: font(40),
              lineHeight: font(49),
              fontWeight: "800",
              letterSpacing: -0.8 * factor,
              color: "#102E63",
              marginBottom: font(4),
            }}
          >
            Your progress. Your future.
          </Text>
          <View
            style={{
              backgroundColor: "#0755E8",
              borderRadius: font(20),
              padding: font(35),
              gap: font(23),
            }}
          >
            <View style={[s.row, { gap: font(15) }]}>
              {icon("book-outline", "white", 31)}
              <Text
                style={{
                  fontSize: font(24),
                  lineHeight: font(32),
                  fontWeight: "600",
                  letterSpacing: -0.4 * factor,
                  color: "white",
                }}
              >
                Every result,{"\n"}in one trusted place.
              </Text>
            </View>
            <Text
              style={{
                fontSize: font(20),
                lineHeight: font(31),
                color: "white",
              }}
            >
              The official results app for Institut Universitaire Saint Jean
              students.
            </Text>
            <Text
              style={{ fontSize: font(16), color: "white", marginTop: font(1) }}
            >
              ALL RESULTS FOLLOW ONE JOURNEY
            </Text>
            <Text
              style={{
                fontSize: font(42),
                lineHeight: font(51),
                color: "white",
                fontWeight: "800",
                letterSpacing: -1 * factor,
              }}
            >
              CA → Session → Final
            </Text>
            <View
              style={{
                backgroundColor: "#FFD447",
                alignSelf: "flex-start",
                borderRadius: font(30),
                paddingVertical: font(15),
                paddingHorizontal: font(21),
                marginTop: -font(6),
              }}
            >
              <Text
                style={{
                  fontSize: font(16),
                  fontWeight: "600",
                  color: "#112F64",
                }}
              >
                Published results only
              </Text>
            </View>
          </View>
          <View
            style={{
              padding: font(32),
              borderRadius: font(20),
              backgroundColor: "rgba(214,230,252,0.65)",
              gap: font(17),
            }}
          >
            <View style={[s.row, { gap: font(14) }]}>
              {icon("information-circle-outline", "#0755FF", 28)}
              <Text
                style={{
                  fontSize: font(24),
                  fontWeight: "600",
                  letterSpacing: -0.5 * factor,
                  color: "#12346A",
                  flex: 1,
                }}
              >
                A clear view of your journey
              </Text>
            </View>
            <Text
              style={{
                fontSize: font(20),
                lineHeight: font(31),
                color: "#6682AA",
              }}
            >
              See published marks, follow your semester and check your official
              academic status.
            </Text>
          </View>
          <View style={{ gap: font(21), paddingTop: font(3) }}>
            {[
              ["Verified identity", "Your matricule & email"],
              ["Personal results", "Only you can view them"],
            ].map(([label, value]) => (
              <View
                key={label}
                style={[
                  s.row,
                  { justifyContent: "space-between", gap: font(10) },
                ]}
              >
                <Text style={{ fontSize: font(20), color: "#6985AC" }}>
                  {label}
                </Text>
                <Text
                  style={{
                    fontSize: font(20),
                    fontWeight: "500",
                    color: "#102E63",
                    textAlign: "right",
                  }}
                >
                  {value}
                </Text>
              </View>
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={onSignIn}
            style={({ pressed }) => ({
              minHeight: font(78),
              borderRadius: font(14),
              backgroundColor: "#0755E8",
              justifyContent: "center",
              alignItems: "center",
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <View style={{ position: "absolute", left: font(26) }}>
              {icon("arrow-forward", "white", 32)}
            </View>
            <Text
              style={{ fontSize: font(20), fontWeight: "600", color: "white" }}
            >
              Sign in
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={onRegister}
            style={({ pressed }) => ({
              minHeight: font(76),
              borderRadius: font(14),
              backgroundColor: "rgba(255,255,255,0.85)",
              borderColor: "#C5D9FF",
              borderWidth: 1,
              justifyContent: "center",
              alignItems: "center",
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <View style={{ position: "absolute", left: font(26) }}>
              {icon("person-add-outline", "#0053F6", 29)}
            </View>
            <Text
              style={{
                fontSize: font(20),
                fontWeight: "500",
                color: "#0053F6",
              }}
            >
              Create a student account
            </Text>
          </Pressable>
          <Text
            style={{
              fontSize: font(16),
              lineHeight: font(23),
              color: "#6C87AB",
              textAlign: "center",
              marginTop: font(1),
            }}
          >
            Your account is matched to your official institutional identity.
          </Text>
        </View>
      </ImageBackground>
    </ScrollView>
  );
}
const s = StyleSheet.create({
  background: {
    flex: 1,
    width: "100%",
    alignSelf: "stretch",
    backgroundColor: "#DFEDFB",
  },
  scrollContent: { flexGrow: 1, width: "100%", alignItems: "stretch" },
  backgroundImage: { width: "100%", height: "100%" },
  row: { flexDirection: "row", alignItems: "center" },
});
