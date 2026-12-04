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
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`Academic period: ${periodLabel}. Change`}
        onPress={() => setOpen(!open)}
        style={({ pressed }) => [styles.picker, open && styles.pickerOpen, pressed && styles.pickerPressed]}
      >
        <Icon name="calendar-outline" size={18} color={colors.blue} />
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
  picker: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.soft, borderRadius: 14, padding: 13, borderWidth: 1, borderColor: "rgba(255,255,255,0.8)" },
  pickerOpen: { backgroundColor: "rgba(226,237,255,0.96)", borderColor: "rgba(24,91,221,0.24)", boxShadow: "0 6px 16px rgba(24,91,221,0.12)" },
  pickerPressed: { transform: [{ scale: 0.985 }], backgroundColor: "rgba(215,230,255,0.98)", borderColor: "rgba(24,91,221,0.36)", boxShadow: "0 0 0 4px rgba(24,91,221,0.1), 0 8px 18px rgba(24,91,221,0.16)" },
  text: { flex: 1, fontSize: 14, fontWeight: "600", color: colors.ink },
});
