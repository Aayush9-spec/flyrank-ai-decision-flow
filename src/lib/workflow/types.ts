export type Decision = "YES" | "NO";

export interface DecisionNodeData extends Record<string, unknown> {
  label: string;
  prompt: string;
}

export interface WorkflowNode {
  id: string;
  type: "decision";
  position: {
    x: number;
    y: number;
  };
  data: DecisionNodeData;
}

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle: Decision;
  label?: string;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

export interface ExecutionLog {
  nodeId: string;
  nodeLabel: string;
  decision: Decision;
  timestamp: string;
}

export interface WorkflowExecutionResult {
  status: "completed" | "failed";
  executionOrder: string[];
  logs: ExecutionLog[];
  finalNodeId?: string;
  error?: string;
}
