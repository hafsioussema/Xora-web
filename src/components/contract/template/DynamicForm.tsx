'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { TemplateParameter } from '@/lib/api/templates';
import { AlertCircle, Check } from 'lucide-react';
import styles from './DynamicForm.module.css';

interface Props {
  parameters: TemplateParameter[];
  onSubmit: (values: Record<string, any>) => void;
  isLoading?: boolean;
  foundParameters?: string[];
}

function initializeValues(parameters: TemplateParameter[]): Record<string, any> {
  const initial: Record<string, any> = {};
  parameters.forEach((param) => {
    if (param.defaultValue !== undefined) {
      initial[param.key] = param.defaultValue;
    } else if (param.type === 'boolean') {
      initial[param.key] = false;
    } else if (param.type === 'number') {
      initial[param.key] = param.min !== undefined ? param.min : 0;
    } else {
      initial[param.key] = '';
    }
  });
  return initial;
}

export default function DynamicForm({
  parameters,
  onSubmit,
  isLoading = false,
  foundParameters = [],
}: Props) {
  const [values, setValues] = useState<Record<string, any>>(() => initializeValues(parameters));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  // Update values when parameters change
  useEffect(() => {
    setValues(initializeValues(parameters));
  }, [parameters]);

  const handleChange = (key: string, value: any) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    // Clear error when user starts typing
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const handleBlur = (key: string) => {
    setTouched((prev) => ({ ...prev, [key]: true }));
    validateField(key);
  };

  const validateField = (key: string): boolean => {
    const param = parameters.find((p) => p.key === key);
    if (!param) return true;

    const value = values[key];

    // Required validation
    if (param.required && !value) {
      setErrors((prev) => ({
        ...prev,
        [key]: `${param.label} is required`,
      }));
      return false;
    }

    // Pattern validation
    if (param.pattern && value) {
      const regex = new RegExp(param.pattern);
      if (!regex.test(value)) {
        setErrors((prev) => ({
          ...prev,
          [key]: `${param.label} format is invalid`,
        }));
        return false;
      }
    }

    // Number validation
    if (param.type === 'number' && value) {
      const num = Number(value);
      if (isNaN(num)) {
        setErrors((prev) => ({
          ...prev,
          [key]: `${param.label} must be a number`,
        }));
        return false;
      }
      if (param.min !== undefined && num < param.min) {
        setErrors((prev) => ({
          ...prev,
          [key]: `${param.label} must be at least ${param.min}`,
        }));
        return false;
      }
      if (param.max !== undefined && num > param.max) {
        setErrors((prev) => ({
          ...prev,
          [key]: `${param.label} must be at most ${param.max}`,
        }));
        return false;
      }
    }

    setErrors((prev) => ({ ...prev, [key]: '' }));
    return true;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Validate all fields
    let isValid = true;
    parameters.forEach((param) => {
      if (!validateField(param.key)) {
        isValid = false;
      }
      setTouched((prev) => ({ ...prev, [param.key]: true }));
    });

    if (isValid) {
      onSubmit(values);
    }
  };

  const isAutoDetected = (key: string) => foundParameters.includes(key);

  return (
    <motion.form
      className={styles.form}
      onSubmit={handleSubmit}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      <div className={styles.fieldsContainer}>
        {parameters.map((param) => (
          <motion.div
            key={param.key}
            className={`${styles.fieldGroup} ${errors[param.key] ? styles.hasError : ''}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className={styles.fieldHeader}>
              <label className={styles.label}>
                {param.label}
                {param.required && <span className={styles.required}>*</span>}
                {isAutoDetected(param.key) && (
                  <span className={styles.autoDetected} title="Auto-detected from analysis">
                    <Check size={14} />
                  </span>
                )}
              </label>
              <p className={styles.description}>{param.description}</p>
            </div>

            {param.type === 'string' && (
              <input
                type="text"
                className={styles.input}
                placeholder={param.defaultValue || `Enter ${param.label.toLowerCase()}`}
                value={values[param.key] || ''}
                onChange={(e) => handleChange(param.key, e.target.value)}
                onBlur={() => handleBlur(param.key)}
                disabled={isLoading}
              />
            )}

            {param.type === 'number' && (
              <input
                type="number"
                className={styles.input}
                placeholder={`Enter ${param.label.toLowerCase()}`}
                value={values[param.key] ?? ''}
                onChange={(e) => handleChange(param.key, e.target.value ? Number(e.target.value) : '')}
                onBlur={() => handleBlur(param.key)}
                min={param.min}
                max={param.max}
                disabled={isLoading}
              />
            )}

            {param.type === 'boolean' && (
              <div className={styles.toggleGroup}>
                <label className={styles.toggleLabel}>
                  <input
                    type="checkbox"
                    className={styles.checkbox}
                    checked={values[param.key] || false}
                    onChange={(e) => handleChange(param.key, e.target.checked)}
                    disabled={isLoading}
                  />
                  <span className={styles.toggleText}>
                    {values[param.key] ? 'Enabled' : 'Disabled'}
                  </span>
                </label>
              </div>
            )}

            {param.type === 'enum' && param.enum && (
              <select
                className={styles.select}
                value={values[param.key] || ''}
                onChange={(e) => handleChange(param.key, e.target.value)}
                onBlur={() => handleBlur(param.key)}
                disabled={isLoading}
              >
                <option value="">Select {param.label}...</option>
                {param.enum.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            )}

            {errors[param.key] && touched[param.key] && (
              <div className={styles.error}>
                <AlertCircle size={14} />
                {errors[param.key]}
              </div>
            )}
          </motion.div>
        ))}
      </div>

      <button
        type="submit"
        className={styles.submitBtn}
        disabled={isLoading}
      >
        {isLoading ? (
          <>
            <div className={styles.spinner} />
            Generating...
          </>
        ) : (
          'Generate Contract'
        )}
      </button>
    </motion.form>
  );
}
