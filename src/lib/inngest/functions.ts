import { inngest } from "./client";
import { evaluateDecision } from "../ai/evaluate";
import {
  getNextNode,
  getNode,
  validateWorkflow,
} from "../workflow/graph";
import type {
  WorkflowDefinition,
  WorkflowExecutionResult,
  ExecutionLog,
} from "../workflow/types";

interface ExecuteWorkflowEvent {
  workflow: WorkflowDefinition;
  input: string;
}

export const executeWorkflow = inngest.createFunction(
  {
    id: "execute-ai-decision-workflow",
    retries: 2,
    triggers: {
      event: "workflow/execute",
    },
  },
  async ({ event, step }): Promise<WorkflowExecutionResult> => {
    const { workflow, input } = event.data as ExecuteWorkflowEvent;

    if (
      !workflow ||
      !Array.isArray(workflow.nodes) ||
      !Array.isArray(workflow.edges) ||
      typeof input !== "string" ||
      !input.trim()
    ) {
      throw new Error("Invalid workflow execution payload.");
    }

    const errors = validateWorkflow(workflow);

    if (errors.length > 0) {
      throw new Error(errors.join(" "));
    }

    const executionOrder: string[] = [];
    const logs: ExecutionLog[] = [];

    let currentNodeId: string | null = workflow.nodes[0].id;
    let count = 0;

    while (currentNodeId && count < 50) {
      const node = getNode(workflow.nodes, currentNodeId);

      if (!node) {
        throw new Error(`Node ${currentNodeId} was not found.`);
      }

      const decision = await step.run(
        `decision-${count}-${node.id}`,
        () => evaluateDecision(node.data.prompt, input)
      );

      executionOrder.push(node.id);

      logs.push({
        nodeId: node.id,
        nodeLabel: node.data.label,
        decision,
        timestamp: new Date().toISOString(),
      });

      currentNodeId = getNextNode(
        workflow.edges,
        node.id,
        decision
      );

      count++;
    }

    if (count >= 50 && currentNodeId) {
      throw new Error("Workflow exceeded the 50-step execution limit.");
    }

    return {
      status: "completed",
      executionOrder,
      logs,
      finalNodeId: executionOrder[executionOrder.length - 1],
    };
  }
);
