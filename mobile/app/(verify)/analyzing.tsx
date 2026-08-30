import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Image, ActivityIndicator, Alert } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { api } from '../../lib/api';

export default function AnalyzingScreen() {
  const params = useLocalSearchParams<{
    centerUri?: string;
    leftUri?: string;
    rightUri?: string;
    frames?: string;
    session?: string;
    verifier?: string;
    isGalleryUsed?: string;
    digilocker_aadhaar?: string;
    digilocker_otp?: string;
    selfieUri?: string;
  }>();

  const sessionId = (params.session as string) ?? '';
  const verifierUrl = (params.verifier as string) ?? '';
  const isGalleryUsed = params.isGalleryUsed === 'true';
  const digilockerAadhaar = (params.digilocker_aadhaar as string) ?? '';
  const digilockerOtp = (params.digilocker_otp as string) ?? '';

  const centerUri = (Array.isArray(params.centerUri) ? params.centerUri[0] : params.centerUri) || '';
  const leftUri = (Array.isArray(params.leftUri) ? params.leftUri[0] : params.leftUri) || '';
  const rightUri = (Array.isArray(params.rightUri) ? params.rightUri[0] : params.rightUri) || '';

  const [isAnalyzing, setIsAnalyzing] = useState(true);

  useEffect(() => {
    if (centerUri && leftUri && rightUri) {
      analyzeChallenge(centerUri, leftUri, rightUri);
    } else if (params.frames) {
      try {
        const parsedFrames = JSON.parse(params.frames as string);
        analyzeFramesLegacy(parsedFrames);
      } catch (e) {
        console.error('Failed to parse frames', e);
        Alert.alert('Error', 'Failed to load frames.');
        router.back();
      }
    } else {
      router.back();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centerUri, leftUri, rightUri, params.frames]);

  const pushStage = async (stage: string) => {
    if (!sessionId || !verifierUrl) return;
    try {
      await api.setVerifyStage({ verifierUrl, sessionId, stage });
    } catch (e) {
      console.warn('stage push failed', stage, e);
    }
  };

  const finalize = async (
    passed: boolean,
    livenessScore: number,
    authenticityScore: number,
    breakdown: any,
    explanation: string,
    flags: string[],
    challenge?: any,
    faceMatched?: boolean,
    faceSimilarity?: number,
  ) => {
    if (passed && sessionId && verifierUrl) {
      try {
        await api.markFacePassed({ verifierUrl, sessionId });
      } catch (e) {
        console.warn('mark face-passed failed', e);
      }
    } else if (!passed && sessionId && verifierUrl) {
      try {
        await api.rejectVerifySession({
          verifierUrl,
          sessionId,
          code: 'error',
          reason: 'liveness check failed',
        });
      } catch (e) {
        console.warn('reject failed', e);
      }
    }

    router.replace({
      pathname: '/(verify)/result',
      params: {
        passed: passed.toString(),
        livenessScore: livenessScore.toString(),
        authenticityScore: authenticityScore.toString(),
        isGalleryUsed: isGalleryUsed.toString(),
        breakdown: JSON.stringify(breakdown),
        explanation: explanation || '',
        flags: JSON.stringify(flags || []),
        ...(challenge ? { challenge: JSON.stringify(challenge) } : {}),
        ...(sessionId ? { session: sessionId } : {}),
        ...(verifierUrl ? { verifier: verifierUrl } : {}),
        ...(digilockerAadhaar ? { digilocker_aadhaar: digilockerAadhaar } : {}),
        ...(digilockerOtp ? { digilocker_otp: digilockerOtp } : {}),
        ...(faceMatched !== undefined ? { face_matched: faceMatched.toString() } : {}),
        ...(faceSimilarity !== undefined ? { face_similarity: faceSimilarity.toString() } : {}),
        ...(centerUri ? { selfieUri: centerUri } : {}),
      },
    });
  };

  const analyzeChallenge = async (cUri: string, lUri: string, rUri: string) => {
    pushStage('face_processing');
    try {
      const result = await api.analyzeChallengeLiveness(
        cUri,
        [
          { direction: 'LEFT', uri: lUri },
          { direction: 'RIGHT', uri: rUri },
        ],
        isGalleryUsed,
      );

      // Face comparison for DigiLocker flow
      let faceMatched: boolean | undefined;
      let faceSimilarity: number | undefined;
      if (result.passed && digilockerAadhaar) {
        pushStage('face_matching');
        try {
          const faceResult = await api.compareFaces({
            centerUri: cUri,
            aadhaar_number: digilockerAadhaar,
          });
          faceMatched = faceResult.matched;
          faceSimilarity = faceResult.similarity;
          if (!faceMatched) {
            await finalize(
              false,
              result.scores.liveness,
              result.scores.authenticity,
              result.breakdown,
              `Face does not match Aadhaar photo (similarity: ${(faceResult.similarity * 100).toFixed(1)}%, threshold: ${(faceResult.threshold * 100).toFixed(0)}%)`,
              [...(result.gemini_flags || []), 'FACE_MISMATCH'],
              result.challenge,
              false,
              faceSimilarity,
            );
            return;
          }
        } catch (faceError) {
          console.error('Face comparison error:', faceError);
          await finalize(
            false,
            result.scores.liveness,
            result.scores.authenticity,
            result.breakdown,
            'Face comparison failed. Please try again.',
            [...(result.gemini_flags || []), 'FACE_COMPARE_ERROR'],
            result.challenge,
            false,
            undefined,
          );
          return;
        }
      }

      await finalize(
        result.passed,
        result.scores.liveness,
        result.scores.authenticity,
        result.breakdown,
        result.gemini_explanation,
        result.gemini_flags,
        result.challenge,
        faceMatched,
        faceSimilarity,
      );
    } catch (error) {
      console.error('Error analyzing challenge:', error);
      if (sessionId && verifierUrl) {
        try {
          await api.rejectVerifySession({
            verifierUrl,
            sessionId,
            code: 'error',
            reason: 'liveness analysis error',
          });
        } catch {}
      }
      Alert.alert('Error', 'Failed to analyze liveness. Please try again.');
      router.back();
    } finally {
      setIsAnalyzing(false);
    }
  };

  const analyzeFramesLegacy = async (capturedFrames: string[]) => {
    pushStage('face_processing');
    try {
      const result = await api.analyzeLiveness(capturedFrames);

      // Face comparison for DigiLocker flow (legacy path)
      let faceMatched: boolean | undefined;
      let faceSimilarity: number | undefined;
      const firstFrame = capturedFrames[0] || '';
      if (result.passed && digilockerAadhaar && firstFrame) {
        pushStage('face_matching');
        try {
          const faceResult = await api.compareFaces({
            centerUri: firstFrame,
            aadhaar_number: digilockerAadhaar,
          });
          faceMatched = faceResult.matched;
          faceSimilarity = faceResult.similarity;
          if (!faceMatched) {
            await finalize(
              false,
              result.scores.liveness,
              result.scores.authenticity,
              result.breakdown,
              `Face does not match Aadhaar photo (similarity: ${(faceResult.similarity * 100).toFixed(1)}%, threshold: ${(faceResult.threshold * 100).toFixed(0)}%)`,
              [...(result.flags || []), 'FACE_MISMATCH'],
              undefined,
              false,
              faceSimilarity,
            );
            return;
          }
        } catch (faceError) {
          console.error('Face comparison error (legacy):', faceError);
          await finalize(
            false,
            result.scores.liveness,
            result.scores.authenticity,
            result.breakdown,
            'Face comparison failed. Please try again.',
            [...(result.flags || []), 'FACE_COMPARE_ERROR'],
            undefined,
            false,
            undefined,
          );
          return;
        }
      }

      await finalize(
        result.passed,
        result.scores.liveness,
        result.scores.authenticity,
        result.breakdown,
        result.explanation || '',
        result.flags || [],
        undefined,
        faceMatched,
        faceSimilarity,
      );
    } catch (error) {
      console.error('Error analyzing frames:', error);
      if (sessionId && verifierUrl) {
        try {
          await api.rejectVerifySession({
            verifierUrl,
            sessionId,
            code: 'error',
            reason: 'liveness analysis error',
          });
        } catch {}
      }
      Alert.alert('Error', 'Failed to analyze liveness. Please try again.');
      router.back();
    } finally {
      setIsAnalyzing(false);
    }
  };

  const previewUris = [centerUri, leftUri, rightUri].filter(Boolean);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Analyzing Liveness</Text>
      <Text style={styles.subtitle}>Please wait while we verify your identity...</Text>

      <View style={styles.imageGrid}>
        {previewUris.map((uri, index) => (
          <View key={index} style={styles.imageContainer}>
            <Image source={{ uri }} style={styles.image} />
          </View>
        ))}
      </View>

      {isAnalyzing && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#0066ff" />
          <Text style={styles.loadingText}>Running ML Models...</Text>
          <Text style={styles.subLoadingText}>Please keep your device steady</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 10,
    marginTop: 40,
  },
  subtitle: {
    fontSize: 16,
    color: '#aaaaaa',
    marginBottom: 40,
    textAlign: 'center',
  },
  imageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 40,
  },
  imageContainer: {
    width: 100,
    height: 100,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#333333',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  loadingContainer: {
    alignItems: 'center',
    marginTop: 20,
  },
  loadingText: {
    color: '#0066ff',
    fontSize: 18,
    marginTop: 15,
    fontWeight: '600',
  },
  subLoadingText: {
    color: '#888888',
    fontSize: 13,
    marginTop: 6,
  },
});
