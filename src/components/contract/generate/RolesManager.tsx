'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Users, Shield, UserPlus, Info } from 'lucide-react';
import styles from './RolesManager.module.css';

interface Role {
    id: string;
    name: string;
    description: string;
    enabled: boolean;
    address?: string;
    isCustom?: boolean;
}

export default function RolesManager() {
    const [roles, setRoles] = useState<Role[]>([
        { id: 'owner', name: 'Owner', description: 'Full administrative access', enabled: true, address: '0x123...abc' },
        { id: 'pauser', name: 'Pauser', description: 'Can pause token transfers', enabled: false },
        { id: 'minter', name: 'Minter', description: 'Can mint new tokens', enabled: true },
        { id: 'upgrader', name: 'Upgrader', description: 'Can upgrade contract logic', enabled: false },
    ]);

    const toggleRole = (id: string) => {
        setRoles(roles.map(r => r.id === id ? { ...r, enabled: !r.enabled } : r));
    };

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
                <span>Roles are secured by OpenZeppelin AccessControl</span>
            </div>
        </div>
    );
}
