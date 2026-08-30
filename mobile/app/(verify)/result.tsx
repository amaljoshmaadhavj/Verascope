import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { api } from '../../lib/api';
import { saveVC } from '../../lib/vc';

export default function ResultScreen() {
  const params = useLocalSearchParams();
  const [isIssuing, setIsIssuing] = useState(false);

  const passed = params.passed === 'true';
  const livenessScore = parseFloat((Array.isArray(params.livenessScore) ? params.livenessScore[0] : params.livenessScore) || '0');
  const authenticityScore = parseFloat((Array.isArray(params.authenticityScore) ? params.authenticityScore[0] : params.authenticityScore) || '0');
  const isGalleryUsed = params.isGalleryUsed === 'true';
  const explanation = params.explanation ? (Array.isArray(params.explanation) ? params.explanation[0] : params.explanation) : null;

  const sessionId = (Array.isArray(params.session) ? params.session[0] : params.session) || '';
  const verifierUrl = (Array.isArray(params.verifier) ? params.verifier[0] : params.verifier) || '';
  const inFaceThenAgeFlow = !!sessionId && !!verifierUrl;

  const digilockerAadhaar = (Array.isArray(params.digilocker_aadhaar) ? params.digilocker_aadhaar[0] : params.digilocker_aadhaar) || '';
  const digilockerOtp = (Array.isArray(params.digilocker_otp) ? params.digilocker_otp[0] : params.digilocker_otp) || '';
  const isDigiLockerFlow = !!digilockerAadhaar && !!digilockerOtp;

  const faceMatchedParam = params.face_matched;
  const faceSimilarityParam = params.face_similarity;
  const hasFaceMatchResult = faceMatchedParam !== undefined;
  const faceMatched = faceMatchedParam === 'true';
  const faceSimilarity = parseFloat(
    (Array.isArray(faceSimilarityParam) ? faceSimilarityParam[0] : faceSimilarityParam) || '0',
  );

  const selfieUri = (Array.isArray(params.selfieUri) ? params.selfieUri[0] : params.selfieUri) || '';

  const verifierHost = (() => {
    try { return new URL(verifierUrl).host; } catch { return 'verifier'; }
  })();

  // Auto-issue DigiLocker VC when liveness passes AND face matches
  useEffect(() => {
    if (passed && isDigiLockerFlow && !isIssuing) {
      if (hasFaceMatchResult && !faceMatched) {
        // Face didn't match — don't issue VC, already handled by analyzing screen
        return;
      }
      handleIssueDigilockerCredential();
    }
  }, [passed, isDigiLockerFlow, faceMatched, hasFaceMatchResult]);

  const handleIssueDigilockerCredential = async () => {
    setIsIssuing(true);
    try {
      let result;
      if (selfieUri) {
        // Server-side face verification + VC issuance
        result = await api.verifyAndIssueFromDigilocker({
          centerUri: selfieUri,
          aadhaar_number: digilockerAadhaar,
          otp: digilockerOtp,
        });
      } else {
        // Fallback: no selfie available, use old endpoint (should not happen in normal flow)
        result = await api.issueFromDigilocker({
          aadhaar_number: digilockerAadhaar,
          otp: digilockerOtp,
        });
      }
      await saveVC(result.credential);
      Alert.alert('Success', 'Identity verified & credential issued from DigiLocker!');
      router.replace('/(wallet)/vault');
    } catch (error: any) {
      console.error('Error issuing DigiLocker credential:', error);
      Alert.alert('Error', 'Failed to issue credential: ' + String(error?.message ?? error));
    } finally {
      setIsIssuing(false);
    }
  };

  const handleIssueCredential = async () => {
    setIsIssuing(true);
    try {
      const vcResponse = await api.issueVC({
        name: 'Verascope User',
        dob: '2006-03-19',
      });

      await saveVC(vcResponse.credential);

      Alert.alert('Success', 'Credential issued successfully!');
      router.push('/(wallet)/vault');
    } catch (error) {
      console.error('Error issuing credential:', error);
      Alert.alert('Error', 'Failed to issue credential. Please try again.');
    } finally {
      setIsIssuing(false);
    }
  };

  const handleVerifyAgeNext = () => {
    api.setVerifyStage({ verifierUrl, sessionId, stage: 'pending_age' }).catch(() => {});
    router.replace({
      pathname: '/(verify)/age-verify' as any,
      params: { session: sessionId, verifier: verifierUrl },
    });
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
        <View style={[styles.badge, { backgroundColor: passed ? '#00cc66' : '#ff4444' }]}>
          <Text style={styles.badgeText}>{passed ? 'PASSED' : 'FAILED'}</Text>
        </View>

        <Text style={styles.title}>
          {passed ? 'Liveness Verified' : 'Liveness Check Failed'}
        </Text>
        <Text style={styles.subtitle}>
          {passed
            ? inFaceThenAgeFlow
              ? `Step 1 of 2 complete. ${verifierHost} only learned "face verified."`
              : isDigiLockerFlow && hasFaceMatchResult && faceMatched
                ? 'Identity verified and face matched with Aadhaar photo'
                : isDigiLockerFlow && hasFaceMatchResult && !faceMatched
                  ? 'Liveness passed but face does not match Aadhaar photo'
                  : 'Your identity has been verified successfully'
            : 'We could not verify your identity. Please try again.'}
        </Text>

        <View style={styles.scoresContainer}>
          {!isGalleryUsed && (
            <View style={styles.scoreCard}>
              <Text style={styles.scoreLabel}>Liveness Score</Text>
              <Text style={[styles.scoreValue, { color: livenessScore > 0.85 ? '#00cc66' : '#ff4444' }]}>
                {(livenessScore * 100).toFixed(1)}%
              </Text>
              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${livenessScore * 100}%`, backgroundColor: livenessScore > 0.85 ? '#00cc66' : '#ff4444' },
                  ]}
                />
              </View>
            </View>
          )}

          <View style={styles.scoreCard}>
            <Text style={styles.scoreLabel}>Deepfake Detection Score</Text>
            <Text style={[styles.scoreValue, { color: authenticityScore > 0.7 ? '#00cc66' : '#ff4444' }]}>
              {(authenticityScore * 100).toFixed(1)}%
            </Text>
            <View style={styles.progressBar}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${authenticityScore * 100}%`, backgroundColor: authenticityScore > 0.7 ? '#00cc66' : '#ff4444' },
                ]}
              />
            </View>
          </View>
        </View>

        {hasFaceMatchResult && (
          <View style={[styles.scoreCard, { marginTop: 12 }]}>
            <Text style={styles.scoreLabel}>Face Match (Aadhaar)</Text>
            <Text style={[styles.scoreValue, { color: faceMatched ? '#00cc66' : '#ff4444' }]}>
              {faceMatched ? 'Matched' : 'Not Matched'} — {(faceSimilarity * 100).toFixed(1)}%
            </Text>
            <View style={styles.progressBar}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${faceSimilarity * 100}%`, backgroundColor: faceMatched ? '#00cc66' : '#ff4444' },
                ]}
              />
            </View>
          </View>
        )}

        {passed && inFaceThenAgeFlow && (
          <>
            <TouchableOpacity style={styles.button} onPress={handleVerifyAgeNext}>
              <Text style={styles.buttonText}>Verify your age next →</Text>
            </TouchableOpacity>
          </>
        )}

        {passed && isDigiLockerFlow && hasFaceMatchResult && !faceMatched && (
          <View style={[styles.button, { backgroundColor: '#3a0d0d', borderColor: '#ff4444' }]}>
            <Text style={[styles.buttonText, { color: '#ff6464' }]}>
              Face does not match Aadhaar photo
            </Text>
          </View>
        )}

        {passed && isDigiLockerFlow && (!hasFaceMatchResult || faceMatched) && (
          <View style={[styles.button, styles.buttonDisabled]}>
            {isIssuing ? (
              <ActivityIndicator color="#ffffff" />
            ) : null}
            <Text style={styles.buttonText}>
              {isIssuing ? 'Issuing Credential...' : 'Liveness Passed'}
            </Text>
          </View>
        )}

        {passed && !inFaceThenAgeFlow && !isDigiLockerFlow && (
          <TouchableOpacity
            style={[styles.button, isIssuing && styles.buttonDisabled]}
            onPress={handleIssueCredential}
            disabled={isIssuing}
          >
            {isIssuing ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.buttonText}>Issue Credential</Text>
            )}
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => router.replace({
            pathname: '/(verify)/liveness',
            params: inFaceThenAgeFlow ? { session: sessionId, verifier: verifierUrl, flow: 'face_then_age' } : {},
          } as any)}
        >
          <Text style={styles.secondaryButtonText}>Try Again</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => router.replace('/')}
        >
          <Text style={styles.secondaryButtonText}>Back to Home</Text>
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
  badge: {
    paddingHorizontal: 24,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 20,
    marginTop: 40,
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
  scoresContainer: {
    width: '100%',
    marginBottom: 24,
  },
  scoreCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  scoreLabel: {
    fontSize: 14,
    color: '#aaaaaa',
    marginBottom: 8,
  },
  scoreValue: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  progressBar: {
    height: 8,
    backgroundColor: '#333333',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  explanationCard: {
    backgroundColor: '#0e0e0e',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1a1a1a',
  },
  explanationLabel: {
    color: '#666',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 8,
  },
  explanationText: {
    color: '#cfcfcf',
    fontSize: 13,
    lineHeight: 19,
  },
  privacyNote: {
    width: '100%',
    backgroundColor: 'rgba(0,204,102,0.08)',
    borderColor: 'rgba(0,204,102,0.4)',
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },
  privacyNoteTitle: {
    color: '#00cc66',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 6,
  },
  privacyNoteText: {
    color: '#dcdcdc',
    fontSize: 13,
    lineHeight: 18,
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
  buttonDisabled: {
    backgroundColor: '#333333',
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
