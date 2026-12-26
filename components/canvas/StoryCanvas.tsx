'use client';

import { useCallback, useEffect } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  useNodesState,
  useEdgesState,
  Handle,
  Position,
  type Node,
  type Edge,
  type Connection,
  type NodeProps,
  type OnNodeDrag,
} from '@xyflow/react';
import { supabase, StoryNode, NodeChoice } from '@/lib/supabase';

type EditorialNodeData = {
  storyNode: StoryNode;
  selectedId: string | null;
};

function EditorialNode({ data }: NodeProps) {
  const { storyNode, selectedId } = data as EditorialNodeData;
  const isSelected = selectedId === storyNode.id;

  return (
    <div
      className={`w-56 bg-white rounded-md border transition-colors p-3.5 text-left ${
        isSelected
          ? 'border-[#8C3B2B] ring-1 ring-[#8C3B2B]'
          : 'border-[#E5E2DC] hover:border-[#1C1917]'
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!w-2.5 !h-2.5 !bg-[#1C1917] !border-2 !border-[#FAF9F6]"
      />

      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="text-[10px] font-mono uppercase tracking-wider text-[#78716C]">
          {storyNode.mood}
        </span>
        {storyNode.is_start && (
          <span className="text-[10px] font-mono px-1.5 py-0.5 bg-[#8C3B2B]/10 text-[#8C3B2B] rounded">
            Mulai
          </span>
        )}
      </div>

      <div className="font-serif text-base font-medium text-[#1C1917] truncate">
        {storyNode.title}
      </div>
      <p className="text-xs text-[#57534E] truncate mt-0.5">{storyNode.content}</p>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-2.5 !h-2.5 !bg-[#8C3B2B] !border-2 !border-[#FAF9F6]"
      />
    </div>
  );
}

const nodeTypes = {
  editorial: EditorialNode,
};

type Props = {
  storyId: string;
  storyNodes: StoryNode[];
  choices: NodeChoice[];
  selectedNodeId: string | null;
  onSelectNode: (node: StoryNode) => void;
  onRefresh: () => void;
};

export default function StoryCanvas({
  storyId,
  storyNodes,
  choices,
  selectedNodeId,
  onSelectNode,
  onRefresh,
}: Props) {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  useEffect(() => {
    const mappedNodes: Node[] = storyNodes.map((sn) => ({
      id: sn.id,
      type: 'editorial',
      position: { x: sn.pos_x, y: sn.pos_y },
      data: { storyNode: sn, selectedId: selectedNodeId },
    }));

    const mappedEdges: Edge[] = choices.map((ch) => ({
      id: ch.id,
      source: ch.source_node_id,
      target: ch.target_node_id,
      label: ch.label,
      style: { stroke: '#78716C', strokeWidth: 1.5 },
      labelStyle: { fill: '#1C1917', fontSize: 11, fontFamily: 'var(--font-sans)' },
      labelBgStyle: { fill: '#FAF9F6', fillOpacity: 0.9 },
    }));

    setNodes(mappedNodes);
    setEdges(mappedEdges);
  }, [storyNodes, choices, selectedNodeId, setNodes, setEdges]);

  const handleNodeDragStop: OnNodeDrag = useCallback(async (_, node) => {
    await supabase
      .from('story_nodes')
      .update({ pos_x: node.position.x, pos_y: node.position.y })
      .eq('id', node.id);
  }, []);

  const handleConnect = useCallback(
    async (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      if (connection.source === connection.target) return;

      await supabase.from('node_choices').insert({
        story_id: storyId,
        source_node_id: connection.source,
        target_node_id: connection.target,
        label: 'Lanjutkan',
        conditions: [],
        effects: [],
      });

      onRefresh();
    },
    [storyId, onRefresh]
  );

  return (
    <div className="flex-1 h-full bg-[#F5F3EE]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDragStop={handleNodeDragStop}
        onConnect={handleConnect}
        onNodeClick={(_, node) => {
          const found = storyNodes.find((n) => n.id === node.id);
          if (found) onSelectNode(found);
        }}
        fitView
      >
        <Background color="#DCD8CF" gap={20} size={1} />
        <Controls className="!bg-white !border-[#E5E2DC] !shadow-none" />
      </ReactFlow>
    </div>
  );
}