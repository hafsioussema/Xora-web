'use client';

import React, { useMemo, useEffect } from 'react';
import {
    ReactFlow,
    Controls,
    Background,
    useNodesState,
    useEdgesState,
    Node,
    Edge,
    useReactFlow,
    ReactFlowProvider,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import N8nNode from './N8nNode';
import { toast } from 'sonner';
import { Download, Copy, Maximize2, Minimize2 } from 'lucide-react';

const nodeTypes = {
    n8n: N8nNode,
};

interface WorkflowPreviewProps {
    workflowJson: any;
}

function WorkflowFlow({ workflowJson }: WorkflowPreviewProps) {
    const [isFullscreen, setIsFullscreen] = React.useState(false);
    const { fitView } = useReactFlow();

    // Parse n8n JSON into React Flow nodes and edges
    const { initialNodes, initialEdges } = useMemo(() => {
        if (!workflowJson || !workflowJson.nodes) {
            return { initialNodes: [], initialEdges: [] };
        }

        const nodes: Node[] = workflowJson.nodes.map((n: any) => ({
            id: n.name,
            position: { x: n.position[0], y: n.position[1] },
            data: {
                label: n.name,
                n8nType: n.type,
                webhook: n.webhookId ? true : false
            },
            type: 'n8n',
        }));

        const edges: Edge[] = [];
        if (workflowJson.connections) {
            Object.keys(workflowJson.connections).forEach((sourceNodeName) => {
                const sourceConnections = workflowJson.connections[sourceNodeName];
                if (!sourceConnections || typeof sourceConnections !== 'object') return;

                Object.keys(sourceConnections).forEach((outputType) => {
                    const connections = sourceConnections[outputType];
                    if (!Array.isArray(connections)) return;

                    connections.forEach((conn: any, index: number) => {
                        let destinations: any[];
                        if (typeof conn === 'string') {
                            // AI shorthand format: main: ["NodeName"]
                            destinations = [{ node: conn, type: 'main', index: 0 }];
                        } else if (Array.isArray(conn)) {
                            // Standard n8n format: main: [[{node, type, index}]]
                            destinations = conn;
                        } else if (conn && typeof conn === 'object') {
                            // Flat object format: main: [{node, type, index}]
                            destinations = [conn];
                        } else {
                            return;
                        }

                        destinations.forEach((destination: any) => {
                            if (!destination || !destination.node) return;
                            edges.push({
                                id: `${sourceNodeName}-${destination.node}-${index}`,
                                source: sourceNodeName,
                                target: destination.node,
                                animated: true,
                                style: { stroke: '#b1b1b7', strokeWidth: 2 },
                                type: 'smoothstep',
                            });
                        });
                    });
                });
            });
        }

        return { initialNodes: nodes, initialEdges: edges };
    }, [workflowJson]);

    const [nodes, , onNodesChange] = useNodesState(initialNodes);
    const [edges, , onEdgesChange] = useEdgesState(initialEdges);

    const handleCopy = () => {
        navigator.clipboard.writeText(JSON.stringify(workflowJson, null, 2));
        toast.success('Workflow JSON copied to clipboard');
    };

    const handleDownload = () => {
        const blob = new Blob([JSON.stringify(workflowJson, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `workflow-${workflowJson.name || 'export'}.json`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success('Download started');
    };

    const toggleFullscreen = () => {
        setIsFullscreen(!isFullscreen);
    };

    // Auto-zoom on fullscreen change
    useEffect(() => {
        // Short delay to allow the container to resize before fitting view
        const timer = setTimeout(() => {
            fitView({ padding: 0.3, duration: 600 });
        }, 100);
        return () => clearTimeout(timer);
    }, [isFullscreen, fitView]);

    // Close on escape
    useEffect(() => {
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setIsFullscreen(false);
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, []);

    const containerStyle: React.CSSProperties = isFullscreen ? {
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 9999,
        background: '#0B0E14',
    } : {
        height: 500,
        width: '100%',
        border: '1px solid rgba(255, 255, 255, 0.05)',
        borderRadius: '12px',
        overflow: 'hidden',
        position: 'relative',
        background: '#0B0E14',
    };

    return (
        <div style={containerStyle}>
            {/* Toolbar */}
            <div style={{
                position: 'absolute',
                top: '16px',
                right: '16px',
                zIndex: 10,
                display: 'flex',
                gap: '8px'
            }}>
                <button
                    onClick={handleCopy}
                    style={{
                        background: 'rgba(255, 255, 255, 0.05)', color: '#fff', border: '1px solid rgba(255, 255, 255, 0.1)',
                        borderRadius: '8px', padding: '8px', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        transition: 'all 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)'}
                    title="Copy JSON"
                >
                    <Copy size={16} />
                </button>
                <button
                    onClick={handleDownload}
                    style={{
                        background: 'rgba(255, 255, 255, 0.05)', color: '#fff', border: '1px solid rgba(255, 255, 255, 0.1)',
                        borderRadius: '8px', padding: '8px', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        transition: 'all 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)'}
                    title="Download JSON"
                >
                    <Download size={16} />
                </button>
                <button
                    onClick={toggleFullscreen}
                    style={{
                        background: 'linear-gradient(90deg, #22d3ee 0%, #0ea5e9 100%)',
                        color: '#fff', border: 'none',
                        borderRadius: '8px', padding: '8px', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        boxShadow: '0 4px 12px rgba(14, 165, 233, 0.3)',
                        transition: 'all 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
                    onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                    title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
                >
                    {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                </button>
            </div>

            <ReactFlow
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                fitView
                colorMode="dark"
                minZoom={0.1}
                maxZoom={4}
            >
                <Background color="#1f2937" gap={20} size={1} />
                <Controls
                    showInteractive={false}
                    showFitView={false}
                    style={{ display: 'flex', flexDirection: 'row', bottom: 20, left: 20 }}
                />
            </ReactFlow>
        </div>
    );
}

export default function WorkflowPreview(props: WorkflowPreviewProps) {
    return (
        <ReactFlowProvider>
            <WorkflowFlow {...props} />
        </ReactFlowProvider>
    );
}
