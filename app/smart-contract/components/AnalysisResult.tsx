import React from 'react';
import { motion } from 'framer-motion';
import { CheckCircle, AlertTriangle, Box, Layers, Zap } from 'lucide-react';

interface AnalysisData {
    detectedType: string;
    confidenceScore: number;
    summary: string;
    features: string[];
    parameters: Record<string, any>;
    risks: string[];
}

interface AnalysisResultProps {
    data: AnalysisData | null;
}

export default function AnalysisResult({ data }: AnalysisResultProps) {
    if (!data) return null;

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-4xl mx-auto mt-8 grid grid-cols-1 md:grid-cols-2 gap-6"
        >
            {/* Intent Summary Card */}
            <div className="bg-black/40 backdrop-blur-md rounded-xl p-6 border border-white/10">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-xl font-semibold text-white flex items-center gap-2">
                        <Box className="text-violet-400" />
                        Detected Intent
                    </h3>
                    <div className={`
            px-3 py-1 rounded-full text-xs font-bold border
            ${data.confidenceScore > 80
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                            : 'bg-amber-500/10 border-amber-500/30 text-amber-400'}
          `}>
                        {data.confidenceScore}% Confidence
                    </div>
                </div>
                <div className="space-y-4">
                    <div>
                        <span className="text-xs uppercase text-white/40 tracking-wider">Type</span>
                        <p className="text-2xl font-bold text-white mt-1">{data.detectedType}</p>
                    </div>
                    <div>
                        <span className="text-xs uppercase text-white/40 tracking-wider">Summary</span>
                        <p className="text-sm text-white/70 mt-1 leading-relaxed">{data.summary}</p>
                    </div>
                </div>
            </div>

            {/* Features & Risks Column */}
            <div className="space-y-6">
                {/* Features */}
                <div className="bg-black/40 backdrop-blur-md rounded-xl p-6 border border-white/10">
                    <h3 className="text-sm font-semibold text-white/90 flex items-center gap-2 mb-3">
                        <Zap size={16} className="text-yellow-400" />
                        Detected Features
                    </h3>
                    <div className="flex flex-wrap gap-2">
                        {data.features.map((feat, idx) => (
                            <span key={idx} className="bg-white/5 border border-white/10 px-3 py-1 rounded-lg text-xs text-white/80">
                                {feat}
                            </span>
                        ))}
                    </div>
                </div>

                {/* Risks */}
                {data.risks.length > 0 && (
                    <div className="bg-red-500/5 backdrop-blur-md rounded-xl p-6 border border-red-500/20">
                        <h3 className="text-sm font-semibold text-red-400 flex items-center gap-2 mb-3">
                            <AlertTriangle size={16} />
                            Potential Risks
                        </h3>
                        <ul className="space-y-2">
                            {data.risks.map((risk, idx) => (
                                <li key={idx} className="text-xs text-red-300/80 flex items-start gap-2">
                                    <span className="mt-1 w-1 h-1 bg-red-400 rounded-full" />
                                    {risk}
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>

            {/* Parameters Tables */}
            <div className="md:col-span-2 bg-black/40 backdrop-blur-md rounded-xl p-6 border border-white/10">
                <h3 className="text-sm font-semibold text-white/90 flex items-center gap-2 mb-4">
                    <Layers size={16} className="text-blue-400" />
                    Extracted Parameters
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {Object.entries(data.parameters).map(([key, value]) => (
                        <div key={key} className="bg-white/5 rounded-lg p-3 border border-white/5">
                            <span className="text-xs text-white/40 uppercase">{key}</span>
                            <p className="text-sm font-mono text-white/90 mt-1 truncate" title={String(value)}>
                                {String(value)}
                            </p>
                        </div>
                    ))}
                </div>
            </div>
        </motion.div>
    );
}
