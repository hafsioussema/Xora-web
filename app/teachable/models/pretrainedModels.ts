/**
 * Pre-trained Model Zoo for Xora Teachable AI
 * Provides base models for common classification tasks
 */

import * as tf from '@tensorflow/tfjs';

export interface PretrainedModel {
  id: string;
  name: string;
  description: string;
  modality: 'image' | 'audio' | 'pose';
  category: string;
  classes: string[];
  modelUrl?: string;
  thumbnail: string;
}

// ═══════════════════════════════════════════════════════════════════════════
// Image Models
// ═══════════════════════════════════════════════════════════════════════════

export const imageModels: PretrainedModel[] = [
  {
    id: 'gesture-basic',
    name: 'Hand Gestures',
    description: 'Basic hand gestures: 👍 Thumbs Up, 👎 Thumbs Down, ✋ Open Palm, ✊ Fist, 👌 OK',
    modality: 'image',
    category: 'gestures',
    classes: ['Thumbs Up', 'Thumbs Down', 'Open Palm', 'Fist', 'OK Sign'],
    thumbnail: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect fill="%238b5cf6" width="100" height="100" rx="12"/><text x="50" y="55" font-size="40" text-anchor="middle">👋</text></svg>',
  },
  {
    id: 'emotion-faces',
    name: 'Facial Emotions',
    description: 'Basic emotions: 😊 Happy, 😢 Sad, 😠 Angry, 😮 Surprised, 😐 Neutral',
    modality: 'image',
    category: 'faces',
    classes: ['Happy', 'Sad', 'Angry', 'Surprised', 'Neutral'],
    thumbnail: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect fill="%23f59e0b" width="100" height="100" rx="12"/><text x="50" y="55" font-size="40" text-anchor="middle">😊</text></svg>',
  },
  {
    id: 'object-common',
    name: 'Common Objects',
    description: 'Everyday objects: 📱 Phone, ⌚ Watch, 🖊️ Pen, 🥤 Cup, 📖 Book',
    modality: 'image',
    category: 'objects',
    classes: ['Phone', 'Watch', 'Pen', 'Cup', 'Book'],
    thumbnail: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect fill="%233b82f6" width="100" height="100" rx="12"/><text x="50" y="55" font-size="40" text-anchor="middle">📦</text></svg>',
  },
  {
    id: 'pet-classifier',
    name: 'Pet Classifier',
    description: 'Identify pets: 🐕 Dog, 🐈 Cat, 🐦 Bird, 🐰 Rabbit, 🐹 Hamster',
    modality: 'image',
    category: 'animals',
    classes: ['Dog', 'Cat', 'Bird', 'Rabbit', 'Hamster'],
    thumbnail: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect fill="%23ec4899" width="100" height="100" rx="12"/><text x="50" y="55" font-size="40" text-anchor="middle">🐕</text></svg>',
  },
  {
    id: 'traffic-signs',
    name: 'Traffic Signs',
    description: 'Basic traffic signs: 🛑 Stop, ⚠️ Warning, → Arrow, 🚫 No Entry',
    modality: 'image',
    category: 'objects',
    classes: ['Stop', 'Warning', 'Arrow', 'No Entry'],
    thumbnail: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect fill="%23ef4444" width="100" height="100" rx="12"/><text x="50" y="55" font-size="40" text-anchor="middle">🛑</text></svg>',
  },
  {
    id: 'fruit-recognizer',
    name: 'Fruit Recognizer',
    description: 'Common fruits: 🍎 Apple, 🍌 Banana, 🍊 Orange, 🍇 Grapes, 🍓 Strawberry',
    modality: 'image',
    category: 'objects',
    classes: ['Apple', 'Banana', 'Orange', 'Grapes', 'Strawberry'],
    thumbnail: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect fill="%2322c55e" width="100" height="100" rx="12"/><text x="50" y="55" font-size="40" text-anchor="middle">🍎</text></svg>',
  },
];

// ═══════════════════════════════════════════════════════════════════════════
// Audio Models
// ═══════════════════════════════════════════════════════════════════════════

export const audioModels: PretrainedModel[] = [
  {
    id: 'speech-commands',
    name: 'Speech Commands',
    description: 'Basic voice commands: "Yes", "No", "Start", "Stop", "Go", "Back"',
    modality: 'audio',
    category: 'speech',
    classes: ['Yes', 'No', 'Start', 'Stop', 'Go', 'Back'],
    thumbnail: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect fill="%23a855f7" width="100" height="100" rx="12"/><text x="50" y="55" font-size="40" text-anchor="middle">🗣️</text></svg>',
  },
  {
    id: 'music-genres',
    name: 'Music Genres',
    description: 'Classify music: 🎸 Rock, 🎹 Classical, 🎤 Pop, 🎺 Jazz, 🎧 Electronic',
    modality: 'audio',
    category: 'music',
    classes: ['Rock', 'Classical', 'Pop', 'Jazz', 'Electronic'],
    thumbnail: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect fill="%2300f0ff" width="100" height="100" rx="12"/><text x="50" y="55" font-size="40" text-anchor="middle">🎵</text></svg>',
  },
  {
    id: 'sound-events',
    name: 'Sound Events',
    description: 'Environmental sounds: 🔔 Bell, 🚪 Knock, 👏 Clap, 💥 Bang, 🌊 Water',
    modality: 'audio',
    category: 'nature',
    classes: ['Bell', 'Knock', 'Clap', 'Bang', 'Water'],
    thumbnail: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect fill="%2314b8a6" width="100" height="100" rx="12"/><text x="50" y="55" font-size="40" text-anchor="middle">🔔</text></svg>',
  },
];

// ═══════════════════════════════════════════════════════════════════════════
// Pose Models
// ═══════════════════════════════════════════════════════════════════════════

export const poseModels: PretrainedModel[] = [
  {
    id: 'yoga-poses',
    name: 'Yoga Poses',
    description: 'Basic yoga poses: 🧘 Mountain, 🙏 Tree, 🐕 Downward Dog, 🦅 Warrior, 🧘‍♂️ Lotus',
    modality: 'pose',
    category: 'fitness',
    classes: ['Mountain', 'Tree', 'Downward Dog', 'Warrior', 'Lotus'],
    thumbnail: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect fill="%23f97316" width="100" height="100" rx="12"/><text x="50" y="55" font-size="40" text-anchor="middle">🧘</text></svg>',
  },
  {
    id: 'exercise-moves',
    name: 'Exercise Moves',
    description: 'Fitness exercises: 🏃 Running, 🚶 Walking, 🏋️ Squat, 🏋️‍♀️ Jump, 🧍 Standing',
    modality: 'pose',
    category: 'fitness',
    classes: ['Running', 'Walking', 'Squat', 'Jump', 'Standing'],
    thumbnail: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect fill="%23e11d48" width="100" height="100" rx="12"/><text x="50" y="55" font-size="40" text-anchor="middle">💪</text></svg>',
  },
  {
    id: 'dance-styles',
    name: 'Dance Styles',
    description: 'Dance poses: 💃 Salsa, 🕺 Hip Hop, 🩰 Ballet, 🕴️ Breakdance, 🎭 Contemporary',
    modality: 'pose',
    category: 'art',
    classes: ['Salsa', 'Hip Hop', 'Ballet', 'Breakdance', 'Contemporary'],
    thumbnail: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect fill="%23d946ef" width="100" height="100" rx="12"/><text x="50" y="55" font-size="40" text-anchor="middle">💃</text></svg>',
  },
];

// ═══════════════════════════════════════════════════════════════════════════
// Combined
// ═══════════════════════════════════════════════════════════════════════════

export const allPretrainedModels: PretrainedModel[] = [
  ...imageModels,
  ...audioModels,
  ...poseModels,
];

export function getModelsByModality(modality: 'image' | 'audio' | 'pose'): PretrainedModel[] {
  return allPretrainedModels.filter(m => m.modality === modality);
}

export function getModelsByCategory(category: string): PretrainedModel[] {
  return allPretrainedModels.filter(m => m.category === category);
}

export function getModelById(id: string): PretrainedModel | undefined {
  return allPretrainedModels.find(m => m.id === id);
}

/**
 * Load a pre-trained model as a starting point
 * Currently returns model metadata - actual weights would be loaded from CDN
 */
export async function loadPretrainedModel(
  modelId: string
): Promise<{
  model: PretrainedModel;
  baseWeights?: Float32Array;
  featureExtractor?: string;
}> {
  const model = getModelById(modelId);
  if (!model) {
    throw new Error(`Model ${modelId} not found`);
  }

  // In production, this would fetch actual pre-trained weights from a CDN
  // For now, we return the metadata to use as a template
  return {
    model,
    featureExtractor: model.modality === 'image' ? 'mobilenet' : 
                     model.modality === 'audio' ? 'audio-feature-extractor' : 
                     'pose-feature-extractor',
  };
}

/**
 * Initialize a project with pre-trained model classes
 */
export function initializeWithPretrainedModel(
  modelId: string
): {
  modality: 'image' | 'audio' | 'pose';
  classes: Array<{ id: string; name: string; count: 0; samples: []; features: [] }>;
  projectName: string;
} | null {
  const model = getModelById(modelId);
  if (!model) return null;

  return {
    modality: model.modality,
    classes: model.classes.map((name, index) => ({
      id: `class-${index}`,
      name,
      count: 0,
      samples: [],
      features: [],
    })),
    projectName: `${model.name} Classifier`,
  };
}

/**
 * Model categories for browsing
 */
export const modelCategories = [
  { id: 'gestures', label: 'Gestures', icon: '👋' },
  { id: 'faces', label: 'Faces', icon: '😊' },
  { id: 'objects', label: 'Objects', icon: '📦' },
  { id: 'animals', label: 'Animals', icon: '🐾' },
  { id: 'speech', label: 'Speech', icon: '🗣️' },
  { id: 'music', label: 'Music', icon: '🎵' },
  { id: 'nature', label: 'Nature', icon: '🌿' },
  { id: 'fitness', label: 'Fitness', icon: '💪' },
  { id: 'art', label: 'Art', icon: '🎨' },
] as const;
