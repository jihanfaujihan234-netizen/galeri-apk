import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface PermissionViewProps {
  canAskAgain: boolean;
  onRequestPermission: () => void;
}

export function PermissionView({ canAskAgain, onRequestPermission }: PermissionViewProps) {
  return (
    <View style={styles.container}>
      <View style={styles.iconBadge}>
        <Ionicons name="images-outline" size={44} color="#60A5FA" />
      </View>
      <Text style={styles.title}>Akses Galeri Diperlukan</Text>
      <Text style={styles.subtitle}>
        Aplikasi membutuhkan izin untuk membaca foto dan video dari penyimpanan perangkat Anda.
      </Text>

      {canAskAgain ? (
        <Pressable style={styles.button} onPress={onRequestPermission}>
          <Ionicons name="shield-checkmark-outline" size={20} color="#0B0D12" />
          <Text style={styles.buttonText}>Izinkan Akses Media</Text>
        </Pressable>
      ) : (
        <Pressable style={styles.button} onPress={() => Linking.openSettings()}>
          <Ionicons name="settings-outline" size={20} color="#0B0D12" />
          <Text style={styles.buttonText}>Buka Pengaturan Aplikasi</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0D12',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  iconBadge: {
    width: 88,
    height: 88,
    borderRadius: 28,
    backgroundColor: 'rgba(96, 165, 250, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: {
    color: '#F8FAFC',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 10,
    textAlign: 'center',
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginBottom: 28,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#60A5FA',
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 14,
  },
  buttonText: {
    color: '#0B0D12',
    fontSize: 15,
    fontWeight: '700',
  },
});
