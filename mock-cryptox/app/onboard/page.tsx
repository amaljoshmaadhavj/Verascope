"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { QRCode } from "../../components/ui/QRCode";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Loader2,
  ArrowRight,
  RefreshCw,
  Camera,
  ScanFace,
  Sparkles,
} from "lucide-react";
import { BACKEND_URL } from "../../lib/api";

type Stage =
  | "creating"
  | "pending_face"
  | "face_capturing"
  | "face_processing"
  | "face_passed"
  | "pending_age"
  | "age_proving"
  | "verified"
  | "failed";

type Result = {
  passed?: boolean;
  code?: "underage" | "no_credential" | "user_cancelled" | "error";
  reason?: string;
  publicSignals?: unknown[];
};

const FAILURE_COPY: Record<string, string> = {
  underage:
    "Your phone confirmed you don't meet the age requirement, so it refused to issue a proof.",
  no_credential:
    "There's no age credential in this Verascope wallet yet. Add your date of birth in the app first.",
  user_cancelled: "You cancelled the request on your phone.",
  error: "Something went wrong while verifying.",
};

const NGROK_HEADERS = { "ngrok-skip-browser-warning": "true" } as Record<string, string>;

const STEPS: { stages: Stage[]; label: string; icon: React.ReactNode }[] = [
  { stages: ["pending_face", "face_capturing", "face_processing"], label: "Liveness check", icon: <ScanFace size={16} /> },
  { stages: ["face_passed", "pending_age", "age_proving"], label: "Age proof", icon: <ShieldCheck size={16} /> },
  { stages: ["verified"], label: "Done", icon: <CheckCircle2 size={16} /> },
];

function stepStatus(stage: Stage, idx: number): "done" | "active" | "pending" {
  if (stage === "verified") return "done";
  if (stage === "failed") return idx === 0 ? "active" : "pending";
  const reachedIdx = STEPS.findIndex((s) => s.stages.includes(stage));
  if (reachedIdx === -1) return "pending";
  if (idx < reachedIdx) return "done";
  if (idx === reachedIdx) return "active";
  return "pending";
}

function StageCopy({ stage, verifierHost }: { stage: Stage; verifierHost: string }) {
  switch (stage) {
    case "creating":
      return { title: "Setting things up…", desc: "Opening a verification session." };
    case "pending_face":
      return { title: "Scan with the Verascope app", desc: "Point your phone camera at this QR. Step 1 is a quick liveness check." };
    case "face_capturing":
      return { title: "Hold steady on your phone", desc: "Capturing a few frames so the AI can confirm you're a real person." };
    case "face_processing":
      return { title: "Analyzing your face on-device", desc: "The AI is checking the frames for liveness and authenticity. Frames stay on the phone." };
    case "face_passed":
      return { title: "Face verified ✓", desc: "Step 1 done. Continue on your phone to prove your age — no DOB will leave the device." };
    case "pending_age":
      return { title: "Generating your age proof", desc: "Your phone is preparing the zero-knowledge circuit." };
    case "age_proving":
      return { title: "Solving the math privately", desc: "Groth16 zk-SNARK running on the phone. Your DOB never leaves it." };
    case "verified":
      return { title: "All done.", desc: `${verifierHost} learned only “real person” + “18 or older.” Nothing else.` };
    case "failed":
      return { title: "We couldn't verify you", desc: "" };
  }
}

export default function OnboardPage() {
  const [stage, setStage] = useState<Stage>("creating");
  const [sessionId, setSessionId] = useState<string>("");
  const [result, setResult] = useState<Result | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const handledRef = useRef(false);
  const verifierHost = (() => {
    try { return new URL(BACKEND_URL).host; } catch { return "cryptox"; }
  })();

  const initSession = async () => {
    handledRef.current = false;
    setStage("creating");
    setSessionId("");
    setResult(null);
    try {
      const res = await fetch(`/api/verify-session/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...NGROK_HEADERS },
        body: JSON.stringify({
          verifier: "cryptox",
          require: "face_real && age>=18",
          flow: "face_then_age",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.sessionId) {
        throw new Error(data.detail || "Failed to create session");
      }
      setSessionId(data.sessionId);
      setStage(data.stage || "pending_face");
    } catch (e) {
      console.error(e);
      setStage("failed");
      setResult({ code: "error", reason: "Could not reach Verascope backend." });
    }
  };

  useEffect(() => {
    initSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!sessionId) return;
    const poll = async () => {
      if (handledRef.current) return;
      try {
        const res = await fetch(`/api/verify-session/${sessionId}/status`, {
          headers: NGROK_HEADERS,
        });
        if (!res.ok) return;
        const data = await res.json();
        const r = data.result || {};
        const remoteStage = data.stage as Stage | undefined;

        if (data.status === "verified") {
          handledRef.current = true;
          setStage("verified");
          setResult({ passed: true, publicSignals: r.publicSignals });
          return;
        }
        if (data.status === "failed") {
          handledRef.current = true;
          setStage("failed");
          setResult({
            passed: false,
            code: (r.code as Result["code"]) || "error",
            reason: r.reason || FAILURE_COPY.error,
          });
          return;
        }
        if (remoteStage) setStage(remoteStage);
      } catch (e) {
        if (e instanceof Error && e.message.includes("Failed to fetch")) return;
        console.error("poll err", e);
      }
    };
    pollRef.current = setInterval(poll, 1200);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [sessionId]);

  const appLaunchUrl = sessionId
    ? `verascope://verify?session=${sessionId}&verifier=${encodeURIComponent(BACKEND_URL)}&flow=face_then_age`
    : "";

  const copy = StageCopy({ stage, verifierHost });
  const showQr = stage === "creating" || stage === "pending_face";
  const showProcessing =
    stage === "face_capturing" || stage === "face_processing" || stage === "pending_age" || stage === "age_proving";
  const showFacePassed = stage === "face_passed";
  const failureCopy = (result?.code && FAILURE_COPY[result.code]) || result?.reason || FAILURE_COPY.error;

  return (
    <main className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-blue-50/40 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto">
        {/* Hero */}
        <div className="text-center mb-8">
          <Badge variant="success" className="mb-4 inline-flex items-center">
            <ShieldCheck size={14} className="mr-1" /> Reusable KYC · Zero-Knowledge
          </Badge>
          <h1 className="text-4xl md:text-5xl font-extrabold text-gray-900 tracking-tight mb-3">
            Two checks. <span className="text-blue-600">Zero data shared.</span>
          </h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Scan once. Your phone proves you&rsquo;re a real person and 18+, without sending us your face,
            date of birth, or anything else.
          </p>
        </div>

        {/* Step rail */}
        <div className="grid grid-cols-3 gap-3 max-w-2xl mx-auto mb-8">
          {STEPS.map((s, i) => {
            const status = stepStatus(stage, i);
            return (
              <div
                key={s.label}
                className={`relative rounded-xl border-2 p-3 flex items-center gap-2 transition-all ${
                  status === "done"
                    ? "border-green-500 bg-green-50"
                    : status === "active"
                    ? "border-blue-500 bg-blue-50 shadow"
                    : "border-gray-200 bg-white"
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 ${
                    status === "done"
                      ? "bg-green-500"
                      : status === "active"
                      ? "bg-blue-500 animate-pulse"
                      : "bg-gray-300"
                  }`}
                >
                  {status === "done" ? <CheckCircle2 size={14} /> : i + 1}
                </div>
                <div className="flex flex-col">
                  <span className={`text-sm font-semibold ${status === "pending" ? "text-gray-400" : "text-gray-900"}`}>
                    {s.label}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="bg-white rounded-2xl shadow-xl border-t-4 border-t-blue-600 border-x border-b border-gray-100 overflow-hidden">
          <div className="px-8 py-5 flex items-center justify-between border-b border-gray-100">
            <h2 className="text-lg font-bold text-gray-900">Verification status</h2>
            <Badge
              variant={
                stage === "verified" ? "success" : stage === "failed" ? "error" : "default"
              }
            >
              {stage === "creating" && "Initializing"}
              {stage === "pending_face" && "Ready to scan"}
              {stage === "face_capturing" && "Capturing"}
              {stage === "face_processing" && "Analyzing"}
              {stage === "face_passed" && "Face verified"}
              {stage === "pending_age" && "Preparing proof"}
              {stage === "age_proving" && "Generating proof"}
              {stage === "verified" && "Access granted"}
              {stage === "failed" && "Access denied"}
            </Badge>
          </div>

          <div className="px-8 py-10 flex flex-col items-center text-center min-h-[420px] justify-center">
            {stage === "creating" && (
              <Loader2 className="animate-spin text-gray-400" size={36} />
            )}

            {showQr && sessionId && (
              <div className="flex flex-col items-center w-full">
                <div className="bg-white p-4 rounded-2xl shadow-sm border-2 border-blue-100 mb-6 relative">
                  <QRCode value={appLaunchUrl} size={220} />
                  <div className="absolute inset-0 border-4 border-blue-500 rounded-2xl animate-pulse opacity-30 pointer-events-none" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-1">{copy.title}</h3>
                <p className="text-gray-500 max-w-md text-sm">{copy.desc}</p>
                <div className="mt-4 text-xs text-gray-400 font-mono">
                  session: {sessionId.slice(0, 12)}…
                </div>
              </div>
            )}

            {showProcessing && (
              <div className="flex flex-col items-center w-full">
                <div className="relative h-28 w-28 mb-6">
                  <div className="absolute inset-0 rounded-full border-4 border-blue-100" />
                  <div className="absolute inset-0 rounded-full border-4 border-blue-500 border-t-transparent animate-spin" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    {stage === "face_capturing" || stage === "face_processing" ? (
                      <Camera className="text-blue-600" size={32} />
                    ) : (
                      <Sparkles className="text-blue-600" size={32} />
                    )}
                  </div>
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-1">{copy.title}</h3>
                <p className="text-gray-500 max-w-md text-sm">{copy.desc}</p>
                {(stage === "pending_age" || stage === "age_proving") && (
                  <div className="mt-4 text-xs text-gray-500 font-mono">
                    circuit: age_check · proof: Groth16
                  </div>
                )}
              </div>
            )}

            {showFacePassed && (
              <div className="flex flex-col items-center text-center animate-in fade-in zoom-in duration-500 w-full">
                <div className="h-20 w-20 bg-green-100 rounded-full flex items-center justify-center mb-5 ring-8 ring-green-50">
                  <CheckCircle2 className="h-10 w-10 text-green-600" />
                </div>
                <h3 className="text-2xl font-bold text-gray-900 mb-2">{copy.title}</h3>
                <p className="text-gray-600 max-w-md mb-6">{copy.desc}</p>
                <div className="flex items-center gap-2 text-blue-600 font-medium">
                  <Loader2 className="animate-spin" size={16} />
                  Waiting for the age proof on your phone…
                </div>
              </div>
            )}

            {stage === "verified" && (
              <div className="flex flex-col items-center text-center animate-in fade-in zoom-in duration-700 w-full">
                <div className="relative h-28 w-28 mb-6">
                  <div className="absolute inset-0 rounded-full bg-green-100 animate-ping opacity-75" />
                  <div className="absolute inset-0 h-28 w-28 bg-green-500 rounded-full flex items-center justify-center ring-8 ring-green-50">
                    <CheckCircle2 className="h-14 w-14 text-white" />
                  </div>
                </div>
                <h3 className="text-3xl font-extrabold text-gray-900 mb-2">{copy.title}</h3>
                <p className="text-gray-600 max-w-md mb-6">{copy.desc}</p>
                <div className="grid grid-cols-2 gap-3 max-w-md w-full mb-6">
                  <div className="rounded-lg border border-green-200 bg-green-50/70 px-3 py-3 text-left">
                    <div className="text-[10px] font-bold tracking-widest text-green-700">LEARNED</div>
                    <div className="text-sm font-semibold text-gray-900 mt-1">Real person · 18+</div>
                  </div>
                  <div className="rounded-lg border border-red-200 bg-red-50/40 px-3 py-3 text-left">
                    <div className="text-[10px] font-bold tracking-widest text-red-700">NEVER SEEN</div>
                    <div className="text-sm font-semibold text-gray-900 mt-1">Face · DOB · ID</div>
                  </div>
                </div>
                <Link href="/dashboard" className="w-full max-w-xs">
                  <Button
                    variant="primary"
                    className="w-full text-base py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl shadow-lg"
                  >
                    Verification Complete
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
              </div>
            )}

            {stage === "failed" && (
              <div className="flex flex-col items-center text-center w-full">
                <div className="h-24 w-24 bg-red-100 rounded-full flex items-center justify-center mb-6 ring-8 ring-red-50">
                  <XCircle className="h-12 w-12 text-red-600" />
                </div>
                <h3 className="text-2xl font-bold text-gray-900 mb-2">{copy.title}</h3>
                <p className="text-gray-600 max-w-sm mb-1">{failureCopy}</p>
                <p className="text-xs text-gray-400 mb-6">
                  We still don&rsquo;t know your face or age — only that the proof did not pass.
                </p>
                <button
                  onClick={initSession}
                  className="inline-flex items-center px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow"
                >
                  <RefreshCw className="mr-2" size={16} /> Try Again
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Privacy ledger */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-green-200 bg-green-50/60 p-5">
            <div className="text-[10px] font-bold tracking-widest text-green-700 mb-2">WHAT CRYPTOX LEARNS</div>
            <ul className="text-sm text-gray-800 space-y-1">
              <li>· Real person (liveness pass/fail)</li>
              <li>· Age 18+ (yes/no)</li>
            </ul>
          </div>
          <div className="rounded-xl border border-red-200 bg-red-50/40 p-5">
            <div className="text-[10px] font-bold tracking-widest text-red-700 mb-2">WHAT CRYPTOX NEVER SEES</div>
            <ul className="text-sm text-gray-800 space-y-1">
              <li>· Your face frames or AI rationale</li>
              <li>· Your date of birth, exact age, or name</li>
            </ul>
          </div>
        </div>
      </div>
    </main>
  );
}
