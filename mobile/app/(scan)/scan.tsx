import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { CameraView, useCameraPermissions, BarcodeScanningResult } from 'expo-camera';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { API_BASE_URL } from '../../lib/api';

function resolveReachableVerifier(rawVerifier: string): string {
  try {
    const parsed = new URL(rawVerifier);
    const host = parsed.hostname;
    const isPrivateOrLocal =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host);

    if (isPrivateOrLocal && parsed.protocol === 'http:') {
      const apiUrl = new URL(API_BASE_URL);
      if (apiUrl.hostname && apiUrl.hostname !== 'localhost' && apiUrl.hostname !== '127.0.0.1') {
        return API_BASE_URL;
      }
    }
  } catch {}
  return rawVerifier;
}

export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (!permission?.granted) {
      requestPermission();
    }
  }, [permission]);

  const handleBarCodeScanned = async ({ data }: BarcodeScanningResult) => {
    if (scanned || processing) return;
    
    setScanned(true);
    setProcessing(true);

    try {
      if (data.startsWith('http://') || data.startsWith('https://')) {
        await WebBrowser.openBrowserAsync(data);
      } else if (data.startsWith('verascope://')) {
        const url = new URL(data);
        const session = url.searchParams.get('session');
        const verifier = url.searchParams.get('verifier');
        const request = url.searchParams.get('request');
        const flow = url.searchParams.get('flow');

        const isVerifyAction = url.host === 'verify' || data.startsWith('verascope://verify');

        if (isVerifyAction && session && verifier) {
          const reachableVerifier = resolveReachableVerifier(verifier);
          if (flow === 'face_then_age') {
            router.push({
              pathname: '/(verify)/liveness' as any,
              params: { session, verifier: reachableVerifier, flow },
            });
          } else {
            router.push({
              pathname: '/(verify)/age-verify' as any,
              params: { session, verifier: reachableVerifier },
            });
          }
        } else if (session) {
          router.push({
            pathname: '/(wallet)/vault',
            params: { session, ...(request ? { request } : {}) },
          });
        } else {
          Alert.alert('Invalid QR Code', 'This QR code is not valid for Verascope');
        }
      } else {
        try {
          const parsed = JSON.parse(data);
          
          if (parsed.url) {
            await WebBrowser.openBrowserAsync(parsed.url);
          } else if (parsed.vc && parsed.zkProof) {
            router.push({
              pathname: '/(verify)/verify-result' as any,
              params: { 
                vc: JSON.stringify(parsed.vc),
                zkProof: JSON.stringify(parsed.zkProof),
              } as any,
            });
          } else if (parsed.vc) {
            router.push({
              pathname: '/(verify)/verify-result' as any,
              params: { 
                vc: JSON.stringify(parsed.vc),
              } as any,
            });
          } else {
            Alert.alert('Invalid QR Code', 'This QR code is not recognized');
          }
        } catch {
          Alert.alert('Invalid QR Code', 'This QR code is not recognized');
        }
      }
    } catch (error) {
      console.error('Error processing QR code:', error);
      Alert.alert('Error', 'Failed to process QR code');
    } finally {
      setProcessing(false);
      setScanned(false);
    }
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

  return (
    <View style={styles.container}>
      <CameraView
        style={styles.camera}
        onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
        barcodeScannerSettings={{
          barcodeTypes: ['qr', 'pdf417'],
        }}
      >
        <View style={styles.overlay}>
          <View style={styles.scanArea}>
            <View style={styles.scanCorner} />
            <View style={[styles.scanCorner, styles.scanCornerTopRight]} />
            <View style={[styles.scanCorner, styles.scanCornerBottomLeft]} />
            <View style={[styles.scanCorner, styles.scanCornerBottomRight]} />
          </View>

          <View style={styles.instructions}>
            <Text style={styles.instructionsText}>
              Position QR code within the frame
            </Text>
          </View>

          {processing && (
            <View style={styles.processingContainer}>
              <ActivityIndicator size="large" color="#0066ff" />
              <Text style={styles.processingText}>Processing...</Text>
            </View>
          )}

          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => router.back()}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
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
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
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
  scanArea: {
    width: 250,
    height: 250,
    borderWidth: 2,
    borderColor: '#0066ff',
    borderRadius: 12,
    marginBottom: 40,
  },
  scanCorner: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderColor: '#0066ff',
    top: -2,
    left: -2,
  },
  scanCornerTopRight: {
    top: -2,
    left: undefined,
    right: -2,
    borderTopWidth: 4,
    borderLeftWidth: 0,
    borderRightWidth: 4,
  },
  scanCornerBottomLeft: {
    top: undefined,
    bottom: -2,
    left: -2,
    borderTopWidth: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
  },
  scanCornerBottomRight: {
    top: undefined,
    bottom: -2,
    left: undefined,
    right: -2,
    borderTopWidth: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 0,
    borderRightWidth: 4,
  },
  instructions: {
    marginBottom: 40,
  },
  instructionsText: {
    color: '#ffffff',
    fontSize: 16,
    textAlign: 'center',
  },
  processingContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 20,
  },
  processingText: {
    color: '#ffffff',
    fontSize: 16,
    marginTop: 10,
  },
  cancelButton: {
    backgroundColor: 'rgba(255, 68, 68, 0.8)',
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 8,
  },
  cancelButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});
