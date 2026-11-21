import type {
  DecisionNodeData,
  WorkflowDefinition,
  WorkflowEdge,
  WorkflowNode,
} from "./types";

export function validateWorkflow(
  workflow: WorkflowDefinition
): string[] {
  const errors: string[] = [];
  const nodeIds = new Set(workflow.nodes.map((node) => node.id));

  if (workflow.nodes.length === 0) {
    errors.push("Add at least one decision node.");
    return errors;
  }

  if (nodeIds.size !== workflow.nodes.length) {
    errors.push("Node IDs must be unique.");
  }

  for (const node of workflow.nodes) {
    if (!node.data.label.trim()) {
      errors.push(`Node ${node.id} needs a label.`);
    }

    if (!node.data.prompt.trim()) {
      errors.push(`Node "${node.data.label}" needs a prompt.`);
    }
  }

  for (const edge of workflow.edges) {
    if (!nodeIds.has(edge.source)) {
      errors.push(`Connection ${edge.id} has an unknown source.`);
    }

    if (!nodeIds.has(edge.target)) {
      errors.push(`Connection ${edge.id} has an unknown target.`);
    }

    if (edge.sourceHandle !== "YES" && edge.sourceHandle !== "NO") {
      errors.push(`Connection ${edge.id} must use a YES or NO branch.`);
    }
  }

  const branches = new Set<string>();

  for (const edge of workflow.edges) {
    const key = `${edge.source}:${edge.sourceHandle}`;

    if (branches.has(key)) {
      errors.push(
        `Node ${edge.source} has more than one ${edge.sourceHandle} connection.`
      );
    }

    branches.add(key);
  }

  const adjacency = new Map<string, string[]>();

  for (const node of workflow.nodes) {
    adjacency.set(node.id, []);
  }

  for (const edge of workflow.edges) {
    if (nodeIds.has(edge.source) && nodeIds.has(edge.target)) {
      adjacency.get(edge.source)?.push(edge.target);
    }
  }

  const visiting = new Set<string>();
  const visited = new Set<string>();

  function hasCycle(nodeId: string): boolean {
    if (visiting.has(nodeId)) return true;
    if (visited.has(nodeId)) return false;

    visiting.add(nodeId);

    for (const target of adjacency.get(nodeId) ?? []) {
      if (hasCycle(target)) return true;
    }

    visiting.delete(nodeId);
    visited.add(nodeId);
    return false;
  }

  for (const node of workflow.nodes) {
    if (hasCycle(node.id)) {
      errors.push("Workflow contains a cycle. Remove circular connections.");
      break;
    }
  }

  return [...new Set(errors)];
}

export function getNextNode(
  edges: WorkflowEdge[],
  currentNodeId: string,
  decision: "YES" | "NO"
): string | null {
  const edge = edges.find(
    (item) =>
      item.source === currentNodeId &&
      item.sourceHandle === decision
  );

  return edge?.target ?? null;
}

export function getNode(
  nodes: WorkflowNode[],
  nodeId: string
): WorkflowNode | undefined {
  return nodes.find((node) => node.id === nodeId);
}

export const DEFAULT_NODE_DATA: DecisionNodeData = {
  label: "New Decision",
  prompt: "Evaluate the input and decide whether it meets this condition.",
};
