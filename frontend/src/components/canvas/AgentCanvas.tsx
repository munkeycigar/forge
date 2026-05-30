"use client";

import { Box, Chip, Stack, Typography } from "@mui/material";
import { useMemo } from "react";
import { Background, Controls, MiniMap, ReactFlow, type Edge, type Node } from "@xyflow/react";
import type { Agent } from "@/lib/api/types";

const fallbackNodeStyle = {
  background: "#ffffff",
  border: "1px solid #c7d2fe",
  borderRadius: 6,
  boxShadow: "0 1px 2px rgba(15, 23, 42, 0.08)",
  color: "#111827",
  fontSize: 13,
  fontWeight: 700,
  padding: 12,
  width: 190
};

interface AgentCanvasProps {
  agent: Agent | null;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string | null) => void;
}

export default function AgentCanvas({ agent, selectedNodeId, onSelectNode }: AgentCanvasProps) {
  const fallbackGraph = useMemo(() => buildFallbackGraph(agent), [agent]);
  const canvas = agent?.canvas ?? { nodes: [], edges: [] };
  const savedNodes = (canvas.nodes ?? []) as Node[];
  const savedEdges = (canvas.edges ?? []) as Edge[];
  const baseNodes = savedNodes.length ? savedNodes : fallbackGraph.nodes;
  const baseEdges = savedNodes.length ? savedEdges : fallbackGraph.edges;

  const nodes = useMemo(
    () =>
      baseNodes.map((node) => ({
        ...node,
        selected: node.id === selectedNodeId
      })),
    [baseNodes, selectedNodeId]
  );

  return (
    <Box
      component="section"
      aria-label="Agent canvas"
      sx={{
        bgcolor: "#f9fafb",
        display: "grid",
        gridTemplateRows: "48px minmax(0, 1fr)",
        minHeight: { xs: 520, lg: 0 },
        minWidth: 0,
        overflow: "hidden"
      }}
    >
      <Stack
        direction="row"
        spacing={1}
        sx={{
          alignItems: "center",
          borderBottom: "1px solid #dbe3ef",
          minHeight: 48,
          px: 2
        }}
      >
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography component="h2" variant="h2" noWrap>
            {agent?.name ?? "Agent canvas"}
          </Typography>
        </Box>
        <Chip label={`${nodes.length} nodes`} size="small" variant="outlined" />
      </Stack>

      <Box sx={{ minHeight: 0, minWidth: 0 }}>
        <ReactFlow
          edges={baseEdges}
          fitView
          fitViewOptions={{ padding: 0.22 }}
          nodes={nodes}
          onNodeClick={(_, node) => onSelectNode(node.id)}
          onPaneClick={() => onSelectNode(null)}
          proOptions={{ hideAttribution: true }}
        >
          <Background color="#cbd5e1" gap={18} />
          <MiniMap pannable zoomable nodeColor="#2563eb" nodeStrokeWidth={3} />
          <Controls position="bottom-left" />
        </ReactFlow>
      </Box>
    </Box>
  );
}

function buildFallbackGraph(agent: Agent | null): { nodes: Node[]; edges: Edge[] } {
  if (!agent) {
    return {
      nodes: [
        {
          id: "empty-agent",
          position: { x: 120, y: 120 },
          data: { label: "No agent selected" },
          style: fallbackNodeStyle
        }
      ],
      edges: []
    };
  }

  const pinLabel = agent.pins.length === 1 ? "1 pinned resource" : `${agent.pins.length} pinned resources`;

  return {
    nodes: [
      {
        id: "agent-root",
        position: { x: 260, y: 80 },
        data: { label: agent.name },
        style: fallbackNodeStyle
      },
      {
        id: "agent-role",
        position: { x: 80, y: 230 },
        data: { label: "Role" },
        style: fallbackNodeStyle
      },
      {
        id: "agent-instructions",
        position: { x: 260, y: 310 },
        data: { label: "Instructions" },
        style: fallbackNodeStyle
      },
      {
        id: "agent-pins",
        position: { x: 480, y: 230 },
        data: { label: pinLabel },
        style: fallbackNodeStyle
      }
    ],
    edges: [
      { id: "agent-root-role", source: "agent-root", target: "agent-role", animated: true },
      { id: "agent-root-instructions", source: "agent-root", target: "agent-instructions" },
      { id: "agent-root-pins", source: "agent-root", target: "agent-pins" }
    ]
  };
}
