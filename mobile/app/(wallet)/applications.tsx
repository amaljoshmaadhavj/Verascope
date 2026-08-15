import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

export default function Applications() {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#ffffff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Connected Apps</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.description}>
          These applications have been cryptographically verified and currently have access to your Zero-Knowledge proofs.
        </Text>

        <View style={styles.card}>
          {/* CryptoX App */}
          <View style={styles.appRow}>
            <View style={[styles.appIconContainer, { backgroundColor: 'rgba(247, 147, 26, 0.1)' }]}>
              <Ionicons name="logo-bitcoin" size={24} color="#f7931a" />
            </View>
            <View style={styles.appInfo}>
              <Text style={styles.appName}>CryptoX</Text>
              <Text style={styles.appDate}>Connected recently</Text>
            </View>
            <TouchableOpacity style={styles.revokeButton}>
              <Text style={styles.revokeText}>Revoke</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.divider} />

          {/* BankX App */}
          <View style={styles.appRow}>
            <View style={[styles.appIconContainer, { backgroundColor: 'rgba(0, 112, 224, 0.1)' }]}>
              <Ionicons name="business" size={24} color="#0070E0" />
            </View>
            <View style={styles.appInfo}>
              <Text style={styles.appName}>BankX</Text>
              <Text style={styles.appDate}>Connected today</Text>
            </View>
            <TouchableOpacity style={styles.revokeButton}>
              <Text style={styles.revokeText}>Revoke</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    paddingTop: 10,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  scrollContent: {
    padding: 20,
  },
  description: {
    color: '#aaaaaa',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 24,
  },
  card: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 16,
  },
  appRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  appIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  appInfo: {
    flex: 1,
  },
  appName: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  appDate: {
    color: '#888888',
    fontSize: 12,
  },
  revokeButton: {
    backgroundColor: 'rgba(255, 68, 68, 0.1)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  revokeText: {
    color: '#ff4444',
    fontSize: 14,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    backgroundColor: '#333333',
    marginVertical: 12,
  },
});