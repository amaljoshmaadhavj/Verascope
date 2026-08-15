import * as Application from 'expo-application';
import * as Network from 'expo-network';

export interface DeviceFingerprint {
  deviceId: string;
  deviceName: string;
  osVersion: string;
  appVersion: string;
  networkType: string;
}

export async function getDeviceFingerprint(): Promise<DeviceFingerprint> {
  try {
    const deviceId = Application.getAndroidId() || await Application.getIosIdForVendorAsync() || 'unknown';
    const deviceName = Application.applicationName || 'Unknown Device';
    const osVersion = Application.nativeBuildVersion || 'unknown';
    const appVersion = Application.applicationId || 'unknown';
    const networkState = await Network.getNetworkStateAsync();
    
    return {
      deviceId,
      deviceName,
      osVersion,
      appVersion,
      networkType: networkState.type || 'unknown',
    };
  } catch (error) {
    console.error('Error generating device fingerprint:', error);
    throw error;
  }
}

export function generateFingerprintHash(fp: DeviceFingerprint): string {
  const str = JSON.stringify(fp);
  let hash = 0;
  
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  
  return Math.abs(hash).toString(16);
}

export async function getNetworkInfo(): Promise<{ type: string; isConnected: boolean }> {
  try {
    const networkState = await Network.getNetworkStateAsync();
    return {
      type: networkState.type || 'unknown',
      isConnected: networkState.isConnected || false,
    };
  } catch (error) {
    console.error('Error getting network info:', error);
    return { type: 'unknown', isConnected: false };
  }
}
