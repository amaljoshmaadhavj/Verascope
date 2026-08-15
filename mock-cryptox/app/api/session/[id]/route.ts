import { NextResponse } from "next/server";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  
  // In a real environment, this might check a Redis store or database mapping sessionId -> status
  // For the Mock UI, if the endpoint is called we will just reply pending for now, as the React 
  // app forces a success fallback for the demo.
  
  return NextResponse.json({
    sessionId: id,
    status: "pending" 
  });
}
