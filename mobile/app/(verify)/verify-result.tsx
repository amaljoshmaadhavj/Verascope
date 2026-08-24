import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { verifyAgeProof } from '../../lib/zk';
import { saveVC, getAgeFromClaims } from '../../lib/vc';

export default function VerifyResultScreen() {
  const params = useLocalSearchParams();
  const [loading, setLoading] = useState(true);
  const [zkVerified, setZkVerified] = useState<boolean | null>(null);
  const [vcData, setVcData] = useState<any>(null);

  useEffect(() => {
    verifyCredential();
  }, []);

  const verifyCredential = async () => {
    try {
      let vc = null;
      let zkProof = null;

      if (params.vc) {
        vc = JSON.parse(params.vc as string);
      }

      if (params.zkProof) {
        zkProof = JSON.parse(params.zkProof as string);
      }

      setVcData(vc);

      if (zkProof && zkProof.proof && zkProof.publicSignals) {
        const isValid = await verifyAgeProof(zkProof.proof, zkProof.publicSignals);
        setZkVerified(isValid);
      } else {
        setZkVerified(false);
      }
    } catch (error) {
      console.error('Error verifying credential:', error);
      setZkVerified(false);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveCredential = async () => {
    if (!vcData) return;
    
    try {
      const jwt = JSON.stringify(vcData);
      await saveVC(jwt);
      Alert.alert('Success', 'Credential saved to vault!');
      router.replace('/(wallet)/vault');
    } catch (error) {
      console.error('Error saving VC:', error);
      Alert.alert('Error', 'Failed to save credential');
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#0066ff" />
        <Text style={styles.loadingText}>Verifying credential...</Text>
      </View>
    );
  }

  const claims = vcData?.credentialSubject || {};

  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
        <View style={[styles.badge, { backgroundColor: zkVerified ? '#00cc66' : '#ff4444' }]}>
          <Text style={styles.badgeText}>
            {zkVerified ? 'AGE VERIFIED' : 'VERIFICATION FAILED'}
          </Text>
        </View>

        <Text style={styles.title}>
          {zkVerified 
            ? 'Zero-Knowledge Proof Validated' 
            : 'Proof Verification Failed'}
        </Text>
        <Text style={styles.subtitle}>
          {zkVerified 
            ? 'The credential holder is 18+ without revealing their exact age (zero-trust verified on-device)'
            : 'The ZK proof could not be verified. The credential may be tampered or expired.'}
        </Text>

        {vcData && (
          <View style={styles.credentialCard}>
            <Text style={styles.cardTitle}>Credential Details</Text>
            
            {claims.name && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Name:</Text>
                <Text style={styles.infoValue}>{claims.name}</Text>
              </View>
            )}
            
            {(() => {
              const age = getAgeFromClaims(claims);
              return age !== null ? (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Age:</Text>
                  <Text style={styles.infoValue}>{age} years</Text>
                </View>
              ) : null;
            })()}

            {claims.kyc !== undefined && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>KYC Status:</Text>
                <Text style={[styles.infoValue, { color: claims.kyc ? '#00cc66' : '#ff4444' }]}>
                  {claims.kyc ? 'Verified' : 'Not Verified'}
                </Text>
              </View>
            )}

            {zkVerified && (
              <View style={styles.zkBadge}>
                <Text style={styles.zkBadgeText}>
                  🔒 Zero-Knowledge Proof Verified On-Device
                </Text>
              </View>
            )}
          </View>
        )}

        <TouchableOpacity
          style={styles.button}
          onPress={handleSaveCredential}
        >
          <Text style={styles.buttonText}>Save to Vault</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => router.replace('/')}
        >
          <Text style={styles.secondaryButtonText}>Scan Another</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  content: {
    padding: 20,
    alignItems: 'center',
  },
  loadingText: {
    color: '#ffffff',
    marginTop: 16,
    fontSize: 16,
  },
  badge: {
    paddingHorizontal: 24,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 20,
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#888888',
    textAlign: 'center',
    marginBottom: 32,
  },
  credentialCard: {
    width: '100%',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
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
  zkBadge: {
    marginTop: 16,
    padding: 12,
    backgroundColor: '#002200',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#00cc66',
  },
  zkBadgeText: {
    color: '#00cc66',
    fontSize: 14,
    textAlign: 'center',
    fontWeight: '600',
  },
  button: {
    backgroundColor: '#0066ff',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 32,
    marginBottom: 12,
    width: '100%',
    alignItems: 'center',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 32,
    marginBottom: 12,
    width: '100%',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333333',
  },
  secondaryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});