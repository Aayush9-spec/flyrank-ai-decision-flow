"use client";

import { useCallback, useRef, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  type Connection,
  type Edge,
  type Node,
} from "@xyflow/react";
import {
  Plus,
  Play,
  Save,
  Download,
  Upload,
  Trash2,
  Workflow,
  Sparkles,
  GitBranch,
  CircleHelp,
} from "lucide-react";
import { nodeTypes } from "./node-types";
import type {
  DecisionNodeData,
  WorkflowDefinition,
  ExecutionLog,
} from "@/lib/workflow/types";

const initialNodes: Node<DecisionNodeData>[] = [
  {
    id: "decision-1",
    type: "decision",
    position: { x: 300, y: 140 },
    data: {
      label: "Support Request?",
      prompt:
        "Determine whether the user's message is a customer support request. Answer YES if it asks for help with an existing product or service.",
    },
  },
];

const initialEdges: Edge[] = [];

export default function WorkflowEditor() {
  const [nodes, setNodes, onNodesChange] =
    useNodesState<Node<DecisionNodeData>>(initialNodes);
  const [edges, setEdges, onEdgesChange] =
    useEdgesState<Edge>(initialEdges);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    "decision-1"
  );
  const [workflowName, setWorkflowName] = useState("Untitled workflow");
  const [input, setInput] = useState(
    "I cannot log in to my account. Can you help?"
  );
  const [notice, setNotice] = useState("");
  const [running, setRunning] = useState(false);
  const [executionStatus, setExecutionStatus] = useState<
    "idle" | "queued" | "running" | "completed" | "failed"
  >("idle");
  const [executionOrder, setExecutionOrder] = useState<string[]>([]);
  const [executionLogs, setExecutionLogs] = useState<ExecutionLog[]>([]);
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetExecutionState = () => {
    setExecutionOrder([]);
    setExecutionLogs([]);
    setActiveNodeId(null);
    setExecutionStatus("idle");
  };

  const selectedNode = nodes.find((node) => node.id === selectedNodeId);

  const onConnect = useCallback(
    (connection: Connection) => {
      if (
        !connection.source ||
        !connection.target ||
        (connection.sourceHandle !== "YES" &&
          connection.sourceHandle !== "NO")
      ) {
        setNotice("Connect from a YES or NO output handle.");
        return;
      }

      const alreadyConnected = edges.some(
        (edge) =>
          edge.source === connection.source &&
          edge.sourceHandle === connection.sourceHandle
      );

      if (alreadyConnected) {
        setNotice(
          `The ${connection.sourceHandle} branch already has a connection.`
        );
        return;
      }

      resetExecutionState();
      setEdges((current) =>
        addEdge(
          {
            ...connection,
            id: `edge-${connection.source}-${connection.sourceHandle}-${connection.target}`,
            label: connection.sourceHandle,
            type: "smoothstep",
            animated: false,
            style: {
              stroke:
                connection.sourceHandle === "YES" ? "#10b981" : "#f43f5e",
              strokeWidth: 2,
            },
            labelStyle: {
              fill:
                connection.sourceHandle === "YES" ? "#059669" : "#e11d48",
              fontWeight: 700,
              fontSize: 11,
            },
            labelBgStyle: { fill: "#ffffff" },
          },
          current
        )
      );
      setNotice("");
    },
    [edges, setEdges]
  );

  const addNode = () => {
    const id = `decision-${Date.now()}`;
    const newNode: Node<DecisionNodeData> = {
      id,
      type: "decision",
      position: {
        x: 180 + Math.random() * 260,
        y: 120 + Math.random() * 240,
      },
      data: {
        label: `Decision ${nodes.length + 1}`,
        prompt: "Evaluate the input against this condition. Return YES or NO.",
      },
    };

    resetExecutionState();
    setNodes((current) => [...current, newNode]);
    setSelectedNodeId(id);
    setNotice("Decision node added.");
  };

  const updateSelectedNode = (
    field: keyof DecisionNodeData,
    value: string
  ) => {
    resetExecutionState();
    setNodes((current) =>
      current.map((node) =>
        node.id === selectedNodeId
          ? { ...node, data: { ...node.data, [field]: value } }
          : node
      )
    );
  };

  const deleteSelectedNode = () => {
    if (!selectedNodeId) return;

    setNodes((current) =>
      current.filter((node) => node.id !== selectedNodeId)
    );
    setEdges((current) =>
      current.filter(
        (edge) =>
          edge.source !== selectedNodeId &&
          edge.target !== selectedNodeId
      )
    );
    setSelectedNodeId(null);
    setNotice("Decision node deleted.");
  };

  const getWorkflow = (): WorkflowDefinition => ({
    id: "flyrank-workflow",
    name: workflowName,
    nodes: nodes.map((node) => ({
      id: node.id,
      type: "decision",
      position: node.position,
      data: node.data,
    })),
    edges: edges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      sourceHandle: edge.sourceHandle as "YES" | "NO",
      label: edge.label as string | undefined,
    })),
  });

  const saveWorkflow = () => {
    try {
      localStorage.setItem(
        "flyrank-decision-workflow",
        JSON.stringify(getWorkflow())
      );
      setNotice("Workflow saved in this browser.");
    } catch {
      setNotice("Could not save the workflow.");
    }
  };

  const loadWorkflow = () => {
    try {
      const raw = localStorage.getItem("flyrank-decision-workflow");
      if (!raw) {
        setNotice("No saved workflow was found.");
        return;
      }

      const workflow = JSON.parse(raw) as WorkflowDefinition;

      if (
        !workflow ||
        !Array.isArray(workflow.nodes) ||
        !Array.isArray(workflow.edges)
      ) {
        throw new Error("Invalid workflow file.");
      }

      resetExecutionState();
      setNodes(
        workflow.nodes.map((node) => ({
          ...node,
          type: "decision",
        }))
      );
      setEdges(
        workflow.edges.map((edge) => ({
          ...edge,
          type: "smoothstep",
          style: {
            stroke: edge.sourceHandle === "YES" ? "#10b981" : "#f43f5e",
            strokeWidth: 2,
          },
        }))
      );
      setWorkflowName(workflow.name || "Untitled workflow");
      setSelectedNodeId(null);
      setNotice("Saved workflow loaded.");
    } catch {
      setNotice("Saved workflow is invalid.");
    }
  };

  const exportWorkflow = () => {
    const blob = new Blob([JSON.stringify(getWorkflow(), null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "flyrank-workflow.json";
    link.click();
    URL.revokeObjectURL(url);
    setNotice("Workflow JSON exported.");
  };

  const importWorkflow = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const workflow = JSON.parse(
        await file.text()
      ) as WorkflowDefinition;

      if (
        !workflow ||
        !Array.isArray(workflow.nodes) ||
        !Array.isArray(workflow.edges) ||
        workflow.nodes.some(
          (node) =>
            typeof node.id !== "string" ||
            !node.data ||
            typeof node.data.label !== "string" ||
            typeof node.data.prompt !== "string"
        )
      ) {
        throw new Error("Invalid workflow structure.");
      }

      resetExecutionState();
      setNodes(
        workflow.nodes.map((node) => ({
          ...node,
          type: "decision",
        }))
      );
      setEdges(
        workflow.edges.map((edge) => ({
          ...edge,
          type: "smoothstep",
          style: {
            stroke: edge.sourceHandle === "YES" ? "#10b981" : "#f43f5e",
            strokeWidth: 2,
          },
        }))
      );
      setWorkflowName(workflow.name || "Imported workflow");
      setSelectedNodeId(null);
      setNotice("Workflow imported successfully.");
    } catch {
      setNotice("Import failed. Check the JSON workflow format.");
    } finally {
      event.target.value = "";
    }
  };

  const runWorkflow = async () => {
    if (!input.trim()) {
      setNotice("Enter sample input before running.");
      return;
    }

    setRunning(true);
    setExecutionStatus("queued");
    setExecutionOrder([]);
    setExecutionLogs([]);
    setActiveNodeId(null);
    setNotice("");

    try {
      const response = await fetch("/api/workflow/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workflow: getWorkflow(), input }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not start workflow.");
      }

      if (!result.eventId) {
        throw new Error("Execution event ID was not returned.");
      }

      setNotice("Workflow queued. Waiting for execution...");

      let finished = false;

      for (let attempt = 0; attempt < 120; attempt++) {
        const statusResponse = await fetch(
          `/api/workflow/status?eventId=${encodeURIComponent(result.eventId)}`,
          { cache: "no-store" }
        );

        const statusResult = await statusResponse.json();

        if (!statusResponse.ok) {
          throw new Error(
            statusResult.error || "Could not retrieve execution status."
          );
        }

        setExecutionOrder(statusResult.executionOrder || []);
        setExecutionLogs(statusResult.logs || []);
        setActiveNodeId(statusResult.activeNodeId || null);

        if (statusResult.status === "completed") {
          setExecutionStatus("completed");
          setActiveNodeId(null);
          setNotice("Workflow execution completed successfully.");
          finished = true;
          break;
        }

        if (statusResult.status === "failed") {
          throw new Error(statusResult.error || "Workflow execution failed.");
        }

        setExecutionStatus(
          statusResult.status === "running" ? "running" : "queued"
        );

        await new Promise((resolve) => setTimeout(resolve, 1000));
      }

      if (!finished) {
        throw new Error("Execution timed out after 120 seconds.");
      }
    } catch (error) {
      setExecutionStatus("failed");
      setActiveNodeId(null);
      setNotice(
        error instanceof Error ? error.message : "Execution failed."
      );
    } finally {
      setRunning(false);
    }
  };

  const displayNodes = nodes.map((node) => ({
    ...node,
    className:
      activeNodeId === node.id
        ? "ring-4 ring-violet-400 ring-offset-4"
        : executionOrder.includes(node.id)
          ? "ring-2 ring-emerald-300 ring-offset-2"
          : "",
  }));

  return (
    <main className="flex min-h-screen flex-col bg-slate-50">
      <header className="z-10 flex min-h-[68px] flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600 text-white shadow-sm">
            <Workflow size={19} />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-slate-900">
              FlyRank <span className="text-violet-600">Decision Flow</span>
            </h1>
            <p className="text-[11px] text-slate-500">
              Visual AI workflow builder
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            value={workflowName}
            onChange={(event) => setWorkflowName(event.target.value)}
            aria-label="Workflow name"
            className="w-36 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium outline-none focus:border-violet-400 sm:w-48"
          />
          <button
            onClick={saveWorkflow}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Save size={14} /> Save
          </button>
          <button
            onClick={loadWorkflow}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Load
          </button>
          <button
            onClick={exportWorkflow}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download size={14} /> Export
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Upload size={14} /> Import
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={importWorkflow}
          />
        </div>
      </header>

      <section className="flex flex-1 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3">
          <div>
            <h2 className="text-sm font-bold text-slate-800">
              Workflow canvas
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Connect YES and NO handles to build your decision tree.
            </p>
          </div>
          <button
            onClick={addNode}
            className="flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-violet-700"
          >
            <Plus size={15} /> Add decision node
          </button>
        </div>

        <div className="flex min-h-[540px] flex-1 flex-col lg:flex-row">
          <div className="relative min-h-[540px] flex-1 bg-[#f8fafc]">
            <ReactFlow
              nodes={displayNodes}
              edges={edges}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeClick={(_, node) => setSelectedNodeId(node.id)}
              onPaneClick={() => setSelectedNodeId(null)}
              fitView
              fitViewOptions={{ padding: 0.3 }}
              defaultEdgeOptions={{ type: "smoothstep" }}
              deleteKeyCode={["Backspace", "Delete"]}
              proOptions={{ hideAttribution: false }}
            >
              <Background color="#cbd5e1" gap={22} size={1} />
              <Controls position="bottom-left" />
              <MiniMap
                position="bottom-right"
                nodeColor="#a78bfa"
                maskColor="rgba(248,250,252,0.7)"
              />
            </ReactFlow>

            <div className="pointer-events-none absolute left-4 top-4 rounded-lg border border-slate-200 bg-white/90 px-3 py-2 text-[11px] text-slate-500 shadow-sm">
              <span className="mr-3 font-semibold text-emerald-600">
                ● YES
              </span>
              <span className="font-semibold text-rose-600">● NO</span>
              <span className="ml-3">Drag to connect</span>
            </div>
          </div>

          <aside className="w-full shrink-0 border-t border-slate-200 bg-white lg:w-[330px] lg:border-l lg:border-t-0">
            <div className="border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-2">
                <GitBranch size={16} className="text-violet-600" />
                <h3 className="text-sm font-bold text-slate-800">
                  Node settings
                </h3>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Select a decision node to configure its rule.
              </p>
            </div>

            {selectedNode ? (
              <div className="space-y-4 p-5">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Node name
                  </label>
                  <input
                    value={selectedNode.data.label}
                    onChange={(event) =>
                      updateSelectedNode("label", event.target.value)
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-violet-400"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    AI decision prompt
                  </label>
                  <textarea
                    rows={7}
                    value={selectedNode.data.prompt}
                    onChange={(event) =>
                      updateSelectedNode("prompt", event.target.value)
                    }
                    className="w-full resize-y rounded-lg border border-slate-200 px-3 py-3 text-xs leading-5 outline-none focus:border-violet-400"
                    placeholder="Describe the condition the AI should evaluate..."
                  />
                  <p className="mt-1.5 text-[11px] leading-4 text-slate-400">
                    The AI must return exactly YES or NO based on this rule.
                  </p>
                </div>

                <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                  <p className="mb-2 text-[11px] font-semibold text-slate-600">
                    Branch outputs
                  </p>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-emerald-600">
                      YES
                    </span>
                    <span className="text-slate-500">
                      {edges.some(
                        (edge) =>
                          edge.source === selectedNode.id &&
                          edge.sourceHandle === "YES"
                      )
                        ? "Connected"
                        : "Not connected"}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="font-semibold text-rose-600">NO</span>
                    <span className="text-slate-500">
                      {edges.some(
                        (edge) =>
                          edge.source === selectedNode.id &&
                          edge.sourceHandle === "NO"
                      )
                        ? "Connected"
                        : "Not connected"}
                    </span>
                  </div>
                </div>

                <button
                  onClick={deleteSelectedNode}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-rose-100 px-3 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 size={14} /> Delete node
                </button>
              </div>
            ) : (
              <div className="flex min-h-[220px] flex-col items-center justify-center px-8 text-center">
                <CircleHelp size={27} className="text-slate-300" />
                <p className="mt-3 text-sm font-semibold text-slate-700">
                  No node selected
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Select a node on the canvas to edit its name and AI prompt.
                </p>
              </div>
            )}

            <div className="border-t border-slate-100 p-5">
              <div className="mb-3 flex items-center gap-2">
                <Sparkles size={15} className="text-violet-600" />
                <h3 className="text-sm font-bold text-slate-800">
                  Test workflow
                </h3>
              </div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Sample input
              </label>
              <textarea
                rows={3}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                className="w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-xs leading-5 outline-none focus:border-violet-400"
                placeholder="Enter a message to evaluate..."
              />
              <button
                onClick={runWorkflow}
                disabled={running}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-3 text-xs font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Play size={14} />
                {running ? "Starting..." : "Run workflow"}
              </button>

              <div className="mt-3 flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Execution status</span>
                <span
                  className={`font-semibold ${
                    executionStatus === "failed"
                      ? "text-rose-600"
                      : executionStatus === "completed"
                        ? "text-emerald-600"
                        : executionStatus === "queued"
                          ? "text-amber-600"
                          : "text-slate-400"
                  }`}
                >
                  {executionStatus.toUpperCase()}
                </span>
              </div>
              {executionOrder.length > 0 && (
                <p className="mt-2 text-xs text-slate-500">
                  Visited: {executionOrder.join(" → ")}
                </p>
              )}

              {executionLogs.length > 0 && (
                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                  <h4 className="text-xs font-bold text-slate-700">
                    Decision logs
                  </h4>

                  {executionLogs.map((log, index) => (
                    <div
                      key={`${log.nodeId}-${index}`}
                      className="rounded-lg border border-slate-100 bg-slate-50 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700">
                          {index + 1}. {log.nodeLabel}
                        </span>
                        <span
                          className={`rounded-md px-2 py-1 text-[10px] font-bold ${
                            log.decision === "YES"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-rose-100 text-rose-700"
                          }`}
                        >
                          {log.decision}
                        </span>
                      </div>
                      <p className="mt-1 text-[10px] text-slate-400">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      </section>

      {notice && (
        <div
          role="status"
          className="border-t border-slate-200 bg-white px-5 py-3 text-xs text-slate-600"
        >
          {notice}
        </div>
      )}
    </main>
  );
}
