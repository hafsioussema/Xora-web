import React from 'react';
import { ModelProvider } from './context/ModelProvider';

/**
 * Shared layout for all /teachable/* routes.
 * 
 * The ModelProvider lives here so that MobileNet and TF.js
 * are initialised exactly once and stay alive when the user
 * navigates between Builder ↔ Marketplace ↔ My Models.
 */
export default function TeachableLayout({ children }: { children: React.ReactNode }) {
    return (
        <ModelProvider>
            {children}
        </ModelProvider>
    );
}
