// Offline Workflow Execution Engine for Branchwise

export function createWorkflowDemoPreset() {
  return {
    title: 'Sample Automation Workflow',
    nodes: [
      {
        id: 'wf_trigger',
        label: 'Webhook Trigger',
        shape: 'start',
        x: 80,
        y: 190,
        w: 165,
        h: 56,
        fill: 'rgba(82, 168, 122, 0.16)',
        stroke: '#52A87A',
        textColor: '',
        fontSize: 13,
        layerId: 'layer_default',
        locked: false,
        metadata: { wfType: 'trigger' },
      },
      {
        id: 'wf_transform',
        label: 'Enrich User Data',
        shape: 'service',
        x: 310,
        y: 184,
        w: 170,
        h: 68,
        fill: 'rgba(110, 138, 230, 0.16)',
        stroke: '#6E8AE6',
        textColor: '',
        fontSize: 13,
        layerId: 'layer_default',
        locked: false,
        metadata: { wfType: 'transform' },
      },
      {
        id: 'wf_if',
        label: 'Plan == Pro?',
        shape: 'diamond',
        x: 545,
        y: 172,
        w: 155,
        h: 92,
        fill: 'rgba(212, 155, 56, 0.18)',
        stroke: '#D49B38',
        textColor: '',
        fontSize: 13,
        layerId: 'layer_default',
        locked: false,
        metadata: { wfType: 'if', field: 'plan', equals: 'pro' },
      },
      {
        id: 'wf_pro_notify',
        label: 'Send Pro Welcome',
        shape: 'api',
        x: 775,
        y: 95,
        w: 175,
        h: 68,
        fill: 'rgba(167, 139, 250, 0.16)',
        stroke: '#A78BFA',
        textColor: '',
        fontSize: 13,
        layerId: 'layer_default',
        locked: false,
        metadata: { wfType: 'action' },
      },
      {
        id: 'wf_free_log',
        label: 'Store Free Signup',
        shape: 'database',
        x: 785,
        y: 260,
        w: 155,
        h: 90,
        fill: 'rgba(72, 178, 198, 0.16)',
        stroke: '#48B2C6',
        textColor: '',
        fontSize: 13,
        layerId: 'layer_default',
        locked: false,
        metadata: { wfType: 'store' },
      },
    ],
    edges: [
      { id: 'wfe_1', source: 'wf_trigger', target: 'wf_transform', label: 'JSON', routing: 'orthogonal', lineStyle: 'solid', arrowEnd: 'arrow', arrowStart: 'none', stroke: '#38BDF8', strokeWidth: 2, layerId: 'layer_default' },
      { id: 'wfe_2', source: 'wf_transform', target: 'wf_if', label: 'user', routing: 'orthogonal', lineStyle: 'solid', arrowEnd: 'arrow', arrowStart: 'none', stroke: '#A78BFA', strokeWidth: 2, layerId: 'layer_default' },
      { id: 'wfe_3', source: 'wf_if', target: 'wf_pro_notify', label: 'true', routing: 'orthogonal', lineStyle: 'solid', arrowEnd: 'arrow', arrowStart: 'none', stroke: '#34D399', strokeWidth: 2, layerId: 'layer_default' },
      { id: 'wfe_4', source: 'wf_if', target: 'wf_free_log', label: 'false', routing: 'orthogonal', lineStyle: 'dashed', arrowEnd: 'arrow', arrowStart: 'none', stroke: '#FB7185', strokeWidth: 2, layerId: 'layer_default' },
    ],
  };
}

function inferNodeRole(node) {
  const explicit = node?.metadata?.wfType;
  if (explicit) return explicit;
  if (node.shape === 'start') return 'trigger';
  if (node.shape === 'diamond' || node.shape === 'decision') return 'if';
  if (node.shape === 'database') return 'store';
  if (node.shape === 'api' || node.shape === 'queue') return 'action';
  return 'transform';
}

function runSingleNode(node, inputPayload) {
  const role = inferNodeRole(node);
  const data = { ...(inputPayload || {}) };

  if (role === 'trigger') {
    return {
      status: 'success',
      output: { ...data, triggeredAt: new Date().toISOString(), sourceNode: node.label },
    };
  }

  if (role === 'transform') {
    return {
      status: 'success',
      output: {
        ...data,
        enriched: true,
        slug: String(data.user || 'guest').toLowerCase().replace(/\s+/g, '-'),
        processedBy: node.label,
      },
    };
  }

  if (role === 'if') {
    const field = node?.metadata?.field || 'plan';
    const expected = node?.metadata?.equals ?? 'pro';
    const actual = data[field];
    const matched = String(actual ?? '').toLowerCase() === String(expected).toLowerCase();
    return {
      status: 'success',
      branch: matched ? 'true' : 'false',
      output: { ...data, condition: `${field} === ${expected}`, matched },
    };
  }

  if (role === 'store') {
    return {
      status: 'success',
      output: { ...data, persisted: true, table: 'signups', storedBy: node.label },
    };
  }

  return {
    status: 'success',
    output: { ...data, delivered: true, action: node.label },
  };
}

export async function executeOfflineWorkflow(nodes, edges, triggerPayload, onProgress) {
  if (!nodes.length) return [];

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const inDegree = new Map(nodes.map((n) => [n.id, 0]));
  const outEdges = new Map(nodes.map((n) => [n.id, []]));

  for (const e of edges) {
    if (nodeMap.has(e.source) && nodeMap.has(e.target)) {
      outEdges.get(e.source).push(e);
      inDegree.set(e.target, (inDegree.get(e.target) || 0) + 1);
    }
  }

  // Start from root nodes (in-degree 0) or first node
  const roots = nodes.filter((n) => (inDegree.get(n.id) || 0) === 0);
  const queue = (roots.length ? roots : [nodes[0]]).map((n) => ({
    nodeId: n.id,
    payload: triggerPayload,
  }));

  const visited = new Set();
  const logs = [];

  while (queue.length > 0) {
    const { nodeId, payload } = queue.shift();
    if (visited.has(nodeId)) continue;
    visited.add(nodeId);

    const node = nodeMap.get(nodeId);
    if (!node || node.shape === 'container') continue;

    onProgress?.({ activeNodeId: nodeId, logs: [...logs] });
    await new Promise((r) => setTimeout(r, 320));

    const res = runSingleNode(node, payload);
    const entry = {
      nodeId,
      label: node.label,
      role: inferNodeRole(node),
      status: res.status,
      branch: res.branch || null,
      input: payload,
      output: res.output,
    };
    logs.push(entry);
    onProgress?.({ activeNodeId: nodeId, logs: [...logs] });

    const nextEdges = outEdges.get(nodeId) || [];
    for (const ed of nextEdges) {
      if (res.branch) {
        const edgeLbl = String(ed.label || '').trim().toLowerCase();
        const isTrueEdge = edgeLbl === 'true' || edgeLbl === 'yes' || edgeLbl === '1';
        const isFalseEdge = edgeLbl === 'false' || edgeLbl === 'no' || edgeLbl === '0';
        if (res.branch === 'true' && isFalseEdge) continue;
        if (res.branch === 'false' && isTrueEdge) continue;
      }
      queue.push({ nodeId: ed.target, payload: res.output });
    }
  }

  onProgress?.({ activeNodeId: null, logs: [...logs] });
  return logs;
}

export function parseN8nWorkflowJson(rawText) {
  const parsed = JSON.parse(rawText);
  if (!parsed || !Array.isArray(parsed.nodes)) {
    throw new Error('Invalid n8n workflow JSON: expected a "nodes" array.');
  }

  const nameToId = new Map();
  const nodes = parsed.nodes.map((n, idx) => {
    const id = `n8n_${idx + 1}`;
    nameToId.set(n.name || id, id);
    const typeLower = String(n.type || '').toLowerCase();
    const shape = typeLower.includes('trigger') || typeLower.includes('webhook')
      ? 'start'
      : typeLower.includes('if') || typeLower.includes('switch')
      ? 'diamond'
      : typeLower.includes('postgres') || typeLower.includes('mongo') || typeLower.includes('redis')
      ? 'database'
      : 'service';
    const pos = Array.isArray(n.position) ? n.position : [100 + idx * 220, 180];
    return {
      id,
      label: String(n.name || `Node ${idx + 1}`),
      shape,
      x: Number(pos[0]) || 100 + idx * 220,
      y: Number(pos[1]) || 180,
      w: shape === 'diamond' ? 155 : 170,
      h: shape === 'diamond' ? 92 : 68,
      fill: '',
      stroke: '',
      textColor: '',
      fontSize: 13,
      layerId: 'layer_default',
      locked: false,
      metadata: { n8nType: n.type || '' },
    };
  });

  const edges = [];
  const conns = parsed.connections || {};
  Object.entries(conns).forEach(([srcName, outputs]) => {
    const srcId = nameToId.get(srcName);
    if (!srcId || !outputs?.main) return;
    outputs.main.forEach((branchList, branchIdx) => {
      if (!Array.isArray(branchList)) return;
      branchList.forEach((conn) => {
        const tgtId = nameToId.get(conn?.node);
        if (!tgtId) return;
        edges.push({
          id: `n8n_e_${edges.length + 1}`,
          source: srcId,
          target: tgtId,
          label: outputs.main.length > 1 ? (branchIdx === 0 ? 'true' : 'false') : '',
          routing: 'orthogonal',
          lineStyle: 'solid',
          arrowEnd: 'arrow',
          arrowStart: 'none',
          stroke: '',
          strokeWidth: 2,
          layerId: 'layer_default',
        });
      });
    });
  });

  return { title: parsed.name || 'Imported n8n Workflow', nodes, edges };
}
