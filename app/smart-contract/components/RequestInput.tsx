import React, { useState } from 'react';
import { Send, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';

interface RequestInputProps {
    onAnalyze: (prompt: string) => Promise<void>;
    isLoading: boolean;
}

export default function RequestInput({ onAnalyze, isLoading }: RequestInputProps) {
    const [prompt, setPrompt] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (prompt.trim() && !isLoading) {
            onAnalyze(prompt);
        }
    };

    return (
        <div className="w-full max-w-4xl mx-auto">
            <form onSubmit={handleSubmit} className="relative group">
                <div className="absolute -inset-0.5 bg-gradient-to-r from-violet-600 to-indigo-600 rounded-2xl opacity-20 group-hover:opacity-40 transition-opacity blur" />
                <div className="relative bg-black/40 backdrop-blur-xl rounded-2xl p-4 border border-white/10 shadow-2xl">
                    <textarea
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        placeholder="Describe your smart contract... (e.g., 'Create a voting token for my DAO')"
                        className="w-full bg-transparent text-lg text-white placeholder-white/30 resize-none focus:outline-none min-h-[120px]"
                        disabled={isLoading}
                    />
                    <div className="flex justify-between items-center mt-4 border-t border-white/5 pt-3">
                        <span className="text-xs text-white/40 font-mono">AI Model: GPT-4o</span>
                        <button
                            type="submit"
                            disabled={!prompt.trim() || isLoading}
                            className={`
                flex items-center gap-2 px-6 py-2 rounded-xl font-medium transition-all
                ${prompt.trim() && !isLoading
                                    ? 'bg-violet-600 hover:bg-violet-500 text-white shadow-lg shadow-violet-500/25'
                                    : 'bg-white/5 text-white/30 cursor-not-allowed'}
              `}
                        >
                            {isLoading ? (
                                <>
                                    <Loader2 size={18} className="animate-spin" />
                                    Analyzing...
                                </>
                            ) : (
                                <>
                                    <Send size={18} />
                                    Analyze Request
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
}
