import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../lib/api';

type Step = 'center' | 'left' | 'right';
const STEPS: Step[] = ['center', 'left', 'right'];

const STEP_LABEL: Record<Step, string> = {
  center: 'Look straight at the camera',
  left: 'Turn your head LEFT',
  right: 'Turn your head RIGHT',
};

const STEP_ARROW: Record<Step, string> = {
  center: '•',
  left: '←',
  right: '→',
};

type Phase = 'idle' | 'prep' | 'prompt' | 'countdown' | 'review' | 'submitting';

export default function LivenessScreen() {
  const params = useLocalSearchParams<{
    session?: string;
    verifier?: string;
    flow?: string;
    startWithGallery?: string;
    digilocker_aadhaar?: string;
    digilocker_otp?: string;
  }>();
  const sessionId = (params.session as string) ?? '';
  const verifierUrl = (params.verifier as string) ?? '';
  const startWithGallery = params.startWithGallery === 'true';
  const digilockerAadhaar = (params.digilocker_aadhaar as string) ?? '';
  const digilockerOtp = (params.digilocker_otp as string) ?? '';

  const [permission, requestPermission] = useCameraPermissions();
  const [phase, setPhase] = useState<Phase>('idle');
  const [stepIndex, setStepIndex] = useState(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [captures, setCaptures] = useState<Partial<Record<Step, string>>>({});
  const [isGalleryUsed, setIsGalleryUsed] = useState(false);
  const cameraRef = useRef<any>(null);

  useEffect(() => {
    if (!permission?.granted) {
      requestPermission();
    }
  }, [permission]);

  useEffect(() => {
    if (startWithGallery && phase === 'idle') {
      pickInitialGalleryImages();
    }
  }, [startWithGallery, phase]);

  const currentStep = STEPS[stepIndex];

  const pushStage = async (stage: string) => {
    if (!sessionId || !verifierUrl) return;
    try {
      await api.setVerifyStage({ verifierUrl, sessionId, stage });
    } catch (e) {
      console.warn('stage push failed', stage, e);
    }
  };

  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

  const beginFlow = async () => {
    setCaptures({});
    setIsGalleryUsed(false);
    setStepIndex(0);
    setPhase('prep');
    for (let n = 3; n >= 1; n--) {
      setCountdown(n);
      await wait(800);
    }
    setCountdown(null);
    setPhase('prompt');
  };

  const pickInitialGalleryImages = async () => {
    setPhase('prep');
    setCaptures({});
    setIsGalleryUsed(true);
    setStepIndex(0);

    // Provide a small delay before triggering the first picker to avoid rapid UI shifting
    setTimeout(() => {
      setPhase('prompt');
      pickImage(STEPS[0]);
    }, 500);
  };

  const captureCurrent = async () => {
    setPhase('countdown');
    for (let n = 3; n >= 1; n--) {
      setCountdown(n);
      await wait(800);
    }
    setCountdown(null);

    if (!cameraRef.current) {
      Alert.alert('Error', 'Camera not ready.');
      setPhase('prompt');
      return;
    }
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        skipProcessing: true,
      });
      if (!photo?.uri) throw new Error('no uri');
      setCaptures((prev) => ({ ...prev, [currentStep]: photo.uri }));
      setPhase('review');
    } catch (err) {
      console.error('capture error', err);
      Alert.alert('Error', `Failed to capture ${currentStep}. Try again.`);
      setPhase('prompt');
    }
  };

  const pickImage = async (step: Step = currentStep) => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false, // No crop UI — preserves bottom-right Gemini watermark
        quality: 1, // Full quality — no JPEG re-encoding that would blur watermark
        exif: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setCaptures((prev) => ({ ...prev, [step]: result.assets[0].uri }));
        setIsGalleryUsed(true);
        setPhase('review');
      } else if (result.canceled) {
        // If they cancel, keep them in prompt phase so they can try again or use camera
        setPhase('prompt');
      }
    } catch (error) {
      console.error('picker error', error);
      Alert.alert('Error', 'Failed to pick image. Please try a different photo.');
      setPhase('prompt');
    }
  };

  const retake = () => {
    setCaptures((prev) => {
      const next = { ...prev };
      delete next[currentStep];
      return next;
    });
    setPhase('prompt');
  };

  const advance = async () => {
    if (stepIndex < STEPS.length - 1) {
      const nextIndex = stepIndex + 1;
      const nextStep = STEPS[nextIndex];
      setStepIndex(nextIndex);
      setPhase('prompt');

      // Auto-trigger the gallery picker if they started a gallery flow
      if (isGalleryUsed) {
        setTimeout(() => {
          pickImage(nextStep);
        }, 300);
      }
      return;
    }

    const centerUri = captures.center;
    const leftUri = captures.left;
    const rightUri = captures.right;
    if (!centerUri || !leftUri || !rightUri) {
      Alert.alert('Error', 'Missing one of the captures.');
      return;
    }

    setPhase('submitting');
    pushStage('face_capturing');

    router.replace({
      pathname: '/(verify)/analyzing',
      params: {
        centerUri,
        leftUri,
        rightUri,
        isGalleryUsed: isGalleryUsed.toString(),
        ...(sessionId ? { session: sessionId } : {}),
        ...(verifierUrl ? { verifier: verifierUrl } : {}),
        ...(digilockerAadhaar ? { digilocker_aadhaar: digilockerAadhaar } : {}),
        ...(digilockerOtp ? { digilocker_otp: digilockerOtp } : {}),
      },
    });
  };

  const cancelFlow = () => {
    setPhase('idle');
    setCountdown(null);
    setCaptures({});
    setStepIndex(0);
  };

  if (!permission) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#0066ff" />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text style={styles.message}>Camera permission is required</Text>
        <TouchableOpacity style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const currentPreview = captures[currentStep];

  return (
    <View style={styles.container}>
      <CameraView ref={cameraRef} style={styles.camera} facing="front">
        <View style={styles.overlay}>
          {sessionId ? (
            <View style={styles.headerBadge}>
              <Text style={styles.headerBadgeText}>STEP 1 OF 2 · LIVENESS</Text>
            </View>
          ) : null}

          <View style={styles.faceGuide} />

          {phase === 'prep' && countdown !== null && (
            <View style={styles.centerCard}>
              <Text style={styles.countdown}>{countdown}</Text>
              <Text style={styles.subtle}>Get ready</Text>
            </View>
          )}

          {phase === 'prompt' && (
            <View style={styles.centerCard}>
              <Text style={styles.bigArrow}>{STEP_ARROW[currentStep]}</Text>
              <Text style={styles.promptText}>{STEP_LABEL[currentStep]}</Text>
              <Text style={styles.subtle}>
                Step {stepIndex + 1} / {STEPS.length}
              </Text>
            </View>
          )}

          {phase === 'countdown' && countdown !== null && (
            <View style={styles.centerCard}>
              <Text style={styles.countdown}>{countdown}</Text>
              <Text style={styles.subtle}>Hold the pose</Text>
            </View>
          )}

          {phase === 'review' && currentPreview && (
            <View style={styles.reviewCard}>
              <Image source={{ uri: currentPreview }} style={styles.previewImage} />
              <Text style={styles.previewLabel}>{STEP_LABEL[currentStep]}</Text>
            </View>
          )}

          {phase === 'submitting' && (
            <View style={styles.centerCard}>
              <ActivityIndicator size="large" color="#0066ff" />
              <Text style={styles.promptText}>Submitting…</Text>
            </View>
          )}

          {phase !== 'idle' && (
            <View style={styles.dotsRow}>
              {STEPS.map((s, i) => {
                const done = !!captures[s];
                const active = i === stepIndex && phase !== 'submitting';
                return (
                  <View
                    key={s}
                    style={[
                      styles.dot,
                      done && styles.dotDone,
                      active && !done && styles.dotActive,
                    ]}
                  />
                );
              })}
            </View>
          )}

          {phase === 'idle' && (
            <View style={styles.controls}>
              <Text style={styles.hintText}>
                You'll provide 3 photos: center, left, then right. You can use the camera or upload from gallery.
              </Text>
              <View style={[styles.row, { justifyContent: 'center', gap: 24, paddingBottom: 20 }]}>
                <TouchableOpacity style={styles.roundButton} onPress={beginFlow}>
                  <Ionicons name="camera" size={32} color="#fff" />
                  <Text style={styles.roundButtonText}>Camera</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.roundButton, { backgroundColor: '#444' }]} onPress={pickInitialGalleryImages}>
                  <Ionicons name="images" size={32} color="#fff" />
                  <Text style={styles.roundButtonText}>Gallery</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {phase === 'prompt' && (
            <View style={styles.controls}>
              <View style={[styles.row, { justifyContent: 'center', gap: 24, paddingBottom: 10 }]}>
                <TouchableOpacity style={styles.roundButton} onPress={captureCurrent}>
                  <Ionicons name="camera" size={32} color="#fff" />
                  <Text style={styles.roundButtonText}>Camera</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.roundButton, { backgroundColor: '#444' }]} onPress={() => pickImage(currentStep)}>
                  <Ionicons name="images" size={32} color="#fff" />
                  <Text style={styles.roundButtonText}>Gallery</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity style={styles.cancelButton} onPress={cancelFlow}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          )}

          {phase === 'review' && (
            <View style={styles.controls}>
              <View style={styles.row}>
                <TouchableOpacity style={[styles.smallButton, styles.retake]} onPress={() => (isGalleryUsed ? pickImage(currentStep) : retake())}>
                  <Text style={styles.captureButtonText}>Retake</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.smallButton, styles.next]} onPress={advance}>
                  <Text style={styles.captureButtonText}>
                    {stepIndex === STEPS.length - 1 ? 'Finish' : 'Next'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </CameraView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  camera: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  faceGuide: {
    position: 'absolute',
    top: '18%',
    width: 240,
    height: 320,
    borderRadius: 160,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  headerBadge: {
    position: 'absolute',
    top: 60,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: 'rgba(0,102,255,0.85)',
  },
  headerBadgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  message: {
    color: '#ffffff',
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 20,
  },
  button: {
    backgroundColor: '#0066ff',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  centerCard: {
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 28,
    paddingVertical: 20,
    borderRadius: 16,
    alignItems: 'center',
    minWidth: 240,
  },
  countdown: {
    color: '#ffffff',
    fontSize: 64,
    fontWeight: 'bold',
  },
  bigArrow: {
    color: '#ffffff',
    fontSize: 72,
    fontWeight: '900',
    lineHeight: 80,
  },
  promptText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
    marginTop: 8,
    textAlign: 'center',
  },
  subtle: {
    color: '#bbbbbb',
    fontSize: 13,
    marginTop: 6,
  },
  reviewCard: {
    backgroundColor: 'rgba(0,0,0,0.75)',
    padding: 14,
    borderRadius: 16,
    alignItems: 'center',
  },
  previewImage: {
    width: 180,
    height: 240,
    borderRadius: 12,
    backgroundColor: '#222',
  },
  previewLabel: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 10,
  },
  dotsRow: {
    position: 'absolute',
    bottom: 160,
    flexDirection: 'row',
    gap: 10,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#444',
  },
  dotActive: {
    backgroundColor: '#0066ff',
    transform: [{ scale: 1.25 }],
  },
  dotDone: {
    backgroundColor: '#00cc66',
  },
  controls: {
    position: 'absolute',
    bottom: 40,
    alignItems: 'center',
    paddingHorizontal: 24,
    width: '100%',
  },
  hintText: {
    color: '#ffffff',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 16,
    opacity: 0.85,
  },
  captureButton: {
    backgroundColor: '#0066ff',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 12,
  },
  captureButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  roundButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#0066ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
    marginTop: 4,
  },
  cancelButton: {
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(255,68,68,0.85)',
  },
  cancelButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  smallButton: {
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 12,
  },
  retake: {
    backgroundColor: '#444',
  },
  next: {
    backgroundColor: '#0066ff',
  },
});
