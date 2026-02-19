'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Users, Shield, UserPlus, Info } from 'lucide-react';
import styles from './RolesManager.module.css';
import { CodeGenerationResponse } from '@/lib/api/integration';

interface Role {
    id: string;
    name: string;
    description: string;
    enabled: boolean;
    address?: string;
    isCustom?: boolean;
}

interface Props {
    codeGeneration?: CodeGenerationResponse | null;
}

export default function RolesManager({ codeGeneration }: Props) {
    const [roles, setRoles] = useState<Role[]>([]);

    useEffect(() => {
        if (!codeGeneration?.codeGeneration?.blueprint) return;

        const { inheritance, functions } = codeGeneration.codeGeneration.blueprint;
        const newRoles: Role[] = [];

        // Detect Owner
        if (inheritance.includes('Ownable')) {
            newRoles.push({ id: 'owner', name: 'Owner', description: 'Full administrative access', enabled: true, address: '0x(You)' });
        }

        // Detect specific roles
        // We can check if typical role constants exist in state variables or valid functions
        // For simplicity, let's assume we parse simple roles if inheritance includes AccessControl
        if (inheritance.includes('AccessControl')) {
            // Check for Minter
            if (JSON.stringify(functions).toLowerCase().includes('mint')) {
                newRoles.push({ id: 'minter', name: 'Minter_Role', description: 'Can mint new tokens', enabled: true });
            }
            if (JSON.stringify(functions).toLowerCase().includes('pause')) {
                newRoles.push({ id: 'pauser', name: 'Pauser_Role', description: 'Can pause transfers', enabled: false });
            }
        }

        setRoles(newRoles);

    }, [codeGeneration]);

    const toggleRole = (id: string) => {
        setRoles(roles.map(r => r.id === id ? { ...r, enabled: !r.enabled } : r));
    };

    if (roles.length === 0) return null;

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <Users size={14} className={styles.headerIcon} />
                <span>Roles & Access Control</span>
            </div>

            <div className={styles.rolesList}>
                {roles.map((role) => (
                    <motion.div
                        key={role.id}
                        className={`${styles.roleCard} ${role.enabled ? styles.active : ''}`}
                        layout
                    >
                        <div className={styles.roleHeader}>
                            <div className={styles.roleTitle}>
                                <Shield size={12} className={styles.roleIcon} />
                                <span className={styles.roleName}>{role.name}</span>
                            </div>
                            <label className={styles.switch}>
                                <input
                                    type="checkbox"
                                    checked={role.enabled}
                                    onChange={() => toggleRole(role.id)}
                                />
                                <span className={styles.slider}></span>
                            </label>
                        </div>

                        <p className={styles.roleDesc}>{role.description}</p>

                        {role.enabled && (
                            <motion.div
                                className={styles.addressInputWrapper}
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                            >
                                <div className={styles.inputGroup}>
                                    <UserPlus size={12} />
                                    <input
                                        type="text"
                                        placeholder="0x..."
                                        defaultValue={role.address}
                                        className={styles.addressInput}
                                    />
                                </div>
                            </motion.div>
                        )}
                    </motion.div>
                ))}
            </div>

            <div className={styles.infoBox}>
                <Info size={12} />
                <span>Roles detected from contract standards</span>
            </div>
        </div>
    );
}
