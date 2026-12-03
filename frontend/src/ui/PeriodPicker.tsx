// Academic year + semester selector (FR5, FR9).
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { orderedSemesters, useAcademic } from "../core/academic/AcademicContext";
import { Chips, Icon, colors } from "./ui";

export function PeriodPicker() {
  const { data, semester, periodLabel, setSemesterId } = useAcademic();
  const [open, setOpen] = useState(false);
  const options = orderedSemesters(data);
  return (
    <View style={{ gap: 8 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Academic period: ${periodLabel}. Change`}
        onPress={() => setOpen(!open)}
        style={styles.picker}
      >
        <Icon name="calendar-outline" size={18} />
        <Text style={styles.text}>{periodLabel}</Text>
        <Icon name={open ? "chevron-up" : "chevron-down"} size={16} />
      </Pressable>
      {open && (
        <Chips
          items={options.map((o) => o.id)}
          labels={Object.fromEntries(options.map((o) => [o.id, o.label]))}
          value={semester?.id ?? ""}
          onChange={(id) => {
            setSemesterId(id);
            setOpen(false);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  picker: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.soft, borderRadius: 9, padding: 13 },
  text: { flex: 1, fontSize: 14, fontWeight: "600", color: colors.ink },
});
