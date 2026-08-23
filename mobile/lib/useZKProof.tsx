import { useState, useRef, useCallback } from 'react';
import ZKProofWebview, { ZKProof } from './zkWebview';
import { API_BASE_URL } from './api';

export interface ZKInput {
  birthYear: number;
  currentYear: number;
  ageThreshold?: number;
}

export function useZKProof() {
  const [input, setInput] = useState<ZKInput | null>(null);
  const [stage, setStage] = useState<string>('');
  const resolveRef = useRef<(proof: ZKProof) => void>();
  const rejectRef = useRef<(err: Error) => void>();
  const readyRef = useRef(false);
  const pendingInputRef = useRef<ZKInput | null>(null);

  const generateProof = useCallback((zkInput: ZKInput): Promise<ZKProof> => {
    return new Promise((resolve, reject) => {
      resolveRef.current = resolve;
      rejectRef.current = reject;
      setStage('starting');

      if (readyRef.current) {
        setInput(zkInput);
      } else {
        pendingInputRef.current = zkInput;
      }
    });
  }, []);

  const handleReady = useCallback(() => {
    readyRef.current = true;
    if (pendingInputRef.current) {
      setInput(pendingInputRef.current);
      pendingInputRef.current = null;
    }
  }, []);

  const handleProof = useCallback((proof: ZKProof) => {
    setStage('done');
    resolveRef.current?.(proof);
    setInput(null);
  }, []);

  const handleError = useCallback((msg: string) => {
    setStage('error');
    rejectRef.current?.(new Error(msg));
    setInput(null);
  }, []);

  const handleStage = useCallback((s: string) => {
    setStage(s);
  }, []);

  const WebView = (
    <ZKProofWebview
      assetsBaseUrl={API_BASE_URL}
      input={input}
      onProof={handleProof}
      onError={handleError}
      onStage={handleStage}
      onReady={handleReady}
    />
  );

  return { generateProof, WebView, stage };
}
