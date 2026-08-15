export const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:8000";

/**
 * Helper to call our own Next.js API route, which in turn could call the FastAPI backend
 */
export async function checkVerificationStatus(sessionId: string) {
  // Mock polling: In a real app we'd poll our backend or use WebSockets.
  // For demo, we can simulate a response if we don't have a real backend connected.
  try {
    const res = await fetch(`/api/session/${sessionId}`);
    if (!res.ok) return { status: "pending" };
    return await res.json();
  } catch (error) {
    console.error("Failed to check status", error);
    return { status: "error" };
  }
}
