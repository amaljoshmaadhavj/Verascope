import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import QRCode from 'react-native-qrcode-svg';
import { getVC, getVCClaims, extractDOBFromVC, getCurrentYear } from '../../lib/vc';
import { useZKProof } from '../../lib/useZKProof';

export default function ShareScreen() {
  const params = useLocalSearchParams();
  const [vc, setVC] = useState<any>(null);
  const [qrData, setQrData] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const { generateProof, WebView: ZKWebView, stage } = useZKProof();

  useEffect(() => {
    loadVCAndGenerateQR();
  }, [params.vcId]);

  const loadVCAndGenerateQR = async () => {
    try {
      const vcId = params.vcId as string;
      const storedVC = await getVC(vcId);

      if (!storedVC) {
        Alert.alert('Error', 'Credential not found');
        router.back();
        return;
      }

      setVC(storedVC);

      const dobYear = extractDOBFromVC(storedVC.payload);

      let zkProof = null;
      if (dobYear) {
        const currentYear = getCurrentYear();
        const age = currentYear - dobYear;
        if (age >= 18) {
          zkProof = await generateProof({ birthYear: dobYear, currentYear });
        } else {
          Alert.alert('Age Requirement Not Met', 'You must be 18 or older to share this credential with age verification.');
        }
      }

      const payload = {
        vc: storedVC.vc,
        nonce: Date.now().toString(),
        timestamp: new Date().toISOString(),
        zkProof: zkProof ? {
          proof: zkProof.proof,
          publicSignals: zkProof.publicSignals,
        } : null,
      };

      setQrData(JSON.stringify(payload));
    } catch (error) {
      console.error('Error loading VC:', error);
      Alert.alert('Error', 'Failed to load credential');
      router.back();
    } finally {
      setLoading(false);
    }
  };

  const isGenerating = stage && stage !== 'done' && stage !== 'error';

  if (loading) {
    return (
      <View style={styles.container}>
        {ZKWebView}
        <ActivityIndicator size="large" color="#0066ff" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {ZKWebView}
      <View style={styles.header}>
        <Text style={styles.title}>Share Credential</Text>
        <Text style={styles.subtitle}>Scan this QR code to verify your identity</Text>
      </View>

      <View style={styles.qrContainer}>
        {isGenerating ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#0066ff" />
            <Text style={styles.loadingText}>Generating ZK proof...</Text>
            <Text style={styles.stageText}>{stage}</Text>
          </View>
        ) : qrData ? (
          <View style={styles.qrWrapper}>
            <QRCode
              value={qrData}
              size={250}
              color="#ffffff"
              backgroundColor="#000000"
            />
          </View>
        ) : null}
      </View>

      <View style={styles.infoContainer}>
        <Text style={styles.infoTitle}>Credential Details</Text>
        {vc && (
          <>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Issued:</Text>
              <Text style={styles.infoValue}>
                {new Date(vc.issuedAt).toLocaleDateString()}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>ID:</Text>
              <Text style={styles.infoValue}>{vc.id}</Text>
            </View>
          </>
        )}
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.button}
          onPress={() => router.back()}
        >
          <Text style={styles.buttonText}>Done</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  header: {
    padding: 20,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a1a',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#888888',
    textAlign: 'center',
  },
  qrContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingContainer: {
    alignItems: 'center',
  },
  loadingText: {
    color: '#ffffff',
    fontSize: 16,
    marginTop: 16,
  },
  stageText: {
    color: '#888888',
    fontSize: 12,
    marginTop: 8,
  },
  qrWrapper: {
    padding: 20,
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
  },
  infoContainer: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#1a1a1a',
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  infoLabel: {
    fontSize: 14,
    color: '#aaaaaa',
  },
  infoValue: {
    fontSize: 14,
    color: '#ffffff',
    fontWeight: '600',
  },
  actions: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#1a1a1a',
  },
  button: {
    backgroundColor: '#0066ff',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
