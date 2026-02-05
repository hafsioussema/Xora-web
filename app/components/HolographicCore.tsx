'use client';

import React from 'react';

const HolographicCore = () => {
    return (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0 overflow-hidden">
            {/* Container to position it slightly offset if needed */}
            <div className="relative w-[500px] h-[500px] opacity-40 transform scale-75 md:scale-100">

                {/* Outer Glow */}
                <div className="absolute inset-0 rounded-full bg-indigo-600/20 blur-3xl animate-pulse"></div>

                {/* Ring 1 - Large Slow */}
                <div
                    className="absolute top-[10%] left-[10%] w-[80%] h-[80%] border-2 border-indigo-500/30 rounded-full"
                    style={{ animation: 'spin-slow 20s linear infinite' }}
                ></div>

                {/* Ring 2 - Medium Reverse */}
                <div
                    className="absolute top-[20%] left-[20%] w-[60%] h-[60%] border-2 border-purple-500/50 rounded-full"
                    style={{ animation: 'spin-reverse 15s linear infinite' }}
                ></div>

                {/* Ring 3 - Small Fast */}
                <div
                    className="absolute top-[30%] left-[30%] w-[40%] h-[40%] border border-white/40 rounded-full"
                    style={{ animation: 'spin-slow 8s linear infinite' }}
                ></div>

                {/* Core Tesseract-ish Cube (Simulated with CSS) */}
                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-20 h-20 border border-indigo-400 rotate-45 animate-pulse">
                    <div className="absolute inset-2 border border-purple-400 rotate-45"></div>
                </div>

            </div>

            <style jsx>{`
        @keyframes spin-slow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes spin-reverse {
          from { transform: rotate(360deg); }
          to { transform: rotate(0deg); }
        }
      `}</style>
        </div>
    );
};

export default HolographicCore;
