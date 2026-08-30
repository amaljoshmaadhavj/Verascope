import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import { api } from '../lib/api';
import { saveVC, StoredVC } from '../lib/vc';

type Step = 'intro' | 'aadhaar' | 'otp' | 'consent' | 'issuing';

const VALID_AADHAAR_NUMBERS = ['696288304976', '520202919056'];

interface Props {
  onComplete: (vc: StoredVC) => void;
  onCancel: () => void;
}

export function DigiLockerFlow({ onComplete, onCancel }: Props) {
  const [step, setStep] = useState<Step>('intro');
  const [aadhaar, setAadhaar] = useState('');
  const [otp, setOtp] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleAadhaarSubmit = () => {
    const digits = aadhaar.replace(/\s/g, '');
    if (digits.length !== 12) {
      Alert.alert('Invalid Aadhaar', 'Must be exactly 12 digits');
      return;
    }
    if (!VALID_AADHAAR_NUMBERS.includes(digits)) {
      Alert.alert('Aadhaar Not Found', 'This Aadhaar number is not registered in DigiLocker. Please use a valid Aadhaar number.');
      return;
    }
    setSubmitting(true);
    setTimeout(() => {
      setSubmitting(false);
      setStep('otp');
    }, 1000);
  };

  const handleOtpSubmit = () => {
    if (otp !== '123456') {
      Alert.alert('Invalid OTP', 'Please enter the mock OTP: 123456');
      return;
    }
    setSubmitting(true);
    setTimeout(() => {
      setSubmitting(false);
      setStep('consent');
    }, 1000);
  };

  const handleConsent = async () => {
    setStep('issuing');
    // Navigate to liveness check with DigiLocker data
    // After liveness passes, the result screen will issue the VC
    router.replace({
      pathname: '/(verify)/liveness',
      params: {
        digilocker_aadhaar: aadhaar.replace(/\s/g, ''),
        digilocker_otp: otp,
        flow: 'digilocker',
      },
    });
  };

  const renderIntro = () => (
    <View style={styles.centerContainer}>
      <View style={styles.digilockerLogoPlaceholder}>
        <Text style={styles.digilockerLogoText}>DigiLocker</Text>
      </View>
      <Text style={styles.title}>Secure Import</Text>
      <Text style={styles.subtitle}>
        Import your highly-verified demographic data directly from the Government of India's DigiLocker API.
      </Text>
      
      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>What happens?</Text>
        <View style={styles.infoStep}>
          <Text style={styles.infoNum}>1</Text>
          <Text style={styles.infoText}>Authenticate via standard Aadhaar + OTP</Text>
        </View>
        <View style={styles.infoStep}>
          <Text style={styles.infoNum}>2</Text>
          <Text style={styles.infoText}>We fetch ONLY your Date of Birth</Text>
        </View>
        <View style={styles.infoStep}>
          <Text style={styles.infoNum}>3</Text>
          <Text style={styles.infoText}>It gets cryptographically signed into a VC</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.primaryButton} onPress={() => setStep('aadhaar')}>
        <Text style={styles.primaryButtonText}>Connect with DigiLocker</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.cancelButton} onPress={onCancel}>
        <Text style={styles.cancelText}>Cancel</Text>
      </TouchableOpacity>
    </View>
  );

  const renderAadhaar = () => (
    <View style={styles.centerContainer}>
      <Text style={styles.digiHeader}>Meri Pehchaan</Text>
      <Text style={styles.digiSubheader}>Sign in to your account via Aadhaar</Text>
      
      <Text style={styles.label}>Aadhaar Number</Text>
      <TextInput
        style={styles.input}
        value={aadhaar}
        onChangeText={setAadhaar}
        placeholder="0000 0000 0000"
        placeholderTextColor="#888"
        keyboardType="number-pad"
        maxLength={14}
      />

      <TouchableOpacity
        style={[styles.primaryButton, submitting && styles.buttonDisabled]}
        onPress={handleAadhaarSubmit}
        disabled={submitting}
      >
        {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>Next</Text>}
      </TouchableOpacity>
    </View>
  );

  const renderOtp = () => (
    <View style={styles.centerContainer}>
      <Text style={styles.digiHeader}>OTP Verification</Text>
      <Text style={styles.digiSubheader}>An OTP has been sent to your mobile number registered with Aadhaar.</Text>
      
      <Text style={styles.label}>Enter OTP</Text>
      <TextInput
        style={styles.input}
        value={otp}
        onChangeText={setOtp}
        placeholder="123456"
        placeholderTextColor="#888"
        keyboardType="number-pad"
        maxLength={6}
      />
      <Text style={styles.digiHint}>Mock OTP is 123456</Text>

      <TouchableOpacity
        style={[styles.primaryButton, submitting && styles.buttonDisabled]}
        onPress={handleOtpSubmit}
        disabled={submitting}
      >
        {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>Verify</Text>}
      </TouchableOpacity>
    </View>
  );

  const renderConsent = () => (
    <View style={styles.centerContainer}>
      <View style={styles.consentHeader}>
        <Text style={styles.consentTitle}>Consent Request</Text>
      </View>
      <Text style={styles.consentSubtext}>
        <Text style={{fontWeight: 'bold'}}>Verascope Issuer</Text> is requesting access to the following documents from your DigiLocker:
      </Text>

      <View style={styles.consentBox}>
        <Text style={styles.consentBoxTitle}>Aadhaar Card (UIDAI)</Text>
        <Text style={styles.consentBoxFields}>Required fields: Date of Birth</Text>
      </View>

      <TouchableOpacity style={[styles.allowButton]} onPress={handleConsent}>
        <Text style={styles.allowButtonText}>Allow</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.cancelButton} onPress={onCancel}>
        <Text style={styles.cancelText}>Deny</Text>
      </TouchableOpacity>
    </View>
  );

  const renderIssuing = () => (
    <View style={styles.centerContainer}>
      <ActivityIndicator size="large" color="#0066ff" style={{marginBottom: 20}} />
      <Text style={styles.title}>Minting Credential</Text>
      <Text style={styles.subtitle}>
        The backend is cryptographically signing your Date of Birth into a W3C Verifiable Credential using Ed25519 (did:key).
      </Text>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {step === 'intro' && renderIntro()}
        {step === 'aadhaar' && renderAadhaar()}
        {step === 'otp' && renderOtp()}
        {step === 'consent' && renderConsent()}
        {step === 'issuing' && renderIssuing()}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000000' },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  centerContainer: { flex: 1, justifyContent: 'center' },
  
  digilockerLogoPlaceholder: {
    backgroundColor: '#00478F',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignSelf: 'center',
    marginBottom: 32,
    borderWidth: 2,
    borderColor: '#003366',
  },
  digilockerLogoText: {
    color: '#F48222', // DigiLocker Orange
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  
  title: { fontSize: 28, fontWeight: 'bold', color: '#ffffff', marginBottom: 12, textAlign: 'center' },
  subtitle: { fontSize: 16, color: '#aaaaaa', lineHeight: 22, textAlign: 'center', marginBottom: 32 },
  
  infoCard: {
    backgroundColor: '#111',
    borderRadius: 12,
    padding: 20,
    marginBottom: 32,
    borderWidth: 1,
    borderColor: '#333',
  },
  infoTitle: { color: '#888', fontSize: 12, fontWeight: '800', letterSpacing: 1, marginBottom: 16, textTransform: 'uppercase' },
  infoStep: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  infoNum: {
    color: '#F48222',
    backgroundColor: 'rgba(244,130,34,0.1)',
    width: 24,
    height: 24,
    borderRadius: 12,
    textAlign: 'center',
    lineHeight: 24,
    fontWeight: '800',
    fontSize: 12,
    marginRight: 12,
  },
  infoText: { color: '#eee', fontSize: 14, flex: 1 },

  primaryButton: {
    backgroundColor: '#00478F', // DigiLocker Blue
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 16,
  },
  buttonDisabled: { opacity: 0.6 },
  primaryButtonText: { color: '#ffffff', fontSize: 16, fontWeight: 'bold', letterSpacing: 0.5 },
  
  cancelButton: { paddingVertical: 14, alignItems: 'center' },
  cancelText: { color: '#888', fontSize: 15, fontWeight: '500' },

  // Aadhaar / OTP screens
  digiHeader: { fontSize: 24, color: '#fff', fontWeight: 'bold', marginBottom: 8, textAlign: 'center' },
  digiSubheader: { fontSize: 14, color: '#aaa', textAlign: 'center', marginBottom: 32, paddingHorizontal: 20 },
  label: { fontSize: 14, color: '#ccc', marginBottom: 8, fontWeight: '600' },
  input: {
    backgroundColor: '#1a1a1a',
    color: '#ffffff',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    fontSize: 20,
    borderWidth: 1,
    borderColor: '#333',
    marginBottom: 8,
    textAlign: 'center',
    letterSpacing: 2,
  },
  digiHint: { fontSize: 12, color: '#666', textAlign: 'center', marginBottom: 32 },

  // Consent Screen
  consentHeader: { alignItems: 'center', marginBottom: 24 },
  consentTitle: { fontSize: 24, color: '#fff', fontWeight: 'bold' },
  consentSubtext: { fontSize: 15, color: '#ccc', lineHeight: 22, textAlign: 'center', marginBottom: 24 },
  consentBox: {
    backgroundColor: 'rgba(0, 102, 255, 0.1)',
    borderColor: '#00478F',
    borderWidth: 1,
    padding: 20,
    borderRadius: 12,
    marginBottom: 40,
  },
  consentBoxTitle: { color: '#fff', fontSize: 16, fontWeight: 'bold', marginBottom: 8 },
  consentBoxFields: { color: '#aaa', fontSize: 14 },
  
  allowButton: {
    backgroundColor: '#00CC66',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 16,
  },
  allowButtonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
});
