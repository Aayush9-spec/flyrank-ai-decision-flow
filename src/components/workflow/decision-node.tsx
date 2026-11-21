"use client";

import { memo } from "react";
import {
  Handle,
  Position,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import type { DecisionNodeData } from "@/lib/workflow/types";

type DecisionFlowNode = Node<DecisionNodeData, "decision">;

function DecisionNode({ data, selected }: NodeProps<DecisionFlowNode>) {
  return (
    <div
      className={`w-[250px] overflow-visible rounded-xl border bg-white shadow-sm transition-all ${
        selected
          ? "border-violet-500 ring-4 ring-violet-100"
          : "border-slate-200"
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        id="input"
        className="!h-3 !w-3 !border-2 !border-white !bg-slate-400"
      />

      <div className="flex items-center justify-between rounded-t-xl border-b border-slate-100 bg-slate-50 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-100 text-sm text-violet-700">
            AI
          </span>
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            Decision node
          </span>
        </div>
        <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700">
          YES / NO
        </span>
      </div>

      <div className="px-3 py-3">
        <h3 className="truncate text-sm font-semibold text-slate-900">
          {data.label}
        </h3>
        <p className="mt-1.5 line-clamp-2 min-h-9 text-xs leading-5 text-slate-500">
          {data.prompt || "Add a decision prompt..."}
        </p>
      </div>

      <div className="relative flex justify-between border-t border-slate-100 px-5 py-2.5">
        <div className="relative">
          <Handle
            type="source"
            position={Position.Bottom}
            id="YES"
            className="!left-1/2 !h-3 !w-3 !-translate-x-1/2 !border-2 !border-white !bg-emerald-500"
          />
          <span className="text-[11px] font-semibold text-emerald-600">
            YES
          </span>
        </div>

        <div className="relative">
          <Handle
            type="source"
            position={Position.Bottom}
            id="NO"
            className="!left-1/2 !h-3 !w-3 !-translate-x-1/2 !border-2 !border-white !bg-rose-500"
          />
          <span className="text-[11px] font-semibold text-rose-600">
            NO
          </span>
        </div>
      </div>
    </div>
  );
}

export default memo(DecisionNode);
