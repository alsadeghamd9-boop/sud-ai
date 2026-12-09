import React, { useCallback, useState } from 'react';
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
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Plus, Save, Sparkles } from 'lucide-react';
import type { WorkflowItem } from '../types';

const KIND_VARS: Record<string, { border: string; bg: string }> = {
  trigger: { border: '#111318', bg: 'var(--pastel-menta-soft)' },
  dossier: { border: '#3b82f6', bg: 'var(--pastel-azul-soft)' },
  agent: { border: '#8b5cf6', bg: 'var(--pastel-lilas-soft)' },
  pack: { border: '#f97316', bg: 'var(--pastel-coral-soft)' },
  meeting: { border: '#10b981', bg: 'var(--pastel-menta-soft)' },
  followup: { border: '#eab308', bg: 'var(--pastel-sol-soft)' },
};

function styleNode(n: Node): Node {
  const kind = String((n.data as any)?.kind || 'agent');
  const st = KIND_VARS[kind] || KIND_VARS.agent;
  return {
    ...n,
    style: {
      background: st.bg,
      color: 'var(--tinta-1)',
      border: `1.5px solid ${st.border}`,
      borderRadius: 18,
      padding: '13px 16px',
      fontSize: 13.5,
      fontWeight: 700,
      width: 236,
      boxShadow: 'var(--sombra-card)',
      fontFamily: 'var(--fonte-texto)',
    },
  };
}

export function WorkflowCanvas({
  workflow,
  theme,
  onSave,
}: {
  workflow: WorkflowItem;
  theme: 'light' | 'dark';
  onSave: (nodes: Node[], edges: Edge[]) => Promise<void>;
}) {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(
    (workflow.nodes || []).map((n: Node) => styleNode(n))
  );
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(workflow.edges || []);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge({ ...params, animated: true }, eds)),
    [setEdges]
  );

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;

  const addNode = (kind: string, label: string) => {
    const id = 'n_' + Math.random().toString(36).slice(2, 7);
    const newNode = styleNode({
      id,
      type: 'default',
      position: { x: 260 + Math.round(Math.random() * 220), y: 90 + Math.round(Math.random() * 200) },
      data: { label, kind, config: 'حدّد هنا تعليمات هذه الكتلة.' },
    });
    setNodes((nds) => [...nds, newNode]);
    setSelectedNodeId(id);
  };

  const updateSelected = (patch: Record<string, string>) => {
    if (!selectedNodeId) return;
    setNodes((nds) =>
      nds.map((n) => (n.id === selectedNodeId ? styleNode({ ...n, data: { ...n.data, ...patch } }) : n))
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(nodes, edges);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`fluxo-wrap ${selectedNode ? 'com-editor' : ''}`}>
      <div style={{ position: 'relative', height: '100%' }}>
        <div className="fluxo-barra">
          <button className="btn" type="button" onClick={() => addNode('agent', 'وكيل ذكاء اصطناعي جديد')}>
            <Plus size={15} /> وكيل الذكاء الاصطناعي
          </button>
          <button className="btn" type="button" onClick={() => addNode('pack', 'استعلام المجال')}>
            <Sparkles size={15} /> قدرة خارقة
          </button>
          <button className="btn" type="button" onClick={() => addNode('meeting', 'جدولة Meet')}>
            <Plus size={15} /> Meet
          </button>
          <button className="btn" type="button" onClick={() => addNode('followup', 'متابعة')}>
            <Plus size={15} /> متابعة
          </button>
          <button className="btn btn-acao" type="button" disabled={saving} onClick={handleSave}>
            <Save size={15} /> {saving ? 'Salvando...' : 'Salvar fluxograma'}
          </button>
        </div>

        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={(_e, node) => setSelectedNodeId(node.id)}
          onPaneClick={() => setSelectedNodeId(null)}
          fitView
          colorMode={theme}
        >
          <Background gap={24} color="var(--linha-forte)" />
          <Controls />
          <MiniMap nodeStrokeColor="var(--linha-forte)" nodeColor="var(--superficie)" />
        </ReactFlow>
      </div>

      {selectedNode && (
        <aside className="ficha-coluna">
          <div className="folha-titulo">
            <span>الكتلة المحددة</span>
            <button className="btn btn-quieto" type="button" onClick={() => setSelectedNodeId(null)}>
              إغلاق
            </button>
          </div>
          <div>
            <label className="rotulo">عنوان الكتلة</label>
            <input
              className="input"
              value={String((selectedNode.data as any)?.label || '')}
              onChange={(e) => updateSelected({ label: e.target.value })}
            />
          </div>
          <div>
            <label className="rotulo">الدور في سير العمل</label>
            <select
              className="select"
              value={String((selectedNode.data as any)?.kind || 'agent')}
              onChange={(e) => updateSelected({ kind: e.target.value })}
            >
              <option value="trigger">مُشغّل WhatsApp</option>
              <option value="dossier">دراسة / ملف</option>
              <option value="agent">وكيل الذكاء الاصطناعي</option>
              <option value="pack">قدرة المجال</option>
              <option value="meeting">مواعيد Google Meet</option>
              <option value="followup">متابعة / تسويق</option>
            </select>
          </div>
          <div>
            <label className="rotulo">التعليمات</label>
            <textarea
              className="textarea"
              value={String((selectedNode.data as any)?.config || '')}
              onChange={(e) => updateSelected({ config: e.target.value })}
            />
          </div>
          <button
            className="btn btn-perigo"
            type="button"
            onClick={() => {
              setNodes((nds) => nds.filter((n) => n.id !== selectedNodeId));
              setEdges((eds) => eds.filter((e) => e.source !== selectedNodeId && e.target !== selectedNodeId));
              setSelectedNodeId(null);
            }}
          >
            إزالة الكتلة
          </button>
        </aside>
      )}
    </div>
  );
}
