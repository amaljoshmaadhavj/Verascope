import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { listVCs, deleteVC, isVCExpired, getVCClaims, StoredVC } from '../../lib/vc';

export default function VaultScreen() {
  const [vcs, setVCs] = useState<StoredVC[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadVCs();
  }, []);

  const loadVCs = async () => {
    try {
      const storedVCs = await listVCs();
      setVCs(storedVCs);
    } catch (error) {
      console.error('Error loading VCs:', error);
      Alert.alert('Error', 'Failed to load credentials');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteVC = async (id: string) => {
    Alert.alert(
      'Delete Credential',
      'Are you sure you want to delete this credential?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteVC(id);
              await loadVCs();
            } catch (error) {
              console.error('Error deleting VC:', error);
              Alert.alert('Error', 'Failed to delete credential');
            }
          },
        },
      ]
    );
  };

  const handleShareVC = (vc: StoredVC) => {
    router.push({
      pathname: '/(wallet)/share',
      params: { vcId: vc.id },
    });
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#0066ff" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Your Credentials</Text>
            <Text style={styles.subtitle}>{vcs.length} credential(s) stored</Text>
          </View>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => router.push('/(wallet)/add-credential')}
          >
            <Text style={styles.addButtonText}>+ Add</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.content}>
        {vcs.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No credentials yet</Text>
            <Text style={styles.emptySubtext}>
              Complete liveness verification to receive your first credential
            </Text>
            <TouchableOpacity
              style={styles.emptyButton}
              onPress={() => router.push('/(verify)/liveness')}
            >
              <Text style={styles.emptyButtonText}>Get Started</Text>
            </TouchableOpacity>
          </View>
        ) : (
          vcs.map((vc) => {
            const claims = getVCClaims(vc);
            const expired = isVCExpired(vc);
            
            return (
              <View key={vc.id} style={[styles.card, expired && styles.cardExpired]}>
                <View style={styles.cardHeader}>
                  <View style={styles.cardTitleContainer}>
                    <Text style={styles.cardTitle}>Verifiable Credential</Text>
                    {expired && (
                      <View style={styles.expiredBadge}>
                        <Text style={styles.expiredBadgeText}>Expired</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.cardDate}>
                    Issued: {new Date(vc.issuedAt).toLocaleDateString()}
                  </Text>
                </View>

                <View style={styles.cardBody}>
                  {claims.name && (
                    <View style={styles.claimRow}>
                      <Text style={styles.claimLabel}>Name:</Text>
                      <Text style={styles.claimValue}>{claims.name}</Text>
                    </View>
                  )}
                  {claims.dob && (
                    <View style={styles.claimRow}>
                      <Text style={styles.claimLabel}>DOB:</Text>
                      <Text style={styles.claimValue}>{claims.dob}</Text>
                    </View>
                  )}
                  {claims.birth_year && !claims.dob && (
                    <View style={styles.claimRow}>
                      <Text style={styles.claimLabel}>Birth Year:</Text>
                      <Text style={styles.claimValue}>{claims.birth_year}</Text>
                    </View>
                  )}
                  {claims.kyc !== undefined && (
                    <View style={styles.claimRow}>
                      <Text style={styles.claimLabel}>KYC Status:</Text>
                      <Text style={[styles.claimValue, { color: claims.kyc ? '#00cc66' : '#ff4444' }]}>
                        {claims.kyc ? 'Verified' : 'Not Verified'}
                      </Text>
                    </View>
                  )}
                </View>

                <View style={styles.cardActions}>
                  <TouchableOpacity
                    style={[styles.actionButton, expired && styles.actionButtonDisabled]}
                    onPress={() => handleShareVC(vc)}
                    disabled={expired}
                  >
                    <Text style={styles.actionButtonText}>Share</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() => handleDeleteVC(vc.id)}
                  >
                    <Text style={styles.deleteButtonText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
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
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a1a',
  },
  headerRow: { flexDirection: 'row', alignItems: 'center' },
  addButton: {
    backgroundColor: '#0066ff',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  addButtonText: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#888888',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    color: '#ffffff',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#888888',
    textAlign: 'center',
    marginBottom: 24,
  },
  emptyButton: {
    backgroundColor: '#0066ff',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  emptyButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  card: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    marginBottom: 16,
    overflow: 'hidden',
  },
  cardExpired: {
    opacity: 0.6,
  },
  cardHeader: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
  },
  cardTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  expiredBadge: {
    backgroundColor: '#ff4444',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 8,
  },
  expiredBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  cardDate: {
    fontSize: 12,
    color: '#888888',
  },
  cardBody: {
    padding: 16,
  },
  claimRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  claimLabel: {
    fontSize: 14,
    color: '#aaaaaa',
  },
  claimValue: {
    fontSize: 14,
    color: '#ffffff',
    fontWeight: '600',
  },
  cardActions: {
    flexDirection: 'row',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#333333',
  },
  actionButton: {
    flex: 1,
    backgroundColor: '#0066ff',
    paddingVertical: 12,
    borderRadius: 8,
    marginRight: 8,
    alignItems: 'center',
  },
  actionButtonDisabled: {
    backgroundColor: '#333333',
  },
  actionButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  deleteButton: {
    flex: 1,
    backgroundColor: 'transparent',
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ff4444',
    alignItems: 'center',
  },
  deleteButtonText: {
    color: '#ff4444',
    fontSize: 14,
    fontWeight: '600',
  },
});
