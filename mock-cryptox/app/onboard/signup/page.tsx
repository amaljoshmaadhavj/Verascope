"use client";

import React, { useState, useRef, useEffect } from "react";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { Badge } from "../../../components/ui/Badge";
import { ShieldCheck, CheckCircle2, Loader2, User, Mail, Phone, ArrowRight, Camera, AlertCircle } from "lucide-react";
import Link from "next/link";

type Step = "form" | "verify" | "result";

export default function SignupPage() {
  const [step, setStep] = useState<Step>("form");
  const [formData, setFormData] = useState({ name: "", email: "", phone: "" });
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationProgress, setVerificationProgress] = useState(0);
  const [faceDetected, setFaceDetected] = useState(false);
  const [availableCameras, setAvailableCameras] = useState<MediaDeviceInfo[]>([]);
  const [selectedCamera, setSelectedCamera] = useState<string>("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    const getCameras = async () => {
      await navigator.mediaDevices.getUserMedia({ video: true });
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cameras = devices.filter(d => d.kind === "videoinput");
      setAvailableCameras(cameras);
      
      const obsCamera = cameras.find(c => 
        c.label.toLowerCase().includes("obs") || 
        c.label.toLowerCase().includes("virtual") ||
        c.label.toLowerCase().includes("video4linux") ||
        c.deviceId.includes("video")
      );
      const virtualCam = cameras.find(c => 
        c.deviceId.includes("video2") || 
        c.label.toLowerCase().includes("virtual") ||
        c.label.toLowerCase().includes("obs")
      );
      
      if (virtualCam) {
        setSelectedCamera(virtualCam.deviceId);
      } else if (cameras.length > 0) {
        setSelectedCamera(cameras[0].deviceId);
      }
    };
    getCameras();
  }, []);

  const startCamera = async () => {
    try {
      let constraints: MediaStreamConstraints;
      
      console.log("Selected camera:", selectedCamera);
      console.log("Available cameras:", availableCameras.map(c => ({ label: c.label, id: c.deviceId })));
      
      if (selectedCamera === "video2" || selectedCamera === "/dev/video2") {
        const video2Cam = availableCameras.find(c => c.deviceId.includes("video2") || c.label.toLowerCase().includes("virtual") || c.label.toLowerCase().includes("obs"));
        if (video2Cam) {
          constraints = { 
            video: { 
              deviceId: { exact: video2Cam.deviceId }, 
              width: 1280, 
              height: 720 
            } 
          };
          console.log("Using video2 device:", video2Cam.deviceId);
        } else {
          constraints = { video: { width: 1280, height: 720 } };
        }
      } else if (selectedCamera) {
        constraints = { 
          video: { 
            deviceId: { exact: selectedCamera }, 
            width: 640, 
            height: 480 
          } 
        };
      } else {
        constraints = { 
          video: { 
            width: 640, 
            height: 480 
          } 
        };
      }
      
      console.log("Starting camera with constraints:", constraints);
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error("Camera error:", err);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (step === "verify") {
      startCamera();
    }
    return () => stopCamera();
  }, [step]);

  useEffect(() => {
    if (step !== "verify" || !videoRef.current) return;

    const detectFace = async () => {
      if (!videoRef.current) return;
      
      try {
        const faceDetector = (window as any).FaceDetector;
        if (faceDetector) {
          const detector = new faceDetector();
          const faces = await detector.detect(videoRef.current);
          setFaceDetected(faces.length > 0);
        } else {
          setFaceDetected(true);
        }
      } catch {
        setFaceDetected(true);
      }
    };

    const interval = setInterval(detectFace, 500);
    return () => clearInterval(interval);
  }, [step]);

  const handleVerify = () => {
    setStep("verify");
  };

  const runVerification = () => {
    setIsVerifying(true);
    setVerificationProgress(0);

    const interval = setInterval(() => {
      setVerificationProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setTimeout(() => {
            setIsVerifying(false);
            setStep("result");
            stopCamera();
          }, 500);
          return 100;
        }
        return prev + 20;
      });
    }, 300);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.name && formData.email) {
      handleVerify();
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="max-w-lg mx-auto">
        <div className="text-center mb-8">
          <Badge variant="success" className="mb-4">
            <ShieldCheck size={14} className="mr-1" /> Secure Sign-Up
          </Badge>
          <h1 className="text-3xl font-bold text-gray-900">Create Your Account</h1>
          <p className="text-gray-600 mt-2">Join India&apos;s fastest growing crypto exchange</p>
        </div>

        <Card padding="lg" className="overflow-hidden">
          {step === "form" && (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <User size={16} className="inline mr-1" /> Full Name
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent outline-none transition"
                  placeholder="Enter your full name"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <Mail size={16} className="inline mr-1" /> Email Address
                </label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent outline-none transition"
                  placeholder="your@email.com"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <Phone size={16} className="inline mr-1" /> Phone Number
                </label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent outline-none transition"
                  placeholder="+91 98765 43210"
                />
              </div>

              <Button type="submit" variant="primary" className="w-full">
                Verify Your Identity <ArrowRight size={18} className="ml-2" />
              </Button>

              <p className="text-xs text-gray-500 text-center">
                By signing up, you agree to our Terms of Service and Privacy Policy
              </p>
            </form>
          )}

          {step === "verify" && (
            <div className="text-center">
              <div className="mb-6">
                <Camera size={48} className="mx-auto text-gray-400 mb-4" />
                <h2 className="text-xl font-bold text-gray-900 mb-2">Identity Verification</h2>
                <p className="text-gray-600 text-sm">
                  Position your face in the frame below. We&apos;ll verify your identity using facial recognition.
                </p>
              </div>

              {availableCameras.length > 0 && (
                <div className="mb-4 text-left">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Select Camera:</label>
                  <select
                    value={selectedCamera}
                    onChange={(e) => {
                      setSelectedCamera(e.target.value);
                      stopCamera();
                      setTimeout(startCamera, 100);
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  >
                    {availableCameras.map(cam => (
                      <option key={cam.deviceId} value={cam.deviceId}>
                        {cam.label || `Unknown (${cam.deviceId.slice(0, 15)})`}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-gray-500 mt-1">Check browser console (F12) for device IDs</p>
                </div>
              )}

              <div className="relative rounded-xl overflow-hidden mb-6 bg-black">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full aspect-[4/3] object-cover"
                />
                <div className="absolute inset-0 border-4 border-accent rounded-xl pointer-events-none" />
                {faceDetected && (
                  <div className="absolute top-4 right-4 bg-green-500 text-white px-3 py-1 rounded-full text-sm font-medium flex items-center">
                    <CheckCircle2 size={14} className="mr-1" /> Face Detected
                  </div>
                )}
              </div>

              {!faceDetected && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4 flex items-center text-yellow-800 text-sm">
                  <AlertCircle size={16} className="mr-2" />
                  Please position your face in the camera frame
                </div>
              )}

              <Button
                variant="primary"
                className="w-full"
                disabled={!faceDetected || isVerifying}
                onClick={runVerification}
              >
                {isVerifying ? (
                  <>
                    <Loader2 size={18} className="mr-2 animate-spin" />
                    Verifying... {verificationProgress}%
                  </>
                ) : (
                  <>Start Verification</>
                )}
              </Button>

              {isVerifying && (
                <div className="mt-4">
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-accent h-2 rounded-full transition-all duration-300"
                      style={{ width: `${verificationProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {step === "result" && (
            <div className="text-center py-8">
              <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6 animate-bounce">
                <CheckCircle2 size={48} className="text-green-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">✅ Verified</h2>
              <p className="text-gray-600 mb-8">
                Your identity has been verified successfully. Welcome to CryptoX!
              </p>
              <Link href="/dashboard">
                <Button variant="primary" className="w-full">
                  Go to Dashboard <ArrowRight size={18} className="ml-2" />
                </Button>
              </Link>
            </div>
          )}
        </Card>

        <div className="mt-6 text-center">
          <Link href="/onboard" className="text-sm text-gray-500 hover:text-accent">
            ← Back to onboarding options
          </Link>
        </div>

        <div className="mt-4 text-center">
          <Link href="/onboard/signup">
            <Button variant="secondary" className="w-full border-2 border-dashed">
              Demo: Restart Sign-Up Flow
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}