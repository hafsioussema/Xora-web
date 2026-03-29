import { LIMITS } from '../constants';

/**
 * Validation utilities
 */

/**
 * Validate class name
 */
export function validateClassName(name: string): { valid: boolean; error?: string } {
  if (!name || name.trim().length === 0) {
    return { valid: false, error: 'Class name is required' };
  }
  
  if (name.length > LIMITS.maxClassNameLength) {
    return { valid: false, error: `Class name too long (max ${LIMITS.maxClassNameLength} chars)` };
  }
  
  return { valid: true };
}

/**
 * Validate project name
 */
export function validateProjectName(name: string): { valid: boolean; error?: string } {
  if (!name || name.trim().length === 0) {
    return { valid: false, error: 'Project name is required' };
  }
  
  if (name.length > LIMITS.maxProjectNameLength) {
    return { valid: false, error: `Project name too long (max ${LIMITS.maxProjectNameLength} chars)` };
  }
  
  return { valid: true };
}

/**
 * Validate number of classes
 */
export function validateClassCount(count: number): { valid: boolean; error?: string } {
  if (count < LIMITS.minClasses) {
    return { valid: false, error: `At least ${LIMITS.minClasses} class required` };
  }
  
  if (count > LIMITS.maxClasses) {
    return { valid: false, error: `Maximum ${LIMITS.maxClasses} classes allowed` };
  }
  
  return { valid: true };
}

/**
 * Validate sample count for training
 */
export function validateTrainingSamples(
  classes: Array<{ count: number }>
): { valid: boolean; error?: string } {
  const classesWithSamples = classes.filter(c => c.count > 0);
  
  if (classesWithSamples.length < 2) {
    return { valid: false, error: 'Need samples in at least 2 classes for training' };
  }
  
  return { valid: true };
}

/**
 * Validate API key format
 */
export function validateApiKey(apiKey: string): boolean {
  return apiKey.startsWith('tm_') && apiKey.length === 51;
}

/**
 * Validate image file
 */
export function validateImageFile(file: File): { valid: boolean; error?: string } {
  if (!file.type.startsWith('image/')) {
    return { valid: false, error: 'File must be an image' };
  }
  
  if (file.size > 10 * 1024 * 1024) {
    return { valid: false, error: 'Image too large (max 10MB)' };
  }
  
  return { valid: true };
}
