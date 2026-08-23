import React, { useRef, useEffect } from 'react';
import { WebView } from 'react-native-webview';
import { View, StyleSheet } from 'react-native';

export interface ZKProof {
  proof: any;
  publicSignals: string[];
}

export interface ZKInput {
  birthYear: number;
  currentYear: number;
  ageThreshold?: number;
}

const buildHtml = (assetsBaseUrl: string) => `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <script src="https://cdn.jsdelivr.net/npm/snarkjs@0.7.3/build/snarkjs.min.js"></script>
</head>
<body>
<script>
  const ASSETS_BASE = ${JSON.stringify(assetsBaseUrl)};

  function post(msg) {
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
      window.ReactNativeWebView.postMessage(JSON.stringify(msg));
    }
  }

  async function generate(input) {
    try {
      post({ type: 'log', stage: 'fetch_assets' });
      const wasmUrl = ASSETS_BASE + '/zk/age_check.wasm';
      const zkeyUrl = ASSETS_BASE + '/zk/age_check_final.zkey';

      const wasmResp = await fetch(wasmUrl, { headers: { 'ngrok-skip-browser-warning': 'true' } });
      if (!wasmResp.ok) throw new Error('wasm fetch failed: ' + wasmResp.status);
      const wasmBuffer = new Uint8Array(await wasmResp.arrayBuffer());

      const zkeyResp = await fetch(zkeyUrl, { headers: { 'ngrok-skip-browser-warning': 'true' } });
      if (!zkeyResp.ok) throw new Error('zkey fetch failed: ' + zkeyResp.status);
      const zkeyBuffer = new Uint8Array(await zkeyResp.arrayBuffer());

      post({ type: 'log', stage: 'generate_proof' });
      const circuitInputs = {
        birth_year: input.birthYear,
        current_year: input.currentYear,
        age_threshold: input.ageThreshold || 18,
      };

      const { proof, publicSignals } = await snarkjs.groth16.fullProve(
        circuitInputs,
        wasmBuffer,
        zkeyBuffer
      );

      post({ type: 'result', proof, publicSignals });
    } catch (err) {
      post({ type: 'error', message: String(err && err.message ? err.message : err) });
    }
  }

  function onMessage(event) {
    try {
      const msg = JSON.parse(event.data);
      if (msg.type === 'generate') generate(msg.input);
    } catch (e) {
      post({ type: 'error', message: 'bad message: ' + e });
    }
  }

  window.addEventListener('message', onMessage);
  document.addEventListener('message', onMessage);

  post({ type: 'ready' });
</script>
</body>
</html>`;

interface Props {
  assetsBaseUrl: string;
  input: ZKInput | null;
  onProof: (proof: ZKProof) => void;
  onError: (msg: string) => void;
  onStage?: (stage: string) => void;
  onReady?: () => void;
}

export default function ZKProofWebview({
  assetsBaseUrl,
  input,
  onProof,
  onError,
  onStage,
  onReady,
}: Props) {
  const webRef = useRef<WebView>(null);
  const readyRef = useRef(false);
  const sentRef = useRef(false);

  const sendGenerate = (inp: ZKInput) => {
    if (sentRef.current) return;
    sentRef.current = true;
    const payload = JSON.stringify({ type: 'generate', input: inp });
    webRef.current?.injectJavaScript(`(function(){
      try {
        var msg = ${JSON.stringify(payload)};
        window.dispatchEvent(new MessageEvent('message', { data: msg }));
      } catch(e){}
      true;
    })();`);
  };

  useEffect(() => {
    sentRef.current = false;
    if (input && readyRef.current) {
      sendGenerate(input);
    }
  }, [input]);

  const handleMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'ready') {
        readyRef.current = true;
        onReady?.();
        if (input && !sentRef.current) {
          sendGenerate(input);
        }
      } else if (data.type === 'log' && data.stage) {
        onStage?.(data.stage);
      } else if (data.type === 'result') {
        sentRef.current = false;
        onProof({ proof: data.proof, publicSignals: data.publicSignals });
      } else if (data.type === 'error') {
        sentRef.current = false;
        onError(data.message || 'unknown error');
      }
    } catch (e) {
      onError('bad message from webview');
    }
  };

  return (
    <View style={styles.hidden} pointerEvents="none">
      <WebView
        ref={webRef}
        originWhitelist={['*']}
        source={{ html: buildHtml(assetsBaseUrl) }}
        onMessage={handleMessage}
        javaScriptEnabled
        domStorageEnabled
        mixedContentMode="always"
        onError={(e) => onError('webview error: ' + e.nativeEvent.description)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: { width: 0, height: 0, opacity: 0, position: 'absolute' },
});
