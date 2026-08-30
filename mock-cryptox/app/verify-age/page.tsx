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
  Terminal,
  Lock,
} from "lucide-react";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:8000";

type Status = "init" | "pending" | "verified" | "failed" | "error";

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
  error: "Something went wrong while generating the proof.",
};

const NGROK_HEADERS = { "ngrok-skip-browser-warning": "true" } as Record<string, string>;

export default function VerifyAgePage() {
  const [status, setStatus] = useState<Status>("init");
  const [sessionId, setSessionId] = useState<string>("");
  const [result, setResult] = useState<Result | null>(null);
  const [logs, setLogs] = useState<{ id: number; msg: string; type: string }[]>([]);
  const pollInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const logId = useRef(0);
  const handledRef = useRef(false);

  const addLog = (msg: string, type: "system" | "crypto" | "network" | "success" | "error" = "system") => {
    setLogs((prev) => [...prev, { id: logId.current++, msg, type }]);
  };

  const initSession = async () => {
    try {
      handledRef.current = false;
      setLogs([]);
      addLog("Opening a verification session...", "system");
      setStatus("init");
      setSessionId("");
      setResult(null);

      const res = await fetch(`/api/verify-session/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...NGROK_HEADERS },
        body: JSON.stringify({ verifier: "cryptox", require: "age>=18" }),
      });
      const data = await res.json();
      if (!res.ok || !data.sessionId) {
        throw new Error(data.detail || data.error || "Failed to retrieve sessionId from backend");
      }
      setSessionId(data.sessionId);
      setStatus("pending");
      addLog(
        `Session ready. Waiting for someone to scan the QR... (id: ${data.sessionId.slice(0, 8)}...)`,
        "system"
      );
    } catch (e: any) {
      console.error(e);
      setStatus("error");
      addLog(`Failed to create session: ${e.message}`, "error");
    }
  };

  useEffect(() => {
    initSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pollSession = async () => {
    if (handledRef.current || status !== "pending" || !sessionId) return;
    try {
      const res = await fetch(`/api/verify-session/${sessionId}/status`, {
        headers: NGROK_HEADERS,
      });
      if (!res.ok) return;
      const data = await res.json();
      const statusStr = data.status;
      const r = data.result || {};

      // Show IP alert if detected
      if (data.ip_alert && !handledRef.current) {
        const alert = data.ip_alert;
        addLog(
          `IP Alert: Session device changed networks (${alert.original_ip} → ${alert.new_ip})`,
          "error"
        );
      }

      if (statusStr === "verified") {
        handledRef.current = true;
        setStatus("verified");
        addLog("Phone sent us something...", "system");
        setTimeout(
          () =>
            addLog(
              "Personal data received: 0 bytes (no DOB, no name, no ID).",
              "network"
            ),
          600
        );
        setTimeout(
          () => addLog("Checking the math (Groth16 zk-SNARK)...", "crypto"),
          1400
        );
        setTimeout(() => {
          if (Array.isArray(r.publicSignals) && r.publicSignals[0] !== undefined) {
            addLog(
              `Proof says: age ≥ 18 → answer = ${r.publicSignals[0]}.`,
              "crypto"
            );
          }
          addLog("Verified. Access granted.", "success");
          setResult({ passed: true, publicSignals: r.publicSignals });
        }, 2200);
      } else if (statusStr === "failed") {
        handledRef.current = true;
        setStatus("failed");
        const code = (r.code as Result["code"]) || "error";
        const reason = r.reason || FAILURE_COPY[code] || "Verification rejected.";
        addLog(`Phone refused to issue a proof.`, "system");
        addLog(reason, "error");
        addLog("Still received: 0 bytes of personal data.", "network");
        setResult({ passed: false, code, reason });
      }
    } catch (e) {
      if (e instanceof Error && e.message.includes("Failed to fetch")) {
        return; // Ignore network connectivity errors during polling
      }
      console.error("Poll err", e);
    }
  };

  useEffect(() => {
    if (status === "pending") {
      pollInterval.current = setInterval(pollSession, 1500);
    }
    return () => {
      if (pollInterval.current) clearInterval(pollInterval.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, sessionId]);

  const appLaunchUrl = sessionId
    ? `verascope://verify?session=${sessionId}&verifier=${encodeURIComponent(BACKEND_URL)}`
    : "";

  const failureCopy = (result?.code && FAILURE_COPY[result.code]) || FAILURE_COPY.error;

  return (
    <main className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-blue-50/40 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl w-full mx-auto">
        {/* Hero */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-blue-100 text-blue-600 mb-4">
            <ShieldCheck size={28} />
          </div>
          <h1 className="text-4xl md:text-5xl font-extrabold text-gray-900 tracking-tight mb-3">
            Prove your age. <span className="text-blue-600">Reveal nothing.</span>
          </h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Scan the QR with your Verascope app. Your phone proves you&rsquo;re 18+
            without ever sending us your date of birth.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-stretch">
          {/* LEFT: Status (3 cols) */}
          <div className="lg:col-span-3 flex flex-col">
            <div className="flex flex-col flex-1 bg-white rounded-2xl shadow-xl border-t-4 border-t-blue-600 border-x border-b border-gray-100 overflow-hidden min-h-[520px]">
              <div className="px-8 py-6 flex items-center justify-between border-b border-gray-100">
                <h2 className="text-lg font-bold text-gray-900">Verification Status</h2>
                <Badge
                  variant={
                    status === "verified"
                      ? "success"
                      : status === "failed" || status === "error"
                      ? "error"
                      : "default"
                  }
                >
                  {status === "init" && "Initializing"}
                  {status === "pending" && "Ready to scan"}
                  {status === "verified" && "Access granted"}
                  {status === "failed" && "Access denied"}
                  {status === "error" && "System error"}
                </Badge>
              </div>

              <div className="flex-1 flex flex-col items-center justify-center px-8 py-10">
                {(status === "init" || status === "pending") && (
                  <div className="flex flex-col items-center w-full">
                    <div className="bg-white p-4 rounded-2xl shadow-sm border-2 border-blue-100 mb-6 relative">
                      {sessionId ? (
                        <>
                          <QRCode value={appLaunchUrl} size={220} />
                          <div className="absolute inset-0 border-4 border-blue-500 rounded-2xl animate-pulse opacity-30 pointer-events-none" />
                        </>
                      ) : (
                        <div className="w-[220px] h-[220px] bg-gray-100 animate-pulse rounded-xl flex items-center justify-center">
                          <Loader2 className="animate-spin text-gray-400" size={32} />
                        </div>
                      )}
                    </div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-1">
                      Scan with the Verascope app
                    </h3>
                    <p className="text-gray-500 text-center text-sm max-w-sm">
                      Open Verascope on your phone and point the camera at this QR
                      code. The proof is generated on your device.
                    </p>
                    {sessionId && (
                      <div className="mt-4 text-xs text-gray-400 font-mono">
                        session: {sessionId.slice(0, 12)}…
                      </div>
                    )}
                  </div>
                )}

                {status === "verified" && (
                  <div className="flex flex-col items-center text-center animate-in fade-in zoom-in duration-500 w-full">
                    <div className="h-24 w-24 bg-green-100 rounded-full flex items-center justify-center mb-6 ring-8 ring-green-50">
                      <CheckCircle2 className="h-12 w-12 text-green-600" />
                    </div>
                    <h3 className="text-2xl font-bold text-gray-900 mb-2">
                      You&rsquo;re in.
                    </h3>
                    <p className="text-gray-600 max-w-sm mb-2">
                      We confirmed you&rsquo;re 18 or older. We never saw your date
                      of birth, name, or any other personal data.
                    </p>
                    <Link href="/dashboard" className="mt-6 w-full max-w-xs">
                      <Button
                        variant="primary"
                        className="w-full text-base py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow"
                      >
                        Continue to CryptoX
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </Link>
                  </div>
                )}

                {(status === "failed" || status === "error") && (
                  <div className="flex flex-col items-center text-center w-full">
                    <div className="h-24 w-24 bg-red-100 rounded-full flex items-center justify-center mb-6 ring-8 ring-red-50">
                      <XCircle className="h-12 w-12 text-red-600" />
                    </div>
                    <h3 className="text-2xl font-bold text-gray-900 mb-2">
                      We couldn&rsquo;t verify you
                    </h3>
                    <p className="text-gray-600 max-w-sm mb-1">{failureCopy}</p>
                    <p className="text-xs text-gray-400 mb-6">
                      Notice: we still don&rsquo;t know your real age — only that
                      the proof did not pass.
                    </p>
                    <button
                      onClick={initSession}
                      className="inline-flex items-center px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow transition"
                    >
                      <RefreshCw className="mr-2" size={16} /> Try Again
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT: Bouncer Analogy + Terminal (2 cols) */}
          <div className="lg:col-span-2 flex flex-col gap-6">
            {/* Bouncer Analogy — raw div, no Card override */}
            <div className="rounded-2xl shadow-xl border border-gray-700 bg-gray-900 text-gray-100 p-6">
              <div className="flex items-center pb-3 mb-4 border-b border-gray-700">
                <Lock className="text-green-400 mr-3" size={20} />
                <h2 className="text-base font-bold text-white tracking-wide">
                  The bouncer analogy
                </h2>
              </div>
              <p className="text-gray-300 text-sm leading-relaxed mb-3">
                <strong className="text-white">Old way:</strong> hand a bouncer
                your wallet. They learn your exact birthday, name, and address
                — just to check if you&rsquo;re 18.
              </p>
              <p className="text-gray-300 text-sm leading-relaxed mb-3">
                <strong className="text-white">Verascope way:</strong> your phone
                solves a sealed math puzzle (
                <code className="text-green-400 bg-gray-800 px-1.5 py-0.5 rounded text-xs">
                  current_year − birth_year ≥ 18
                </code>
                ) and hands the bouncer just the answer.
              </p>
              <p className="text-gray-400 text-xs leading-relaxed italic">
                The math is unforgeable. The bouncer learns one bit. Your data
                stays in your pocket.
              </p>
            </div>

            {/* Terminal log — raw div */}
            <div className="rounded-2xl shadow-2xl border border-gray-800 bg-black text-green-400 font-mono text-xs overflow-hidden flex flex-col flex-1 min-h-[260px]">
              <div className="bg-gray-900 px-4 py-2.5 flex items-center justify-between border-b border-gray-800">
                <div className="flex items-center">
                  <Terminal size={14} className="text-gray-300 mr-2" />
                  <span className="text-gray-200 font-sans text-[10px] font-bold tracking-widest">
                    NETWORK AUDIT · LIVE
                  </span>
                </div>
                <div className="flex gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-red-500/70" />
                  <span className="w-2 h-2 rounded-full bg-yellow-500/70" />
                  <span className="w-2 h-2 rounded-full bg-green-500/70" />
                </div>
              </div>
              <div className="p-4 overflow-y-auto flex-1 space-y-2">
                {logs.length === 0 && (
                  <div className="text-gray-600 italic">
                    waiting for activity...
                  </div>
                )}
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="animate-in slide-in-from-left-2 duration-300 flex items-start"
                  >
                    {log.type === "system" && (
                      <span className="text-blue-400 mr-2 shrink-0">
                        [SYSTEM]
                      </span>
                    )}
                    {log.type === "network" && (
                      <span className="text-yellow-400 mr-2 shrink-0">
                        [NETWORK]
                      </span>
                    )}
                    {log.type === "crypto" && (
                      <span className="text-purple-400 mr-2 shrink-0">
                        [CRYPTO]
                      </span>
                    )}
                    {log.type === "success" && (
                      <span className="text-green-500 font-bold mr-2 shrink-0">
                        [SUCCESS]
                      </span>
                    )}
                    {log.type === "error" && (
                      <span className="text-red-500 font-bold mr-2 shrink-0">
                        [REJECTED]
                      </span>
                    )}
                    <span
                      className={
                        log.type === "error" ? "text-red-300" : "text-green-300"
                      }
                    >
                      {log.msg}
                    </span>
                  </div>
                ))}
                {status === "pending" && (
                  <div className="animate-pulse text-green-500 mt-1 font-bold">
                    _
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Privacy ledger - bottom strip */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-green-200 bg-green-50/60 p-5 flex items-start">
            <div className="w-9 h-9 rounded-full bg-green-600 text-white flex items-center justify-center flex-shrink-0 mr-3 font-bold text-sm">
              1
            </div>
            <div>
              <div className="text-sm font-bold text-gray-900 mb-1">
                What CryptoX learns
              </div>
              <div className="text-sm text-gray-700">
                A single yes/no: are you 18 or older?
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-red-200 bg-red-50/40 p-5 flex items-start">
            <div className="w-9 h-9 rounded-full bg-red-500 text-white flex items-center justify-center flex-shrink-0 mr-3 font-bold text-sm">
              0
            </div>
            <div>
              <div className="text-sm font-bold text-gray-900 mb-1">
                What CryptoX never sees
              </div>
              <div className="text-sm text-gray-700">
                Your date of birth, exact age, name, ID, photo, or location.
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
