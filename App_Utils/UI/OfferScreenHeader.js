import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useNavigation } from "@react-navigation/native";

export default function OfferScreenHeader({ title, subtitle, onCreate }) {
  const navigation = useNavigation();
  return (
    <View style={styles.header}>
      <TouchableOpacity
        onPress={() => navigation.goBack()}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        hitSlop={8}
        style={styles.back}
      >
        <Svg width={20} height={20} viewBox="0 0 24 24" accessible={false}>
          <Path d="M15 5l-7 7 7 7" fill="none" stroke="#1e293b" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
        <Text style={styles.backText}>Back</Text>
      </TouchableOpacity>
      <View style={styles.copy}>
        <Text style={styles.title}>{title}</Text>
        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      {!!onCreate && (
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Create new offer" onPress={onCreate} style={styles.create}>
          <Text style={styles.createText}>New offer</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', paddingHorizontal: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  back: { flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingRight: 12 },
  backText: { color: '#1e293b', fontSize: 14, fontWeight: '700', marginLeft: 4 },
  copy: { flex: 1, paddingRight: 8 },
  title: { color: '#0f172a', fontSize: 20, fontWeight: '800' },
  subtitle: { color: '#64748b', fontSize: 13, lineHeight: 19, marginTop: 4 },
  create: { minHeight: 44, justifyContent: 'center', backgroundColor: '#2563eb', borderRadius: 12, paddingHorizontal: 12 },
  createText: { color: '#fff', fontSize: 13, fontWeight: '700' },
});
