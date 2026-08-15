import React from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { router } from 'expo-router';
import { DigiLockerFlow } from '../../components/DigiLockerFlow';

export default function AddCredentialScreen() {
  return (
    <View style={styles.container}>
      <DigiLockerFlow 
        onComplete={() => {
          Alert.alert('Credential Issued', 'Your DigiLocker DOB has been verified and safely stored as a zero-knowledge credential.', [
            { text: 'Awesome!', onPress: () => router.replace('/(wallet)/vault') },
          ]);
        }} 
        onCancel={() => router.back()} 
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000000' }
});
