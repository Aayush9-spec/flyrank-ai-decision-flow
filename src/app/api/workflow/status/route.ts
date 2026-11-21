import { NextResponse } from "next/server";

interface InngestRun {
  run_id: string;
  status: string;
}

interface ExecutionLog {
  nodeId: string;
  nodeLabel: string;
  decision: "YES" | "NO";
  timestamp: string;
}

function parseOutput(output: unknown): Record<string, unknown> {
  if (typeof output === "string") {
    try {
      return JSON.parse(output);
    } catch {
      return {};
    }
  }

  if (output && typeof output === "object") {
    return output as Record<string, unknown>;
  }

  return {};
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  try {
    const eventId = searchParams.get("eventId");

    if (!eventId) {
      return NextResponse.json(
        { error: "Missing eventId." },
        { status: 400 }
      );
    }

    const isLocal = process.env.INNGEST_DEV === "1";
    const baseUrl = isLocal
      ? "http://localhost:8288"
      : "https://api.inngest.com";

    const headers: HeadersInit = {};

    if (!isLocal) {
      const signingKey = process.env.INNGEST_SIGNING_KEY;

      if (!signingKey) {
        return NextResponse.json(
          { error: "Inngest signing key is not configured." },
          { status: 500 }
        );
      }

      headers.Authorization = `Bearer ${signingKey}`;
    }

    const runsResponse = await fetch(
      `${baseUrl}/v1/events/${encodeURIComponent(eventId)}/runs`,
      { headers, cache: "no-store" }
    );

    if (!runsResponse.ok) {
      throw new Error("Unable to retrieve Inngest runs.");
    }

    const runsPayload = await runsResponse.json();
    const runs = runsPayload.data as InngestRun[] | undefined;

    if (!runs?.length) {
      return NextResponse.json({
        status: "queued",
        logs: [],
        executionOrder: [],
      });
    }

    const run = runs[0];
    const normalizedStatus = run.status.toLowerCase();

    const status =
      normalizedStatus === "completed"
        ? "completed"
        : normalizedStatus === "failed" ||
            normalizedStatus === "cancelled"
          ? "failed"
          : normalizedStatus === "running"
            ? "running"
            : "queued";

    const traceResponse = await fetch(
      `${baseUrl}/v2/runs/${encodeURIComponent(run.run_id)}/trace?includeOutput=true`,
      { headers, cache: "no-store" }
    );

    if (!traceResponse.ok) {
      return NextResponse.json({
        status,
        runId: run.run_id,
        logs: [],
        executionOrder: [],
      });
    }

    const tracePayload = await traceResponse.json();
    const rootSpan = tracePayload.data?.rootSpan;
    const output = parseOutput(rootSpan?.output);

    const logs = Array.isArray(output.logs)
      ? (output.logs as ExecutionLog[])
      : [];

    const executionOrder = Array.isArray(output.executionOrder)
      ? (output.executionOrder as string[])
      : logs.map((log) => log.nodeId);

    return NextResponse.json({
      status,
      runId: run.run_id,
      logs,
      executionOrder,
      activeNodeId:
        status === "running"
          ? logs[logs.length - 1]?.nodeId ?? null
          : null,
      finalNodeId:
        typeof output.finalNodeId === "string"
          ? output.finalNodeId
          : null,
      error:
        typeof output.error === "string"
          ? output.error
          : null,
    });
  } catch (error) {
    console.error("Workflow status request failed:", error);

    return NextResponse.json(
      { error: "Unable to retrieve workflow status." },
      { status: 500 }
    );
  }
}
