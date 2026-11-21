import { NextResponse } from "next/server";
import { inngest } from "@/lib/inngest/client";
import { validateWorkflow } from "@/lib/workflow/graph";
import type { WorkflowDefinition } from "@/lib/workflow/types";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const workflow = body.workflow as WorkflowDefinition;
    const input = body.input;

    if (
      !workflow ||
      !Array.isArray(workflow.nodes) ||
      !Array.isArray(workflow.edges) ||
      typeof input !== "string" ||
      !input.trim()
    ) {
      return NextResponse.json(
        { error: "Invalid workflow or input." },
        { status: 400 }
      );
    }

    const errors = validateWorkflow(workflow);

    if (errors.length > 0) {
      return NextResponse.json(
        { error: errors.join(" ") },
        { status: 400 }
      );
    }

    const result = await inngest.send({
      name: "workflow/execute",
      data: {
        workflow,
        input,
      },
    });

    return NextResponse.json({
      success: true,
      eventId: result.ids[0],
      status: "queued",
    });
  } catch (error) {
    console.error("Workflow execution request failed:", error);

    return NextResponse.json(
      { error: "Unable to start workflow execution." },
      { status: 500 }
    );
  }
}
