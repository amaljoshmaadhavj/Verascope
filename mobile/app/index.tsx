import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

export default function Index() {
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Text style={styles.title}>VerifyX-AI</Text>
          <Text style={styles.subtitle}>Secure Identity Verification</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Get Started</Text>
          <Text style={styles.cardDescription}>
            Complete liveness verification to receive your verifiable credential
          </Text>
          <TouchableOpacity
            style={styles.button}
            onPress={() => router.push('/(verify)/liveness')}
          >
            <Text style={styles.buttonText}>Get Started</Text>
          </TouchableOpacity>
        </View>

        {/* Side-by-side buttons with icons */}
        <View style={styles.row}>
          <TouchableOpacity
            style={styles.halfCard}
            onPress={() => router.push('/(wallet)/vault')}
          >
            <Ionicons name="wallet-outline" size={32} color="#0066ff" style={styles.icon} />
            <Text style={styles.halfCardTitle}>Your Credentials</Text>
            <Text style={styles.halfCardDesc}>View your vault</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.halfCard}
            onPress={() => router.push('/(scan)/scan')}
          >
            <Ionicons name="qr-code-outline" size={32} color="#0066ff" style={styles.icon} />
            <Text style={styles.halfCardTitle}>Scan QR Code</Text>
            <Text style={styles.halfCardDesc}>Share credentials</Text>
          </TouchableOpacity>
        </View>

        {/* Logged in applications view */}
        <View style={styles.card}>
          <View style={styles.rowCenter}>
            <Ionicons name="apps-outline" size={28} color="#0066ff" style={{ marginRight: 16 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Logged in applications</Text>
              <Text style={styles.cardDescription}>
                Manage sites connected to your VerifyX-AI account
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.buttonSecondary}
            onPress={() => router.push('/(wallet)/applications')}
          >
            <Text style={styles.buttonTextSecondary}>View Applications</Text>
          </TouchableOpacity>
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
  scrollContent: {
    padding: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
    marginTop: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#888888',
  },
  card: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
    gap: 12,
  },
  rowCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  halfCard: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 8,
  },
  halfCardTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 6,
    textAlign: 'center',
  },
  cardDescription: {
    fontSize: 14,
    color: '#aaaaaa',
    lineHeight: 20,
  },
  halfCardDesc: {
    fontSize: 12,
    color: '#aaaaaa',
    textAlign: 'center',
  },
  button: {
    backgroundColor: '#0066ff',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 24,
    alignItems: 'center',
    marginTop: 16,
  },
  buttonSecondary: {
    backgroundColor: '#2a2a2a',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333333',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  buttonTextSecondary: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});
