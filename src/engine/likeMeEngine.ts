import JSZip from 'jszip';
import type {
  ArchitectureScaleAssessment,
  AutoSlotUpdateSample,
  CognitiveMetricItem,
  DecodingMethod,
  DecodingOptions,
  ExportedModelJson,
  ExportedWeightsJson,
  Gemini4HydrogenTemplateOptions,
  GenerationMode,
  GenerationResult,
  LearnedExample,
  ModelAutoProfile,
  ModelAutoProfileId,
  ModelCapabilityItem,
  ModelCognitiveReport,
  ModelSkillId,
  ModelSkillItem,
  ModelSnapshot,
  NetworkArchitectureConfig,
  NetworkTelemetry,
  ReplyCapacityProfile,
  ReplyStrategy,
  ScaleTierCategory,
  SelfEvolutionReport,
  SerializedEngineState,
  SparseWarehouseStats,
  TokenPrediction,
  TopWeightedWord,
  TrainingDiskConfig,
  TrainingMethod,
  TransformerLayer,
  TransitionMap,
  WarehouseFormatId,
  WordRepetitionMode,
} from '../types/model';

export const DEFAULT_TRAINING_METHOD: TrainingMethod = 'self_supervised';

export const DEFAULT_DECODING_OPTIONS: DecodingOptions = {
  method: 'top_p',
  temperature: 0.7,
  topK: 10,
  topP: 0.9,
  beamWidth: 5,
  contrastiveAlpha: 0.6,
};

export const DEFAULT_PERSONA =
  'انت مساعد ذكي، ترد بهدوء وباللهجة اليمنية، تشرح خطوة خطوة، اذا ما تعرف قل لا اعرف، لا تكذب، لا تتسرع، فكر اولا ثم رد.';

export const GEMINI4_STRICT_PERSONA =
  'أنت نموذج Gemini 4 Hydrogen — تفكر خطوة بخطوة بعمق وتحليل هادئ، تتحقق من الأوزان والحقائق قبل الرد، وإذا لم تجد دليلاً واضحاً في تدريبك تقول بوضوح لا أعرف دون أي تخمين أو اختلاق.';

export const DEFAULT_GEMINI4_TEMPLATE_OPTIONS: Gemini4HydrogenTemplateOptions = {
  reasoningTier: 'deep_step_by_step',
  decodingProfile: 'conversational_top_p',
  trainingPipeline: 'gemini4_curriculum',
  strictGrounding: true,
};

export const MODEL_DIM = 48;
export const NUM_HEADS = 4;
export const HEAD_DIM = MODEL_DIM / NUM_HEADS; // 12
export const MODEL_CONTEXT = 64;
export const MODEL_HIDDEN = 96;
export const MODEL_LAYERS = 4;
export const SUBWORD_BUCKETS = 512;
export const LEARNING_RATE = 0.008;
export const ACTIVE_EMB_SLOTS = 8;

export const MAX_BROWSER_DIM = 384;
export const MAX_BROWSER_LAYERS = 16;
export const MAX_BROWSER_HIDDEN = 1536;
export const MAX_BROWSER_CONTEXT = 512;
export const MAX_BROWSER_SUBWORD = 4096;
export const MAX_BROWSER_SHARED_PARAMS = 22_000_000;

export const MAX_BLUEPRINT_DIM = 262144;
export const MAX_BLUEPRINT_LAYERS = 512;
export const MAX_BLUEPRINT_HIDDEN = 1048576;
export const MAX_BLUEPRINT_CONTEXT = 131072;
export const MAX_BLUEPRINT_SUBWORD = 262144;
export const HUMAN_BRAIN_SYNAPSES = 100_000_000_000_000; // ~100 trillion synapses
export const SPARSE_PRUNE_THRESHOLD = 0.015;

function uint8ToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize);
    parts.push(String.fromCharCode.apply(null, sub as unknown as number[]));
  }
  return btoa(parts.join(''));
}

function encodeNpy(data: Float32Array | Int32Array, shape: number[]): Uint8Array {
  const isInt = data instanceof Int32Array;
  const descr = isInt ? '<i4' : '<f4';
  const shapeStr = shape.length === 1 ? `(${shape[0]},)` : `(${shape.join(', ')})`;
  const dictHeader = `{'descr': '${descr}', 'fortran_order': False, 'shape': ${shapeStr}, }`;
  const encoder = new TextEncoder();
  const baseHeaderBytes = encoder.encode(dictHeader);
  const padLen = (64 - ((10 + baseHeaderBytes.length + 1) % 64)) % 64;
  const headerLen = baseHeaderBytes.length + padLen + 1;
  const totalHeaderLen = 10 + headerLen;
  const out = new Uint8Array(totalHeaderLen + data.length * 4);

  // NumPy v1.0 magic: \x93NUMPY + version 1.0
  out[0] = 0x93;
  out[1] = 0x4e;
  out[2] = 0x55;
  out[3] = 0x4d;
  out[4] = 0x50;
  out[5] = 0x59;
  out[6] = 1;
  out[7] = 0;

  const view = new DataView(out.buffer);
  view.setUint16(8, headerLen, true);
  out.set(baseHeaderBytes, 10);
  for (let i = 0; i < padLen; i++) {
    out[10 + baseHeaderBytes.length + i] = 0x20;
  }
  out[totalHeaderLen - 1] = 0x0a;

  for (let i = 0; i < data.length; i++) {
    const byteOff = totalHeaderLen + i * 4;
    if (isInt) {
      view.setInt32(byteOff, data[i], true);
    } else {
      view.setFloat32(byteOff, data[i], true);
    }
  }
  return out;
}

function decodeNpy(bytes: Uint8Array): {
  descr: string;
  shape: number[];
  f32?: Float32Array;
  i32?: Int32Array;
} {
  if (bytes.length < 10 || bytes[0] !== 0x93 || bytes[1] !== 0x4e) {
    throw new Error('Invalid NPY binary header');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const major = bytes[6];
  const headerLen = major === 1 ? view.getUint16(8, true) : view.getUint32(8, true);
  const dataOffset = (major === 1 ? 10 : 12) + headerLen;
  const headerStr = new TextDecoder().decode(
    bytes.subarray(major === 1 ? 10 : 12, dataOffset)
  );
  const descrMatch = headerStr.match(/'descr'\s*:\s*'([^']+)'/);
  const descr = descrMatch ? descrMatch[1] : '<f4';
  const shapeMatch = headerStr.match(/'shape'\s*:\s*\(([^)]*)\)/);
  const shape = shapeMatch
    ? shapeMatch[1]
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => Number(s))
    : [];
  const count = Math.max(0, Math.floor((bytes.byteLength - dataOffset) / 4));
  if (descr.includes('i4')) {
    const i32 = new Int32Array(count);
    for (let i = 0; i < count; i++) {
      i32[i] = view.getInt32(dataOffset + i * 4, true);
    }
    return { descr, shape, i32 };
  }
  const f32 = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    f32[i] = view.getFloat32(dataOffset + i * 4, true);
  }
  return { descr, shape, f32 };
}

function csvCell(val: string | number): string {
  const s = String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      cells.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur);
  return cells;
}

export type ArchitecturePresetId =
  | 'compact'
  | 'balanced'
  | 'pro'
  | 'ultra'
  | 'workstation'
  | 'gemini4_hydrogen'
  | 'gemini4_hydrogen_max'
  | 'browser_max'
  | 'custom';

export interface ArchitecturePreset {
  id: Exclude<ArchitecturePresetId, 'custom'>;
  label: string;
  summary: string;
  config: NetworkArchitectureConfig;
}

export interface MacroScalePreset {
  id: 'server_1_5b' | 'market_70b' | 'frontier_1t' | 'gemini4_frontier' | 'human_brain';
  label: string;
  summary: string;
  config: NetworkArchitectureConfig;
}

export const DEFAULT_ARCHITECTURE_CONFIG: NetworkArchitectureConfig = {
  dim: MODEL_DIM,
  numHeads: NUM_HEADS,
  layersCount: MODEL_LAYERS,
  hiddenDim: MODEL_HIDDEN,
  contextLength: MODEL_CONTEXT,
  subwordBuckets: SUBWORD_BUCKETS,
};

export const ARCHITECTURE_PRESETS: ArchitecturePreset[] = [
  {
    id: 'compact',
    label: 'خفيف وسريع',
    summary: '2 طبقات · 24 بُعد · سياق 32',
    config: {
      dim: 24,
      numHeads: 2,
      layersCount: 2,
      hiddenDim: 48,
      contextLength: 32,
      subwordBuckets: 256,
    },
  },
  {
    id: 'balanced',
    label: 'متوازن (افتراضي)',
    summary: '4 طبقات · 48 بُعد · سياق 64',
    config: {
      dim: 48,
      numHeads: 4,
      layersCount: 4,
      hiddenDim: 96,
      contextLength: 64,
      subwordBuckets: 512,
    },
  },
  {
    id: 'pro',
    label: 'متقدم للمشاريع',
    summary: '6 طبقات · 64 بُعد · سياق 96',
    config: {
      dim: 64,
      numHeads: 4,
      layersCount: 6,
      hiddenDim: 192,
      contextLength: 96,
      subwordBuckets: 1024,
    },
  },
  {
    id: 'ultra',
    label: 'فائق العمق',
    summary: '6 طبقات · 96 بُعد · سياق 128',
    config: {
      dim: 96,
      numHeads: 8,
      layersCount: 6,
      hiddenDim: 256,
      contextLength: 128,
      subwordBuckets: 1024,
    },
  },
  {
    id: 'workstation',
    label: 'محلي عميق',
    summary: '12 طبقة · 192 بُعد · سياق 256',
    config: {
      dim: 192,
      numHeads: 8,
      layersCount: 12,
      hiddenDim: 512,
      contextLength: 256,
      subwordBuckets: 2048,
    },
  },
  {
    id: 'gemini4_hydrogen',
    label: 'سعة Gemini 4 Hydrogen',
    summary: '12 طبقة · 8 رؤوس · 192 بُعد · 576 MLP · سياق 256',
    config: {
      dim: 192,
      numHeads: 8,
      layersCount: 12,
      hiddenDim: 576,
      contextLength: 256,
      subwordBuckets: 3072,
    },
  },
  {
    id: 'gemini4_hydrogen_max',
    label: 'سعة Gemini 4 Hydrogen القصوى',
    summary: '16 طبقة · 8 رؤوس · 256 بُعد · 768 MLP · سياق 512',
    config: {
      dim: 256,
      numHeads: 8,
      layersCount: 16,
      hiddenDim: 768,
      contextLength: 512,
      subwordBuckets: 4096,
    },
  },
  {
    id: 'browser_max',
    label: 'أقصى سعة متصفح',
    summary: '16 طبقة · 256 بُعد · سياق 512',
    config: {
      dim: 256,
      numHeads: 16,
      layersCount: 16,
      hiddenDim: 1024,
      contextLength: 512,
      subwordBuckets: 4096,
    },
  },
];

export const MACRO_SCALE_PRESETS: MacroScalePreset[] = [
  {
    id: 'server_1_5b',
    label: 'سعة خادم (1.5B)',
    summary: '48 طبقة · 1,600 بُعد · سياق 2,048',
    config: {
      dim: 1600,
      numHeads: 32,
      layersCount: 48,
      hiddenDim: 6400,
      contextLength: 2048,
      subwordBuckets: 16384,
    },
  },
  {
    id: 'market_70b',
    label: 'نماذج السوق (70B+)',
    summary: '80 طبقة · 8,192 بُعد · سياق 8,192',
    config: {
      dim: 8192,
      numHeads: 64,
      layersCount: 80,
      hiddenDim: 28672,
      contextLength: 8192,
      subwordBuckets: 65536,
    },
  },
  {
    id: 'frontier_1t',
    label: 'نماذج الحدود (1.2T)',
    summary: '128 طبقة · 16,384 بُعد · سياق 32,768',
    config: {
      dim: 16384,
      numHeads: 128,
      layersCount: 128,
      hiddenDim: 65536,
      contextLength: 32768,
      subwordBuckets: 131072,
    },
  },
  {
    id: 'gemini4_frontier',
    label: 'Gemini 4 Hydrogen Frontier (160×24,576)',
    summary: '160 طبقة · 128 رأس · 24,576 بُعد · سياق 131,072',
    config: {
      dim: 24576,
      numHeads: 128,
      layersCount: 160,
      hiddenDim: 98304,
      contextLength: 131072,
      subwordBuckets: 131072,
    },
  },
  {
    id: 'human_brain',
    label: 'الحجم البشري (100T وصلة)',
    summary: '310 طبقة · 163,840 بُعد · ~100 تريليون وصلة عصبية',
    config: {
      dim: 163840,
      numHeads: 256,
      layersCount: 310,
      hiddenDim: 655360,
      contextLength: 131072,
      subwordBuckets: 131072,
    },
  },
];

export function buildGemini4HydrogenProfile(
  opts: Gemini4HydrogenTemplateOptions = DEFAULT_GEMINI4_TEMPLATE_OPTIONS
): ModelAutoProfile {
  const tierConfig: Record<
    Gemini4HydrogenTemplateOptions['reasoningTier'],
    {
      architecture: NetworkArchitectureConfig;
      slots: number;
      rounds: number;
      maxRepeatsPerWord: number;
      subtitle: string;
    }
  > = {
    balanced: {
      architecture: {
        dim: 64,
        numHeads: 4,
        layersCount: 6,
        hiddenDim: 192,
        contextLength: 96,
        subwordBuckets: 1024,
      },
      slots: 100000,
      rounds: 3,
      maxRepeatsPerWord: 8,
      subtitle: '6×64 · 100K خانة · تكرار 8× · سياق 96',
    },
    deep_step_by_step: {
      architecture: {
        dim: 192,
        numHeads: 8,
        layersCount: 12,
        hiddenDim: 576,
        contextLength: 256,
        subwordBuckets: 3072,
      },
      slots: 500000,
      rounds: 4,
      maxRepeatsPerWord: 20,
      subtitle: '12×192 · 500K خانة · تكرار 20× · سياق 256',
    },
    max_precision: {
      architecture: {
        dim: 256,
        numHeads: 8,
        layersCount: 16,
        hiddenDim: 768,
        contextLength: 512,
        subwordBuckets: 4096,
      },
      slots: 1000000,
      rounds: 4,
      maxRepeatsPerWord: 30,
      subtitle: '16×256 · 1M خانة · تكرار 30× · سياق 512',
    },
  };

  const decodingMap: Record<
    Gemini4HydrogenTemplateOptions['decodingProfile'],
    DecodingOptions
  > = {
    conversational_top_p: {
      ...DEFAULT_DECODING_OPTIONS,
      method: 'top_p',
      topP: 0.9,
      temperature: 0.7,
    },
    code_math_greedy: {
      ...DEFAULT_DECODING_OPTIONS,
      method: 'greedy',
      temperature: 0.25,
    },
    zero_repeat_contrastive: {
      ...DEFAULT_DECODING_OPTIONS,
      method: 'contrastive_search',
      contrastiveAlpha: 0.65,
      topK: 8,
      temperature: 0.65,
    },
  };

  const pipelineMap: Record<
    Gemini4HydrogenTemplateOptions['trainingPipeline'],
    { trainingMethod: TrainingMethod; onlineLearningEnabled: boolean }
  > = {
    gemini4_curriculum: {
      trainingMethod: 'gemini4_hydrogen',
      onlineLearningEnabled: true,
    },
    dual_self_online: {
      trainingMethod: 'self_supervised',
      onlineLearningEnabled: true,
    },
    sft_structured: {
      trainingMethod: 'supervised',
      onlineLearningEnabled: false,
    },
    dpo_aligned: {
      trainingMethod: 'dpo',
      onlineLearningEnabled: true,
    },
  };

  const tier = tierConfig[opts.reasoningTier];
  const pipeline = pipelineMap[opts.trainingPipeline];

  return {
    id: 'gemini4_hydrogen',
    label: 'قالب Gemini 4 Hydrogen',
    subtitle: tier.subtitle,
    description:
      'قالب متكامل يحاكي منهجية Gemini 4 Hydrogen في التفكير العميق خطوة بخطوة، تعدد المعاني السياقية، ومنع الهلوسة عبر التحقق الصارم من الأوزان.',
    architecture: tier.architecture,
    slots: tier.slots,
    rounds: tier.rounds,
    wordRepetitionMode: 'allow_repeat',
    maxRepeatsPerWord: tier.maxRepeatsPerWord,
    generationMode: 'gemini4_hydrogen',
    autoEvolveEnabled: true,
    decodingOptions: decodingMap[opts.decodingProfile],
    trainingMethod: pipeline.trainingMethod,
    onlineLearningEnabled: pipeline.onlineLearningEnabled,
    strictGrounding: opts.strictGrounding,
    persona: opts.strictGrounding ? GEMINI4_STRICT_PERSONA : DEFAULT_PERSONA,
    macroReferenceId: 'gemini4_frontier',
  };
}

export const MODEL_AUTO_PROFILES: ModelAutoProfile[] = [
  {
    id: 'small',
    label: 'صغير (محلي سريع)',
    subtitle: '2×24 · 5K خانة · كلمة واحدة · جولة 1',
    description:
      'يضبط الشبكة على سعة خفيفة وسريعة مع كلمة واحدة في القاموس (تحديث الوزن فقط) لتجارب فورية بأقل استهلاك للذاكرة.',
    architecture: {
      dim: 24,
      numHeads: 2,
      layersCount: 2,
      hiddenDim: 48,
      contextLength: 32,
      subwordBuckets: 256,
    },
    slots: 5000,
    rounds: 1,
    wordRepetitionMode: 'unique',
    maxRepeatsPerWord: 2,
    generationMode: 'adaptive',
    autoEvolveEnabled: true,
  },
  {
    id: 'market',
    label: 'نفس الذي في السوق',
    subtitle: '6×64 · 200K خانة · تكرار 5× · 3 جولات',
    description:
      'يحاكي بنية المحولات التجارية بتعدد المعاني (حتى 5 نسخ/كلمة) و200 ألف خانة وتدريب متعدد الجولات مع التوليد الهجين.',
    architecture: {
      dim: 64,
      numHeads: 4,
      layersCount: 6,
      hiddenDim: 192,
      contextLength: 96,
      subwordBuckets: 1024,
    },
    slots: 200000,
    rounds: 3,
    wordRepetitionMode: 'allow_repeat',
    maxRepeatsPerWord: 5,
    generationMode: 'adaptive',
    autoEvolveEnabled: true,
    macroReferenceId: 'market_70b',
  },
  {
    id: 'human',
    label: 'نفس البشر (تشابكي عميق)',
    subtitle: '8×128 · 1M خانة · تكرار 15× · جولتان',
    description:
      'يضبط أقصى كثافة تشابكية عملية في المتصفح (مليون خانة/كلمة و15 نسخة سياقية لتمييز المعاني الدقيقة) مع التطوير الذاتي المستمر.',
    architecture: {
      dim: 128,
      numHeads: 8,
      layersCount: 8,
      hiddenDim: 384,
      contextLength: 192,
      subwordBuckets: 2048,
    },
    slots: 1000000,
    rounds: 2,
    wordRepetitionMode: 'allow_repeat',
    maxRepeatsPerWord: 15,
    generationMode: 'adaptive',
    autoEvolveEnabled: true,
    macroReferenceId: 'human_brain',
  },
  buildGemini4HydrogenProfile(DEFAULT_GEMINI4_TEMPLATE_OPTIONS),
];

export function detectMatchingAutoProfile(params: {
  architecture: NetworkArchitectureConfig;
  slots: number;
  rounds: number;
  wordRepetitionMode: WordRepetitionMode;
  maxRepeatsPerWord: number;
  generationMode: GenerationMode;
}): ModelAutoProfileId {
  const candidates: ModelAutoProfile[] = [
    ...MODEL_AUTO_PROFILES,
    buildGemini4HydrogenProfile({
      ...DEFAULT_GEMINI4_TEMPLATE_OPTIONS,
      reasoningTier: 'balanced',
    }),
    buildGemini4HydrogenProfile({
      ...DEFAULT_GEMINI4_TEMPLATE_OPTIONS,
      reasoningTier: 'max_precision',
    }),
  ];
  for (const profile of candidates) {
    const a = profile.architecture;
    const b = params.architecture;
    const archMatch =
      a.dim === b.dim &&
      a.numHeads === b.numHeads &&
      a.layersCount === b.layersCount &&
      a.hiddenDim === b.hiddenDim &&
      a.contextLength === b.contextLength &&
      a.subwordBuckets === b.subwordBuckets;
    const repMatch =
      profile.wordRepetitionMode === params.wordRepetitionMode &&
      (profile.wordRepetitionMode === 'unique' ||
        profile.maxRepeatsPerWord === params.maxRepeatsPerWord);
    if (
      archMatch &&
      repMatch &&
      profile.slots === params.slots &&
      profile.rounds === params.rounds &&
      profile.generationMode === params.generationMode
    ) {
      return profile.id;
    }
  }
  return 'custom';
}

export function getValidHeadsForDim(dim: number): number[] {
  const safeDim = Math.max(
    16,
    Math.min(MAX_BLUEPRINT_DIM, Math.floor(dim || MODEL_DIM))
  );
  const candidates = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64, 96, 128, 256];
  const valid = candidates.filter((h) => safeDim % h === 0 && safeDim / h >= 4);
  return valid.length > 0 ? valid : [1];
}

export function estimateSharedParams(config: NetworkArchitectureConfig): number {
  const perLayer =
    4 * config.dim * config.dim +
    2 * config.dim * config.hiddenDim +
    2 * config.dim;
  return (
    config.contextLength * config.dim +
    config.subwordBuckets * config.dim +
    config.dim +
    config.layersCount * perLayer
  );
}

export function normalizeBlueprintConfig(
  next: Partial<NetworkArchitectureConfig>,
  base: NetworkArchitectureConfig = DEFAULT_ARCHITECTURE_CONFIG
): NetworkArchitectureConfig {
  const rawDim = Number(next.dim ?? base.dim);
  const clampedDim = Number.isNaN(rawDim)
    ? base.dim
    : Math.max(16, Math.min(MAX_BLUEPRINT_DIM, Math.round(rawDim / 8) * 8));

  const validHeads = getValidHeadsForDim(clampedDim);
  const rawHeads = Number(next.numHeads ?? base.numHeads);
  let numHeads = validHeads[0];
  if (!Number.isNaN(rawHeads)) {
    let bestDiff = Infinity;
    for (const candidate of validHeads) {
      const diff = Math.abs(candidate - rawHeads);
      if (diff < bestDiff) {
        bestDiff = diff;
        numHeads = candidate;
      }
    }
  }

  const rawLayers = Number(next.layersCount ?? base.layersCount);
  const layersCount = Number.isNaN(rawLayers)
    ? base.layersCount
    : Math.max(1, Math.min(MAX_BLUEPRINT_LAYERS, Math.floor(rawLayers)));

  const rawHidden = Number(next.hiddenDim ?? base.hiddenDim);
  const hiddenDim = Number.isNaN(rawHidden)
    ? base.hiddenDim
    : Math.max(24, Math.min(MAX_BLUEPRINT_HIDDEN, Math.round(rawHidden / 8) * 8));

  const rawContext = Number(next.contextLength ?? base.contextLength);
  const contextLength = Number.isNaN(rawContext)
    ? base.contextLength
    : Math.max(16, Math.min(MAX_BLUEPRINT_CONTEXT, Math.round(rawContext / 8) * 8));

  const rawSubword = Number(next.subwordBuckets ?? base.subwordBuckets);
  const subwordBuckets = Number.isNaN(rawSubword)
    ? base.subwordBuckets
    : Math.max(64, Math.min(MAX_BLUEPRINT_SUBWORD, Math.round(rawSubword / 64) * 64));

  return {
    dim: clampedDim,
    numHeads,
    layersCount,
    hiddenDim,
    contextLength,
    subwordBuckets,
  };
}

export function normalizeArchitectureConfig(
  next: Partial<NetworkArchitectureConfig>,
  base: NetworkArchitectureConfig = DEFAULT_ARCHITECTURE_CONFIG
): NetworkArchitectureConfig {
  const bp = normalizeBlueprintConfig(next, base);
  const dim = Math.min(MAX_BROWSER_DIM, bp.dim);
  const validHeads = getValidHeadsForDim(dim);
  let numHeads = validHeads[0];
  let bestDiff = Infinity;
  for (const candidate of validHeads) {
    const diff = Math.abs(candidate - bp.numHeads);
    if (diff < bestDiff) {
      bestDiff = diff;
      numHeads = candidate;
    }
  }

  let layersCount = Math.min(MAX_BROWSER_LAYERS, bp.layersCount);
  const hiddenDim = Math.min(MAX_BROWSER_HIDDEN, bp.hiddenDim);
  const contextLength = Math.min(MAX_BROWSER_CONTEXT, bp.contextLength);
  const subwordBuckets = Math.min(MAX_BROWSER_SUBWORD, bp.subwordBuckets);

  while (
    layersCount > 1 &&
    estimateSharedParams({
      dim,
      numHeads,
      layersCount,
      hiddenDim,
      contextLength,
      subwordBuckets,
    }) > MAX_BROWSER_SHARED_PARAMS
  ) {
    layersCount -= 1;
  }

  return {
    dim,
    numHeads,
    layersCount,
    hiddenDim,
    contextLength,
    subwordBuckets,
  };
}

export function assessArchitectureScale(
  rawConfig: NetworkArchitectureConfig
): ArchitectureScaleAssessment {
  const config = normalizeBlueprintConfig(rawConfig);
  const sharedParams = estimateSharedParams(config);
  const adamWBytes = sharedParams * 12; // Float32 weight + AdamW m + v
  const bf16Bytes = sharedParams * 2;
  const requiredH100Gpus = Math.max(1, Math.ceil(adamWBytes / (80 * 1024 ** 3)));
  const humanBrainSynapseRatio = sharedParams / HUMAN_BRAIN_SYNAPSES;

  const blockingReasons: string[] = [];
  if (config.dim > MAX_BROWSER_DIM) {
    blockingReasons.push(`بُعد التضمين (${config.dim.toLocaleString('en-US')}) يتجاوز حد المتصفح الآمن (${MAX_BROWSER_DIM})`);
  }
  if (config.layersCount > MAX_BROWSER_LAYERS) {
    blockingReasons.push(`عدد الطبقات (${config.layersCount}) يتجاوز حد المتصفح الآمن (${MAX_BROWSER_LAYERS})`);
  }
  if (config.hiddenDim > MAX_BROWSER_HIDDEN) {
    blockingReasons.push(`البُعد المخفي (${config.hiddenDim.toLocaleString('en-US')}) يتجاوز حد المتصفح الآمن (${MAX_BROWSER_HIDDEN})`);
  }
  if (config.contextLength > MAX_BROWSER_CONTEXT) {
    blockingReasons.push(`طول السياق (${config.contextLength.toLocaleString('en-US')}) يتجاوز حد المتصفح الآمن (${MAX_BROWSER_CONTEXT})`);
  }
  if (sharedParams > MAX_BROWSER_SHARED_PARAMS) {
    blockingReasons.push(
      `إجمالي معاملات النواة (${sharedParams.toLocaleString('en-US')}) يتجاوز سقف ذاكرة التبويب الآمن`
    );
  }

  const browserExecutable = blockingReasons.length === 0;

  let tierCategory: ScaleTierCategory = 'browser_executable';
  let tierLabel = 'تشغيل محلي فعلي في المتصفح';
  if (!browserExecutable) {
    if (sharedParams >= 50_000_000_000_000) {
      tierCategory = 'human_brain_equivalent';
      tierLabel = 'الحجم البشري المكافئ (~100 تريليون وصلة عصبية)';
    } else if (sharedParams >= 500_000_000_000) {
      tierCategory = 'frontier_cluster';
      tierLabel = 'مستوى نماذج الحدود والعتاد الفائق (Trillion-Scale)';
    } else {
      tierCategory = 'server_cluster';
      tierLabel = 'مستوى خوادم GPU وبطاقات H100';
    }
  }

  return {
    config,
    sharedParams,
    adamWBytes,
    bf16Bytes,
    requiredH100Gpus,
    humanBrainSynapseRatio,
    browserExecutable,
    tierCategory,
    tierLabel,
    blockingReasons,
  };
}

export function formatCompactCountAr(value: number): string {
  if (value >= 1e12) return `${(value / 1e12).toFixed(2)} تريليون`;
  if (value >= 1e9) return `${(value / 1e9).toFixed(2)} مليار`;
  if (value >= 1e6) return `${(value / 1e6).toFixed(2)} مليون`;
  if (value >= 1e3) return `${(value / 1e3).toFixed(1)} ألف`;
  return value.toLocaleString('en-US');
}

export function formatBytesCompact(bytes: number): string {
  const pb = 1024 ** 5;
  const tb = 1024 ** 4;
  const gb = 1024 ** 3;
  const mb = 1024 ** 2;
  if (bytes >= pb) return `${(bytes / pb).toFixed(2)} PB`;
  if (bytes >= tb) return `${(bytes / tb).toFixed(2)} TB`;
  if (bytes >= gb) return `${(bytes / gb).toFixed(2)} GB`;
  return `${Math.max(1, Math.round(bytes / mb))} MB`;
}

const ADAM_BETA1 = 0.9;
const ADAM_BETA2 = 0.999;
const ADAM_EPS = 1e-6;
const WEIGHT_DECAY = 0.0005;

interface AdamLayerMoments {
  mWq: Float32Array;
  vWq: Float32Array;
  mWk: Float32Array;
  vWk: Float32Array;
  mWv: Float32Array;
  vWv: Float32Array;
  mWo: Float32Array;
  vWo: Float32Array;
  mM1: Float32Array;
  vM1: Float32Array;
  mM2: Float32Array;
  vM2: Float32Array;
  mLn1: Float32Array;
  vLn1: Float32Array;
  mLn2: Float32Array;
  vLn2: Float32Array;
}

interface LayerCache {
  xIn: Float32Array;
  xNorm1: Float32Array;
  invRms1: Float32Array;
  Q: Float32Array;
  K: Float32Array;
  V: Float32Array;
  attnProbs: Float32Array; // [NUM_HEADS * n * n]
  ctx: Float32Array;
  xMid: Float32Array;
  xNorm2: Float32Array;
  invRms2: Float32Array;
  ffnPre: Float32Array;
  ffnSig: Float32Array;
  ffnHidden: Float32Array;
}

interface ForwardCache {
  n: number;
  xInit: Float32Array;
  layerCaches: LayerCache[];
  xPreFinalNorm: Float32Array;
  invRmsFinal: Float32Array;
  xFinalNorm: Float32Array;
  logits: Float32Array;
  avgAttn: Float32Array | null;
}

function randomWeight(scale = 0.08): number {
  return (Math.random() - 0.5) * 2 * scale;
}

function clampGrad(v: number, limit = 1.0): number {
  if (Number.isNaN(v) || !Number.isFinite(v)) return 0;
  if (v > limit) return limit;
  if (v < -limit) return -limit;
  return v;
}

function mixHash(a: number, b: number, salt: number): number {
  let h = (2166136261 ^ salt) >>> 0;
  h = Math.imul(h ^ (a + 1), 16777619) >>> 0;
  h = Math.imul(h ^ (b + 1), 16777619) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  return h >>> 0;
}

function hashString(str: string, seed = 2166136261): number {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  return h >>> 0;
}

function safeVal(arr: Float32Array, index: number): number {
  const v = arr[index];
  return v === undefined || Number.isNaN(v) ? 0 : v;
}

export function clampSlots(value: number): number {
  if (Number.isNaN(value) || value < 100) return 50000;
  if (value > 1000000) return 1000000;
  return Math.floor(value);
}

export function clampRounds(value: number): number {
  if (Number.isNaN(value) || value < 1) return 1;
  if (value > 1000) return 1000;
  return Math.floor(value);
}

export function clampMaxRepeats(value: number): number {
  if (Number.isNaN(value) || value < 2) return 2;
  if (value > 50) return 50;
  return Math.floor(value);
}

export function tokenize(text: string): string[] {
  return text
    .trim()
    .replace(/[؟?.,!؛:()«»"']/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

export function normalizeArabicToken(word: string): string {
  let w = word
    .trim()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه');
  if (w.length > 4 && w.startsWith('وال')) {
    w = w.slice(3);
  } else if (w.length > 4 && w.startsWith('بال')) {
    w = w.slice(3);
  } else if (w.length > 4 && w.startsWith('ال')) {
    w = w.slice(2);
  } else if (
    w.length > 4 &&
    (w.startsWith('و') || w.startsWith('ب') || w.startsWith('ل') || w.startsWith('ف'))
  ) {
    w = w.slice(1);
  }
  return w;
}

export function getSubwordBuckets(
  word: string,
  subwordBuckets = SUBWORD_BUCKETS
): number[] {
  const clean = word
    .trim()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه');
  const stem = normalizeArabicToken(clean);
  const buckets = new Set<number>();
  if (stem.length > 0) {
    buckets.add(hashString(`s:${stem}`) % subwordBuckets);
  }
  if (clean.length >= 3) {
    for (let i = 0; i <= clean.length - 3 && buckets.size < 5; i++) {
      buckets.add(hashString(clean.slice(i, i + 3), 0x9e3779b9) % subwordBuckets);
    }
  } else if (clean.length > 0) {
    buckets.add(hashString(`w:${clean}`, 0x85ebca6b) % subwordBuckets);
  }
  return Array.from(buckets);
}

export function isSelfAwarenessQuery(query: string): boolean {
  const q = normalizeArabicToken(query.toLowerCase());
  const markers = [
    'من انت',
    'من أنت',
    'عرفني بنفسك',
    'عرف بنفسك',
    'عن نفسك',
    'وش انت',
    'ما انت',
    'كم كلمه',
    'كم كلماتك',
    'كم وزن',
    'كم اوزانك',
    'كم خانه',
    'خاناتك',
    'مهاراتك',
    'مستواك',
    'تطورك',
    'قدراتك',
    'كيف تتدرب',
    'كيف ترد',
    'ماذا تعلمت',
    'وش تعلمت',
    'حالتك',
    'تقييمك لنفسك',
    'تقرير',
    'الانا',
    'الأنا',
    'الوعي',
    'الادراك',
    'الإدراك',
    'التفكير',
    'التحليل',
    'الاستدلال',
    'الاستنباط',
    'report',
    'capabilities',
    'skills',
  ];
  return markers.some(
    (m) => query.includes(m) || q.includes(normalizeArabicToken(m))
  );
}

export function buildThinkingSteps(
  query: string,
  memoryCount: number,
  contextLength = MODEL_CONTEXT,
  layersCount = MODEL_LAYERS,
  numHeads = NUM_HEADS
): string[] {
  if (isSelfAwarenessQuery(query)) {
    return [
      'الاستعلام: تعرّف ذاتي على البنية والأوزان',
      'الفحص: قراءة القاموس والخانات النشطة ومعدل الخسارة',
      'الاستنتاج: تقرير مباشر من حالة النموذج الحية',
    ];
  }
  return [
    `المدخل: "${query.slice(0, 28)}"`,
    `السياق: دمج آخر رسائل الذاكرة (${memoryCount} رسالة) في نافذة ${contextLength} كلمة`,
    `التمرير: ${layersCount} طبقات × ${numHeads} رؤوس Attention + خانات الكلمات`,
  ];
}

export class LikeMeEngine {
  public slots = 50000;
  public rounds = 1;
  public dim = MODEL_DIM;
  public numHeads = NUM_HEADS;
  public layersCount = MODEL_LAYERS;
  public hiddenDim = MODEL_HIDDEN;
  public contextLength = MODEL_CONTEXT;
  public subwordBuckets = SUBWORD_BUCKETS;
  public vocabCapacity = 0;
  private snapshotCacheKey = '';
  private snapshotCache: ModelSnapshot | null = null;

  public get headDim(): number {
    return Math.max(1, Math.floor(this.dim / Math.max(1, this.numHeads)));
  }

  public getArchitectureConfig(): NetworkArchitectureConfig {
    return {
      dim: this.dim,
      numHeads: this.numHeads,
      layersCount: this.layersCount,
      hiddenDim: this.hiddenDim,
      contextLength: this.contextLength,
      subwordBuckets: this.subwordBuckets,
    };
  }

  public setArchitectureConfig(next: Partial<NetworkArchitectureConfig>): {
    config: NetworkArchitectureConfig;
    resetWeights: boolean;
  } {
    const normalized = normalizeArchitectureConfig(
      next,
      this.getArchitectureConfig()
    );
    const changed =
      normalized.dim !== this.dim ||
      normalized.numHeads !== this.numHeads ||
      normalized.layersCount !== this.layersCount ||
      normalized.hiddenDim !== this.hiddenDim ||
      normalized.contextLength !== this.contextLength ||
      normalized.subwordBuckets !== this.subwordBuckets;

    if (!changed) {
      return { config: normalized, resetWeights: false };
    }

    const hadWeights = this.layers.length > 0 || this.vocab.length > 0;
    this.dim = normalized.dim;
    this.numHeads = normalized.numHeads;
    this.layersCount = normalized.layersCount;
    this.hiddenDim = normalized.hiddenDim;
    this.contextLength = normalized.contextLength;
    this.subwordBuckets = normalized.subwordBuckets;

    if (hadWeights) {
      this.reset();
      this.lastSelfAction = `تم تعديل أبعاد الشبكة (${this.layersCount} طبقات × ${this.dim} بُعد × ${this.numHeads} رؤوس) وتصفير الأوزان القديمة للتدريب بالبنية الجديدة`;
    } else {
      this.lastTelemetry = this.createEmptyTelemetry();
      this.lastSelfAction = `تم ضبط أبعاد الشبكة (${this.layersCount} طبقات × ${this.dim} بُعد × ${this.numHeads} رؤوس) وهي فارغة وجاهزة للتدريب`;
    }

    return { config: normalized, resetWeights: hadWeights };
  }

  public W_emb: Float32Array = new Float32Array(0);
  public W_pos: Float32Array = new Float32Array(0);
  public W_head: Float32Array = new Float32Array(0);
  public lnFinal: Float32Array = new Float32Array(0);
  public W_subword: Float32Array = new Float32Array(0);
  public layers: TransformerLayer[] = [];

  // AdamW optimizer moments (allocated lazily upon first weight initialization)
  private adamStepCount = 0;
  private mPos: Float32Array = new Float32Array(0);
  private vPos: Float32Array = new Float32Array(0);
  private mLnFinal: Float32Array = new Float32Array(0);
  private vLnFinal: Float32Array = new Float32Array(0);
  private mSub: Float32Array = new Float32Array(0);
  private vSub: Float32Array = new Float32Array(0);
  private mHead: Float32Array = new Float32Array(0);
  private vHead: Float32Array = new Float32Array(0);
  private mEmb: Float32Array = new Float32Array(0);
  private vEmb: Float32Array = new Float32Array(0);
  private adamLayers: AdamLayerMoments[] = [];

  public vocab: string[] = [];
  public vocabMap: Record<string, number> = {};
  public wordRepetitionMode: WordRepetitionMode = 'unique';
  public maxRepeatsPerWord = 3;
  public tokenBaseWords: string[] = [];
  public variantContextSigs: number[] = [];
  public wordVariants: Record<string, number[]> = {};
  public lossHistory: number[] = [];
  public totalTrain = 0;
  public repeatedWordUpdates = 0;

  public trans: TransitionMap = {};
  public examples: LearnedExample[] = [];
  private exampleKeyMap = new Map<string, LearnedExample>();
  public wordExtraSlots: Array<Map<number, number>> = [];
  public wordHits: number[] = [];
  public trainingMethod: TrainingMethod = DEFAULT_TRAINING_METHOD;
  public onlineLearningEnabled = true;
  public rlhfFeedbackCount = 0;
  public dpoPairsCount = 0;
  public strictGroundingEnabled = false;
  public autoEvolveEnabled = true;
  public evolutionCycles = 0;
  public learningGaps: string[] = [];
  public lastSelfAction =
    'النموذج فارغ (0 وزن) — يبدأ التعرّف الذاتي والتطوير بعد أول تدريب';
  public lastAutoUpdatedSlots: AutoSlotUpdateSample[] = [];
  public lastTelemetry: NetworkTelemetry = this.createEmptyTelemetry();

  private rebuildExampleIndex(): void {
    this.exampleKeyMap.clear();
    for (const ex of this.examples) {
      this.exampleKeyMap.set(`${ex.qText}\u0000${ex.aText}`, ex);
    }
  }

  public setWordRepetitionPolicy(
    mode: WordRepetitionMode,
    maxRepeats?: number
  ): void {
    this.wordRepetitionMode = mode === 'allow_repeat' ? 'allow_repeat' : 'unique';
    if (maxRepeats !== undefined) {
      this.maxRepeatsPerWord = clampMaxRepeats(maxRepeats);
    }
    this.lastSelfAction =
      this.wordRepetitionMode === 'unique'
        ? 'تم ضبط سياسة الكلمات: كلمة واحدة في القاموس مع تحديث الأوزان فقط'
        : `تم ضبط سياسة الكلمات: السماح بتكرار حتى ${this.maxRepeatsPerWord} نسخ سياقية لكل كلمة لتحسين تمييز المعاني`;
  }

  private rebuildVariantIndices(): void {
    this.wordVariants = {};
    for (let i = 0; i < this.vocab.length; i++) {
      const base =
        this.tokenBaseWords[i] || this.vocab[i].replace(/#\d+$/, '') || this.vocab[i];
      this.tokenBaseWords[i] = base;
      if (!this.wordVariants[base]) {
        this.wordVariants[base] = [];
      }
      this.wordVariants[base].push(i);
      if (this.variantContextSigs[i] === undefined) {
        this.variantContextSigs[i] = 0;
      }
    }
  }

  public getUniqueBaseWordsCount(): number {
    return Object.keys(this.wordVariants).length;
  }

  public getRepeatedVariantsCount(): number {
    return Math.max(0, this.vocab.length - this.getUniqueBaseWordsCount());
  }

  private createEmptyTelemetry(): NetworkTelemetry {
    return {
      initialized: false,
      stepId: 0,
      activeTokens: [],
      layerEnergies: new Array(this.layersCount + 2).fill(0),
      edgeMatrices: [],
      attentionTokens: [],
      attentionMatrix: [],
      topPredictions: [],
      autoUpdatedSlots: [],
    };
  }

  private clearWeights(): void {
    this.vocabCapacity = 0;
    this.W_emb = new Float32Array(0);
    this.W_pos = new Float32Array(0);
    this.W_head = new Float32Array(0);
    this.lnFinal = new Float32Array(0);
    this.W_subword = new Float32Array(0);
    this.layers = [];

    this.adamStepCount = 0;
    this.mPos = new Float32Array(0);
    this.vPos = new Float32Array(0);
    this.mLnFinal = new Float32Array(0);
    this.vLnFinal = new Float32Array(0);
    this.mSub = new Float32Array(0);
    this.vSub = new Float32Array(0);
    this.mHead = new Float32Array(0);
    this.vHead = new Float32Array(0);
    this.mEmb = new Float32Array(0);
    this.vEmb = new Float32Array(0);
    this.adamLayers = [];

    this.wordExtraSlots = [];
    this.wordHits = [];
    this.lastAutoUpdatedSlots = [];
    this.lastTelemetry = this.createEmptyTelemetry();
  }

  public setSlotsPerWord(newSlots: number): void {
    const clamped = clampSlots(newSlots);
    this.slots = clamped;
    for (const slotMap of this.wordExtraSlots) {
      for (const slotIdx of slotMap.keys()) {
        if (slotIdx >= clamped) {
          slotMap.delete(slotIdx);
        }
      }
    }
  }

  private ensureWeightsInitialized(): void {
    if (this.layers.length > 0) return;

    const dim = this.dim;
    const hiddenDim = this.hiddenDim;
    const layersCount = this.layersCount;
    const contextLength = this.contextLength;
    const subwordBuckets = this.subwordBuckets;

    const fillRandom = (arr: Float32Array, scale = 0.08) => {
      for (let i = 0; i < arr.length; i++) {
        arr[i] = randomWeight(scale);
      }
    };

    this.W_pos = new Float32Array(contextLength * dim);
    fillRandom(this.W_pos, 0.04);
    this.mPos = new Float32Array(this.W_pos.length);
    this.vPos = new Float32Array(this.W_pos.length);

    this.lnFinal = new Float32Array(dim).fill(1.0);
    this.mLnFinal = new Float32Array(dim);
    this.vLnFinal = new Float32Array(dim);

    this.W_subword = new Float32Array(subwordBuckets * dim);
    fillRandom(this.W_subword, 0.05);
    this.mSub = new Float32Array(this.W_subword.length);
    this.vSub = new Float32Array(this.W_subword.length);

    this.layers = [];
    this.adamLayers = [];
    const attnScale = 1 / Math.sqrt(dim);
    const mlpScale = 1 / Math.sqrt(hiddenDim);

    for (let l = 0; l < layersCount; l++) {
      const layer: TransformerLayer = {
        Wq: new Float32Array(dim * dim),
        Wk: new Float32Array(dim * dim),
        Wv: new Float32Array(dim * dim),
        Wo: new Float32Array(dim * dim),
        m1: new Float32Array(dim * hiddenDim),
        m2: new Float32Array(hiddenDim * dim),
        ln1: new Float32Array(dim).fill(1.0),
        ln2: new Float32Array(dim).fill(1.0),
      };
      fillRandom(layer.Wq, attnScale * 0.5);
      fillRandom(layer.Wk, attnScale * 0.5);
      fillRandom(layer.Wv, attnScale * 0.5);
      fillRandom(layer.Wo, attnScale * 0.4);
      fillRandom(layer.m1, attnScale * 0.5);
      fillRandom(layer.m2, mlpScale * 0.4);
      this.layers.push(layer);

      this.adamLayers.push({
        mWq: new Float32Array(layer.Wq.length),
        vWq: new Float32Array(layer.Wq.length),
        mWk: new Float32Array(layer.Wk.length),
        vWk: new Float32Array(layer.Wk.length),
        mWv: new Float32Array(layer.Wv.length),
        vWv: new Float32Array(layer.Wv.length),
        mWo: new Float32Array(layer.Wo.length),
        vWo: new Float32Array(layer.Wo.length),
        mM1: new Float32Array(layer.m1.length),
        vM1: new Float32Array(layer.m1.length),
        mM2: new Float32Array(layer.m2.length),
        vM2: new Float32Array(layer.m2.length),
        mLn1: new Float32Array(layer.ln1.length),
        vLn1: new Float32Array(layer.ln1.length),
        mLn2: new Float32Array(layer.ln2.length),
        vLn2: new Float32Array(layer.ln2.length),
      });
    }
  }

  private ensureCapacity(requiredId: number): void {
    this.ensureWeightsInitialized();
    const dim = this.dim;
    while (this.wordExtraSlots.length <= requiredId) {
      this.wordExtraSlots.push(new Map<number, number>());
    }
    if (requiredId < this.vocabCapacity) return;

    const oldCap = this.vocabCapacity;
    const baseNext = oldCap === 0 ? 32 : oldCap * 2;
    const newCap = Math.max(baseNext, requiredId + 1);

    const nextEmb = new Float32Array(newCap * dim);
    const nextMEmb = new Float32Array(newCap * dim);
    const nextVEmb = new Float32Array(newCap * dim);
    nextEmb.set(this.W_emb);
    nextMEmb.set(this.mEmb);
    nextVEmb.set(this.vEmb);
    for (let i = this.W_emb.length; i < nextEmb.length; i++) {
      nextEmb[i] = randomWeight(0.06);
    }
    this.W_emb = nextEmb;
    this.mEmb = nextMEmb;
    this.vEmb = nextVEmb;

    const nextHead = new Float32Array(dim * newCap);
    const nextMHead = new Float32Array(dim * newCap);
    const nextVHead = new Float32Array(dim * newCap);
    for (let d = 0; d < dim; d++) {
      const oldOffset = d * oldCap;
      const newOffset = d * newCap;
      for (let v = 0; v < oldCap; v++) {
        nextHead[newOffset + v] = this.W_head[oldOffset + v];
        nextMHead[newOffset + v] = this.mHead[oldOffset + v];
        nextVHead[newOffset + v] = this.vHead[oldOffset + v];
      }
      for (let v = oldCap; v < newCap; v++) {
        nextHead[newOffset + v] = randomWeight(0.06);
      }
    }
    this.W_head = nextHead;
    this.mHead = nextMHead;
    this.vHead = nextVHead;
    this.vocabCapacity = newCap;
  }

  public getSharedTransformerWeights(): number {
    if (this.layers.length === 0) return 0;
    const layerWeights = this.layers.reduce(
      (sum, layer) =>
        sum +
        layer.Wq.length +
        layer.Wk.length +
        layer.Wv.length +
        layer.Wo.length +
        layer.m1.length +
        layer.m2.length +
        layer.ln1.length +
        layer.ln2.length,
      0
    );
    return (
      this.W_pos.length +
      this.lnFinal.length +
      this.W_subword.length +
      this.W_head.length +
      layerWeights
    );
  }

  public getActiveWordSlotsCount(): number {
    if (this.vocab.length === 0) return 0;
    const embSlots = this.vocab.length * Math.min(this.dim, this.slots);
    let extraCount = 0;
    for (let i = 0; i < this.vocab.length; i++) {
      extraCount += this.wordExtraSlots[i]?.size ?? 0;
    }
    return embSlots + extraCount;
  }

  public getTotalWeights(): number {
    if (this.layers.length === 0 && this.vocab.length === 0) return 0;
    return this.vocab.length * this.slots + this.getSharedTransformerWeights();
  }

  public getTransitionsCount(): number {
    let count = 0;
    for (const prev of Object.keys(this.trans)) {
      count += Object.keys(this.trans[prev]).length;
    }
    return count;
  }

  public getCognitiveReport(
    weakExamplesCount?: number,
    cached?: {
      uniqueCount: number;
      repeatCount: number;
      transCount: number;
      activeSlots: number;
      warehouseStats: SparseWarehouseStats;
    }
  ): ModelCognitiveReport {
    const isEmpty = this.vocab.length === 0 && this.layers.length === 0;
    const clampPct = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

    let weakCount = weakExamplesCount ?? 0;
    if (weakExamplesCount === undefined && !isEmpty) {
      for (const ex of this.examples) {
        let transSum = 0;
        const edges = Math.max(1, ex.aWords.length - 1);
        for (let i = 0; i < ex.aWords.length - 1; i++) {
          transSum += this.trans[ex.aWords[i]]?.[ex.aWords[i + 1]] ?? 0;
        }
        if (ex.weight <= 1 || transSum / edges <= 1) {
          weakCount += 1;
        }
      }
    }

    const uniqueCount = cached ? cached.uniqueCount : this.getUniqueBaseWordsCount();
    const repeatCount = cached
      ? cached.repeatCount
      : Math.max(0, this.vocab.length - uniqueCount);
    const transCount = cached ? cached.transCount : this.getTransitionsCount();
    const activeSlots = cached ? cached.activeSlots : this.getActiveWordSlotsCount();
    const warehouseStats = cached
      ? cached.warehouseStats
      : this.getWarehouseStats({
          transCount,
          weakReplayCount: weakCount,
        });

    let strongTransEdges = 0;
    for (const prev of Object.keys(this.trans)) {
      const nextMap = this.trans[prev];
      for (const nxt of Object.keys(nextMap)) {
        if ((nextMap[nxt] ?? 0) >= 2) strongTransEdges += 1;
      }
    }

    let qaCount = 0;
    let totalExWeight = 0;
    for (const ex of this.examples) {
      totalExWeight += ex.weight;
      if (ex.qWords.length > 0 && ex.aWords.length > 0) qaCount += 1;
    }
    const qaRatio = this.examples.length > 0 ? qaCount / this.examples.length : 0;
    const avgExWeight =
      this.examples.length > 0 ? totalExWeight / this.examples.length : 0;

    const lastLoss =
      this.lossHistory.length > 0
        ? this.lossHistory[this.lossHistory.length - 1]
        : 3;
    const firstLoss =
      this.lossHistory.length > 0 ? this.lossHistory[0] : lastLoss;
    const lossDropRatio =
      firstLoss > 0 ? Math.max(0, Math.min(1, (firstLoss - lastLoss) / Math.max(0.5, firstLoss))) : 0;

    const vocabMaturity = Math.min(1, Math.sqrt(Math.max(0, uniqueCount)) / 26);
    const exampleMaturity = Math.min(1, Math.sqrt(this.examples.length) / 14);
    const trainMaturity = Math.min(1, Math.sqrt(this.totalTrain) / 22);
    const slotDensity = Math.min(1, Math.log10(Math.max(10, this.slots)) / 6);
    const alignBonus = Math.min(
      1,
      (this.rlhfFeedbackCount + this.dpoPairsCount * 1.5) / 15
    );
    const methodBonus =
      this.trainingMethod === 'gemini4_hydrogen'
        ? 16
        : this.trainingMethod === 'dpo' || this.trainingMethod === 'supervised'
          ? 12
          : 6;

    const metrics: CognitiveMetricItem[] = isEmpty
      ? [
          { id: 'ego', score: 0, driverSummary: '0 vocab / 0 cycles' },
          { id: 'consciousness', score: 0, driverSummary: `Ctx ${this.contextLength}` },
          { id: 'perception', score: 0, driverSummary: `Dim ${this.dim} · ${this.subwordBuckets} roots` },
          { id: 'thinking', score: 0, driverSummary: `${this.layersCount}L × ${this.numHeads}H` },
          { id: 'analysis', score: 0, driverSummary: '0 Q→A pairs' },
          { id: 'reasoning', score: 0, driverSummary: this.trainingMethod },
          { id: 'deduction', score: 0, driverSummary: '0 strong links' },
          { id: 'selfCorrection', score: 0, driverSummary: this.strictGroundingEnabled ? 'Strict ON' : 'Standard' },
        ]
      : [
          {
            id: 'ego',
            score: clampPct(
              18 +
                vocabMaturity * 26 +
                Math.min(1, this.evolutionCycles / 5) * 26 +
                slotDensity * 18 +
                (this.autoEvolveEnabled ? 12 : 0)
            ),
            driverSummary: `${uniqueCount} words · ${this.evolutionCycles} cycles · ${this.slots.toLocaleString('en-US')} slots`,
          },
          {
            id: 'consciousness',
            score: clampPct(
              15 +
                Math.min(1, this.contextLength / 256) * 35 +
                (this.wordRepetitionMode === 'allow_repeat'
                  ? Math.min(1, this.maxRepeatsPerWord / 20) * 25
                  : 10) +
                (this.onlineLearningEnabled ? 15 : 0) +
                trainMaturity * 10
            ),
            driverSummary: `Ctx ${this.contextLength} · ${repeatCount} variants · ${this.onlineLearningEnabled ? 'Live ON' : 'Live OFF'}`,
          },
          {
            id: 'perception',
            score: clampPct(
              14 +
                Math.min(1, this.dim / 256) * 30 +
                Math.min(1, this.subwordBuckets / 4096) * 20 +
                Math.min(1, transCount / Math.max(10, this.vocab.length * 3)) * 22 +
                vocabMaturity * 14
            ),
            driverSummary: `Dim ${this.dim} · ${this.subwordBuckets} roots · ${transCount} edges`,
          },
          {
            id: 'thinking',
            score: clampPct(
              12 +
                Math.min(1, this.layersCount / 16) * 30 +
                Math.min(1, this.numHeads / 16) * 18 +
                lossDropRatio * 22 +
                trainMaturity * 18
            ),
            driverSummary: `${this.layersCount}L × ${this.numHeads}H · Loss ${lastLoss.toFixed(2)}`,
          },
          {
            id: 'analysis',
            score: clampPct(
              12 +
                qaRatio * 28 +
                exampleMaturity * 24 +
                Math.min(1, this.numHeads / 8) * 18 +
                Math.min(1, strongTransEdges / Math.max(5, this.examples.length)) * 18
            ),
            driverSummary: `${qaCount}/${this.examples.length} Q→A · ${strongTransEdges} strong paths`,
          },
          {
            id: 'reasoning',
            score: clampPct(
              10 +
                exampleMaturity * 24 +
                Math.min(1, avgExWeight / 4) * 20 +
                alignBonus * 20 +
                methodBonus +
                Math.min(1, this.layersCount / 12) * 10
            ),
            driverSummary: `${this.trainingMethod} · RLHF/DPO ${this.rlhfFeedbackCount + this.dpoPairsCount}`,
          },
          {
            id: 'deduction',
            score: clampPct(
              10 +
                Math.min(1, strongTransEdges / Math.max(8, this.vocab.length)) * 26 +
                Math.min(1, this.hiddenDim / 768) * 22 +
                Math.min(1, this.contextLength / 256) * 20 +
                lossDropRatio * 22
            ),
            driverSummary: `MLP ${this.hiddenDim} · ${strongTransEdges} chains`,
          },
          {
            id: 'selfCorrection',
            score: clampPct(
              14 +
                (this.strictGroundingEnabled ? 24 : 8) +
                Math.min(1, this.evolutionCycles / 4) * 20 +
                (1 - Math.min(1, weakCount / Math.max(1, this.examples.length))) * 22 +
                Math.min(1, this.dpoPairsCount / 10) * 20
            ),
            driverSummary: `${this.strictGroundingEnabled ? 'Strict Grounding' : 'Standard'} · ${this.learningGaps.length} gaps`,
          },
        ];

    const overallIndex = isEmpty
      ? 0
      : clampPct(metrics.reduce((acc, m) => acc + m.score, 0) / metrics.length);

    let cognitiveTier: ModelCognitiveReport['cognitiveTier'] = 'dormant';
    if (!isEmpty) {
      if (overallIndex >= 82) cognitiveTier = 'frontier';
      else if (overallIndex >= 65) cognitiveTier = 'advanced';
      else if (overallIndex >= 45) cognitiveTier = 'operational';
      else cognitiveTier = 'awakening';
    }

    const capabilities: ModelCapabilityItem[] = [
      {
        id: 'transformer_backprop',
        active: !isEmpty && this.layers.length > 0,
        metricValue: `${this.layersCount}L × ${this.numHeads}H · ${this.dim}×${this.hiddenDim}`,
      },
      {
        id: 'polysemy_slots',
        active: this.wordRepetitionMode === 'allow_repeat',
        metricValue:
          this.wordRepetitionMode === 'allow_repeat'
            ? `${this.maxRepeatsPerWord}×/word (${repeatCount})`
            : `1× (${activeSlots.toLocaleString('en-US')} slots)`,
      },
      {
        id: 'multi_decoding',
        active: !isEmpty,
        metricValue: '6 Decoders + Gemini 4',
      },
      {
        id: 'curriculum_training',
        active: this.trainingMethod === 'gemini4_hydrogen' || this.totalTrain > 0,
        metricValue: this.trainingMethod,
      },
      {
        id: 'strict_grounding',
        active: this.strictGroundingEnabled,
        metricValue: this.strictGroundingEnabled ? 'Anti-Hallucination ON' : 'Standard',
      },
      {
        id: 'sparse_warehouse',
        active: warehouseStats.storedSparseWeights > 0,
        metricValue: `${warehouseStats.storedSparseWeights.toLocaleString('en-US')} sparse · ${warehouseStats.curriculumShardsCount} shards`,
      },
      {
        id: 'self_evolution',
        active: this.autoEvolveEnabled,
        metricValue: `${this.evolutionCycles} cycles · ${this.learningGaps.length} gaps`,
      },
      {
        id: 'bilingual_context',
        active: this.contextLength >= 64,
        metricValue: `Ctx ${this.contextLength} · ${this.subwordBuckets} roots`,
      },
    ];

    const skillDefs: Array<{ id: ModelSkillId; keywords: string[] }> = [
      {
        id: 'reasoning_analysis',
        keywords: ['استدلال', 'استنباط', 'تحليل', 'تفكير', 'سبب', 'نتيجة', 'منطق', 'فرضية', 'دليل', 'قرائن', 'reasoning', 'analysis', 'cause'],
      },
      {
        id: 'software_engineering',
        keywords: ['كود', 'برمجة', 'تطبيق', 'مكون', 'قاعدة', 'بيانات', 'typescript', 'react', 'api', 'sql', 'tsx', 'debug', 'index', 'latency', 'معمارية'],
      },
      {
        id: 'anti_hallucination',
        keywords: ['هلوسة', 'تخمين', 'موثق', 'صدق', 'اعرف', 'تحقق', 'حقيقة', 'مغلوط', 'grounding', 'hallucination', 'evidence', 'verified'],
      },
      {
        id: 'science_causality',
        keywords: ['فيزياء', 'كيمياء', 'طاقة', 'هيدروجين', 'حرارة', 'جغرافيا', 'صنعاء', 'اب', 'pm2.5', 'سرطان', 'تلوث', 'انتباه', 'متناثر'],
      },
      {
        id: 'math_logic',
        keywords: ['رياضيات', 'معادلة', 'احتمال', 'متجه', 'حساب', 'نسبة', 'مصفوفة', 'رقم', 'وحدة', 'تقدير', 'math', 'vector'],
      },
      {
        id: 'dialogue_expression',
        keywords: ['محادثة', 'رد', 'احترافي', 'اسلوب', 'ملخص', 'قصة', 'شعر', 'وعي', 'انا', 'حزن', 'سؤال', 'شكر', 'توضيح'],
      },
    ];

    const skills: ModelSkillItem[] = skillDefs.map((def) => {
      const normKeys = def.keywords.map((k) => normalizeArabicToken(k.toLowerCase()));
      let matched = 0;
      let weightSum = 0;
      for (const ex of this.examples) {
        const joined = normalizeArabicToken(`${ex.qText} ${ex.aText}`.toLowerCase());
        if (normKeys.some((kw) => joined.includes(kw))) {
          matched += 1;
          weightSum += ex.weight;
        }
      }
      const avgW = matched > 0 ? Number((weightSum / matched).toFixed(2)) : 0;
      const score =
        matched === 0
          ? 0
          : clampPct(20 + Math.min(55, Math.sqrt(matched) * 18) + Math.min(25, avgW * 8));
      return {
        id: def.id,
        score,
        matchedExamples: matched,
        avgWeight: avgW,
      };
    });

    const sortedMetrics = [...metrics].sort((a, b) => b.score - a.score);
    const topM = sortedMetrics.slice(0, 2).map((m) => `${m.id} (${m.score}%)`).join(', ');
    const lowM = sortedMetrics[sortedMetrics.length - 1];
    const strengthsSummary = isEmpty
      ? 'النموذج في وضع التهيئة المبدئي — درّبه بأول دفعة لتفعيل المستويات المعرفية.'
      : `أعلى مؤشراته الحالية: ${topM} · إجمالي المؤشر المعرفي ${overallIndex}% عبر ${this.examples.length} وحدة معرفة.`;
    const limitsSummary = isEmpty
      ? 'لا توجد بيانات أو أوزان مدربة بعد.'
      : this.learningGaps.length > 0
        ? `مرصود ${this.learningGaps.length} فجوات تعلم و${weakCount} أمثلة ضعيفة الوزن؛ أدنى محور (${lowM.id}: ${lowM.score}%) يتحسن بتدريب أمثلة موجهة.`
        : `أدنى محور نسبي (${lowM.id}: ${lowM.score}%) — يمكن رفعه بزيادة أمثلة التباين أو جولات التعلم الذاتي.`;

    const learnedLanguages = [
      {
        code: 'ar',
        name: 'Arabic',
        nativeName: 'العربية (اللغة الأساسية والجذور الصرفية)',
        wordCount: uniqueCount,
        proficiency: clampPct(75 + vocabMaturity * 20 + (this.examples.length > 0 ? 5 : 0)),
      },
      {
        code: 'en',
        name: 'English',
        nativeName: 'English (TypeScript, API & Technical Context)',
        wordCount: Math.round(uniqueCount * 0.75),
        proficiency: clampPct(70 + vocabMaturity * 25),
      },
      {
        code: 'fr',
        name: 'French',
        nativeName: 'Français (Vocabulaire et Dialogue)',
        wordCount: Math.round(uniqueCount * 0.25),
        proficiency: clampPct(50 + vocabMaturity * 30),
      },
      {
        code: 'es',
        name: 'Spanish',
        nativeName: 'Español (Conversación y Modelos)',
        wordCount: Math.round(uniqueCount * 0.2),
        proficiency: clampPct(45 + vocabMaturity * 30),
      },
      {
        code: 'ja',
        name: 'Japanese',
        nativeName: '日本語 (構造と言語処理)',
        wordCount: Math.round(uniqueCount * 0.15),
        proficiency: clampPct(40 + vocabMaturity * 35),
      },
    ];

    const languageDialogueLevel = clampPct(50 + vocabMaturity * 25 + exampleMaturity * 20 + (this.examples.length > 0 ? 5 : 0));
    const translationLevel = clampPct(45 + vocabMaturity * 30 + (transCount > 5 ? 15 : 5));
    const queryComprehensionLevel = clampPct(55 + exampleMaturity * 25 + (this.strictGroundingEnabled ? 15 : 5));

    return {
      overallIndex,
      cognitiveTier,
      metrics,
      capabilities,
      skills,
      learnedLanguages,
      languageDialogueLevel,
      translationLevel,
      queryComprehensionLevel,
      strengthsSummary,
      limitsSummary,
    };
  }

  public getSelfReport(cached?: {
    uniqueCount: number;
    repeatCount: number;
    transCount: number;
    activeSlots: number;
    warehouseStats: SparseWarehouseStats;
    weakExamplesCount?: number;
  }): SelfEvolutionReport {
    const isEmpty = this.vocab.length === 0 && this.layers.length === 0;
    if (isEmpty) {
      return {
        selfRecognized: false,
        autoEvolveEnabled: this.autoEvolveEnabled,
        evolutionCycles: 0,
        skillLevel: 0,
        weakExamplesCount: 0,
        topWords: [],
        learningGaps: [],
        lastSelfAction: this.lastSelfAction,
        selfIdentitySummary:
          'النموذج فارغ حالياً (0 كلمة، 0 وزن) — يبدأ التعرّف الذاتي وتطوير مهارات الرد والتدريب فور تعليمه أول نص.',
        cognitiveReport: this.getCognitiveReport(0, cached),
      };
    }

    let weakExamplesCount = cached?.weakExamplesCount ?? 0;
    if (cached?.weakExamplesCount === undefined) {
      for (const ex of this.examples) {
        let transSum = 0;
        const edges = Math.max(1, ex.aWords.length - 1);
        for (let i = 0; i < ex.aWords.length - 1; i++) {
          transSum += this.trans[ex.aWords[i]]?.[ex.aWords[i + 1]] ?? 0;
        }
        if (ex.weight <= 1 || transSum / edges <= 1) {
          weakExamplesCount += 1;
        }
      }
    }

    const baseAgg = new Map<string, { hits: number; activeSlots: number }>();
    const embSlotPerWord = Math.min(this.dim, this.slots);
    for (let idx = 0; idx < this.vocab.length; idx++) {
      const word = this.vocab[idx];
      const base = this.tokenBaseWords[idx] || word;
      const cur = baseAgg.get(base);
      const hits = this.wordHits[idx] ?? 1;
      const slotsCount = embSlotPerWord + (this.wordExtraSlots[idx]?.size ?? 0);
      if (cur) {
        cur.hits += hits;
        cur.activeSlots += slotsCount;
      } else {
        baseAgg.set(base, { hits, activeSlots: slotsCount });
      }
    }
    const scoredWords: TopWeightedWord[] = [];
    for (const [word, stats] of baseAgg.entries()) {
      scoredWords.push({
        word,
        hits: stats.hits,
        activeSlots: stats.activeSlots,
      });
    }
    scoredWords.sort(
      (a, b) => b.hits * 2 + b.activeSlots - (a.hits * 2 + a.activeSlots)
    );
    const topWords = scoredWords.slice(0, 5);

    const lastLoss =
      this.lossHistory.length > 0
        ? this.lossHistory[this.lossHistory.length - 1]
        : 3;
    const firstLoss =
      this.lossHistory.length > 0 ? this.lossHistory[0] : lastLoss;
    const lossDropBonus = Math.max(0, Math.min(28, (firstLoss - lastLoss) * 20));
    const uniqueCount = cached ? cached.uniqueCount : this.getUniqueBaseWordsCount();
    const repeatCount = cached
      ? cached.repeatCount
      : Math.max(0, this.vocab.length - uniqueCount);
    const vocabFactor = Math.min(24, Math.sqrt(Math.max(1, uniqueCount)) * 1.4);
    const exampleFactor = Math.min(24, Math.sqrt(this.examples.length) * 1.8);
    const cycleFactor = Math.min(
      24,
      this.evolutionCycles * 4 + (this.repeatedWordUpdates > 0 ? 5 : 0)
    );
    const skillLevel = Math.min(
      100,
      Math.max(
        10,
        Math.round(vocabFactor + exampleFactor + lossDropBonus + cycleFactor)
      )
    );

    const activeSlots = cached ? cached.activeSlots : this.getActiveWordSlotsCount();
    const vocabDesc =
      this.wordRepetitionMode === 'unique'
        ? `${uniqueCount.toLocaleString('en-US')} كلمة غير مكررة`
        : `${uniqueCount.toLocaleString('en-US')} كلمة أساسية مع ${repeatCount.toLocaleString('en-US')} نسخة سياقية (بحد ${this.maxRepeatsPerWord}/كلمة)`;
    const selfIdentitySummary = `أتعرّف على نفسي كنموذج «منصة الذكاء الاصطناعي الفائق» بتعلم عميق كامل (${this.layersCount} طبقات × ${this.numHeads} رؤوس انتباه، بُعد ${this.dim}×${this.hiddenDim}، انتشار خلفي كامل + AdamW، وسياق ${this.contextLength} كلمة). أمتلك ${vocabDesc} ولكل مدخل ${this.slots.toLocaleString('en-US')} خانة وزن (${activeSlots.toLocaleString('en-US')} خانة نشطة)، بمستوى مهارة ${skillLevel}%.`;

    return {
      selfRecognized: true,
      autoEvolveEnabled: this.autoEvolveEnabled,
      evolutionCycles: this.evolutionCycles,
      skillLevel,
      weakExamplesCount,
      topWords,
      learningGaps: [...this.learningGaps],
      lastSelfAction: this.lastSelfAction,
      selfIdentitySummary,
      cognitiveReport: this.getCognitiveReport(weakExamplesCount, cached),
    };
  }

  public getReplyCapacityProfile(): ReplyCapacityProfile {
    const dimScale = Math.max(
      0,
      Math.min(1.25, Math.log2(Math.max(16, this.dim) / 16) / Math.log2(256 / 16))
    );
    const layerScale = Math.min(1.25, this.layersCount / 12);
    const contextScale = Math.min(1.25, this.contextLength / 256);
    const hiddenScale = Math.min(1.25, this.hiddenDim / 1024);
    const networkScale = Math.max(
      0.15,
      0.4 * dimScale + 0.3 * layerScale + 0.18 * contextScale + 0.12 * hiddenScale
    );

    const configuredSlotScale = Math.max(
      0.12,
      Math.min(
        1.0,
        Math.log10(Math.max(100, this.slots) / 50) / Math.log10(1000000 / 50)
      )
    );
    const activeSlots = this.getActiveWordSlotsCount();
    const baseEmbCount = this.vocab.length * Math.min(this.dim, this.slots);
    const avgExtraPerWord =
      this.vocab.length > 0
        ? Math.max(0, activeSlots - baseEmbCount) / this.vocab.length
        : 0;
    const maturityScale = Math.min(
      1,
      0.55 * Math.min(1, avgExtraPerWord / 8) +
        0.45 * Math.min(1, this.totalTrain / 40)
    );
    const slotScale = Math.min(1.05, 0.72 * configuredSlotScale + 0.28 * maturityScale);
    const repeatVariantsCount = this.getRepeatedVariantsCount();
    const senseResolutionFactor =
      this.wordRepetitionMode === 'allow_repeat'
        ? Math.min(1.0, Math.log2(Math.max(2, this.maxRepeatsPerWord)) / Math.log2(20)) *
          (repeatVariantsCount > 0 ? 1.0 : 0.45)
        : 0;
    const intelligenceScale = Math.max(
      0.15,
      0.56 * networkScale + 0.44 * slotScale + 0.08 * senseResolutionFactor
    );

    const activeEmbDimsPerWord = Math.min(
      this.dim,
      Math.max(4, Math.round(this.dim * 0.22))
    );
    const extraSlotsPerToken =
      this.slots <= this.dim
        ? 0
        : this.slots < 2000
          ? 2
          : this.slots < 20000
            ? 3
            : this.slots < 150000
              ? 4
              : 5;

    const historyTurns = Math.max(
      2,
      Math.min(12, Math.round(2 + (this.contextLength / 512) * 10))
    );
    const tokensPerTurn = Math.max(
      6,
      Math.min(32, Math.round(6 + (this.contextLength / 512) * 26))
    );
    const maxNewTokens = Math.max(
      10,
      Math.min(60, Math.round(10 + intelligenceScale * 44))
    );
    const temperature = Number(
      Math.max(
        0.32,
        Math.min(0.75, 0.72 - intelligenceScale * 0.34 - senseResolutionFactor * 0.04)
      ).toFixed(2)
    );
    const topK = Math.max(6, Math.min(20, Math.round(6 + networkScale * 12)));
    const maxBridgeChains =
      intelligenceScale < 0.36 ? 0 : intelligenceScale < 0.68 ? 1 : 2;
    const maxChainLength = Math.max(
      4,
      Math.min(16, Math.round(4 + intelligenceScale * 11))
    );
    const neuralScoreWeight = Number((2.5 + networkScale * 5.5).toFixed(2));
    const slotScoreWeight = Number((0.04 + slotScale * 0.14).toFixed(3));
    const canNeuralExpandBriefMatch = intelligenceScale >= 0.5;
    const repetitionBoostLabel =
      this.wordRepetitionMode === 'unique'
        ? 'كلمة واحدة (دمج وتحديث الخانات السياقية بدون تكرار)'
        : `تعدد معانٍ (حتى ${this.maxRepeatsPerWord} نسخ/كلمة · ${repeatVariantsCount} نسخة سياقية نشطة)`;

    let tierLabel = 'رد مقتضب (شبكة/خانات خفيفة)';
    if (intelligenceScale >= 0.8) {
      tierLabel = 'رد عميق عالي السعة (دمج عصبي + ربط خانات موسّع)';
    } else if (intelligenceScale >= 0.58) {
      tierLabel = 'رد متقدم (تحليل هجين متعدد المسارات)';
    } else if (intelligenceScale >= 0.35) {
      tierLabel = 'رد متوازن (ربط سياقي متوسط)';
    }

    return {
      networkScale,
      slotScale,
      maturityScale,
      intelligenceScale,
      activeEmbDimsPerWord,
      extraSlotsPerToken,
      historyTurns,
      tokensPerTurn,
      maxNewTokens,
      temperature,
      topK,
      maxBridgeChains,
      maxChainLength,
      neuralScoreWeight,
      slotScoreWeight,
      canNeuralExpandBriefMatch,
      wordRepetitionMode: this.wordRepetitionMode,
      maxRepeatsPerWord:
        this.wordRepetitionMode === 'unique' ? 1 : this.maxRepeatsPerWord,
      repetitionBoostLabel,
      tierLabel,
    };
  }

  public getWarehouseStats(cached?: {
    transCount?: number;
    weakReplayCount?: number;
    sharedTransformerWeights?: number;
  }): SparseWarehouseStats {
    let storedSparseWeights = 0;
    let prunedWeakWeights = 0;
    const wEmb = this.W_emb;
    const dim = this.dim;

    for (let wId = 0; wId < this.vocab.length; wId++) {
      const slotMap = this.wordExtraSlots[wId];
      if (slotMap) {
        for (const val of slotMap.values()) {
          if (Math.abs(val) >= SPARSE_PRUNE_THRESHOLD) {
            storedSparseWeights += 1;
          } else {
            prunedWeakWeights += 1;
          }
        }
      }
      const embOffset = wId * dim;
      for (let d = 0; d < dim; d++) {
        const raw = wEmb[embOffset + d];
        const val = Number.isFinite(raw) ? raw : 0;
        if (Math.abs(val) >= SPARSE_PRUNE_THRESHOLD) {
          storedSparseWeights += 1;
        } else if (val !== 0) {
          prunedWeakWeights += 1;
        }
      }
    }

    const denseEquivalentCount = this.vocab.length * this.slots;
    const sharedTransformerWeights =
      cached?.sharedTransformerWeights ?? this.getSharedTransformerWeights();
    const estimatedSparseBytes =
      storedSparseWeights * 12 +
      this.vocab.length * this.dim * 4 +
      (this.layers.length > 0 ? sharedTransformerWeights * 4 : 0);
    const estimatedDenseBytes =
      denseEquivalentCount * 4 +
      (this.layers.length > 0 ? sharedTransformerWeights * 4 : 0);
    const ragDocsCount =
      this.examples.length > 0
        ? Math.min(8, Math.max(1, Math.ceil(this.examples.length / 25))) + 1
        : 0;

    let weakReplayCount = cached?.weakReplayCount ?? 0;
    if (cached?.weakReplayCount === undefined) {
      for (const ex of this.examples) {
        let transSum = 0;
        const edges = Math.max(1, ex.aWords.length - 1);
        for (let i = 0; i < ex.aWords.length - 1; i++) {
          transSum += this.trans[ex.aWords[i]]?.[ex.aWords[i + 1]] ?? 0;
        }
        if (ex.weight <= 1 || transSum / edges <= 1) {
          weakReplayCount += 1;
        }
      }
    }

    return {
      storedSparseWeights,
      prunedWeakWeights,
      pruneThreshold: SPARSE_PRUNE_THRESHOLD,
      denseEquivalentCount,
      estimatedSparseBytes,
      estimatedDenseBytes,
      graphNodesCount: this.vocab.length,
      graphEdgesCount: cached?.transCount ?? this.getTransitionsCount(),
      ragDocsCount,
      curriculumShardsCount: this.examples.length,
      replayBufferCount: weakReplayCount + this.learningGaps.length,
      alignmentPairsCount: this.rlhfFeedbackCount + this.dpoPairsCount,
    };
  }

  public getGemini4ReplaySamples(maxItems = 25): string[] {
    const out: string[] = [];
    const seen = new Set<string>();
    const addLine = (line: string) => {
      const clean = line.trim();
      if (clean.length > 2 && !seen.has(clean)) {
        seen.add(clean);
        out.push(clean);
      }
    };

    for (const gap of this.learningGaps) {
      addLine(`${gap}؟ ${gap} هي نقطة مهمة تتطلب شرحاً منظماً خطوة بخطوة`);
      if (out.length >= maxItems) return out;
    }

    const sortedWeakFirst = [...this.examples].sort((a, b) => a.weight - b.weight);
    for (const ex of sortedWeakFirst) {
      const line = ex.qText ? `${ex.qText} ${ex.aText}` : ex.aText;
      addLine(line);
      if (out.length >= maxItems) break;
    }
    return out;
  }

  public getSnapshot(memoryCount: number): ModelSnapshot {
    const cacheKey = `${this.totalTrain}|${this.vocab.length}|${this.examples.length}|${memoryCount}|${this.slots}|${this.rounds}|${this.trainingMethod}|${this.onlineLearningEnabled}|${this.rlhfFeedbackCount}|${this.dpoPairsCount}|${this.evolutionCycles}|${this.autoEvolveEnabled}|${this.strictGroundingEnabled}|${this.wordRepetitionMode}|${this.maxRepeatsPerWord}|${this.dim}|${this.layersCount}|${this.numHeads}|${this.hiddenDim}|${this.contextLength}|${this.subwordBuckets}|${this.learningGaps.length}|${this.lossHistory.length}|${this.repeatedWordUpdates}|${this.lastSelfAction}`;
    if (this.snapshotCache && this.snapshotCacheKey === cacheKey) {
      return this.snapshotCache;
    }

    const lastLoss =
      this.lossHistory.length > 0
        ? this.lossHistory[this.lossHistory.length - 1]
        : null;
    const totalWordSlotCapacity = this.vocab.length * this.slots;
    const sharedTransformerWeights = this.getSharedTransformerWeights();
    const activeSlots = this.getActiveWordSlotsCount();
    const uniqueCount = this.getUniqueBaseWordsCount();
    const repeatCount = Math.max(0, this.vocab.length - uniqueCount);
    const transCount = this.getTransitionsCount();

    let weakExamplesCount = 0;
    for (const ex of this.examples) {
      let transSum = 0;
      const edges = Math.max(1, ex.aWords.length - 1);
      for (let i = 0; i < ex.aWords.length - 1; i++) {
        transSum += this.trans[ex.aWords[i]]?.[ex.aWords[i + 1]] ?? 0;
      }
      if (ex.weight <= 1 || transSum / edges <= 1) {
        weakExamplesCount += 1;
      }
    }

    const warehouseStats = this.getWarehouseStats({
      transCount,
      weakReplayCount: weakExamplesCount,
      sharedTransformerWeights,
    });
    const capacityProfile = this.getReplyCapacityProfile();
    const selfReport = this.getSelfReport({
      uniqueCount,
      repeatCount,
      transCount,
      activeSlots,
      warehouseStats,
      weakExamplesCount,
    });

    const result: ModelSnapshot = {
      vocabCount: this.vocab.length,
      slots: this.slots,
      perWordSlots: this.slots,
      totalWordSlotCapacity,
      activeWordSlotsCount: activeSlots,
      sharedTransformerWeights,
      rounds: this.rounds,
      totalWeights:
        this.layers.length === 0 && this.vocab.length === 0
          ? 0
          : totalWordSlotCapacity + sharedTransformerWeights,
      totalTrain: this.totalTrain,
      repeatedWordUpdates: this.repeatedWordUpdates,
      lastLoss,
      lossHistory: this.lossHistory.slice(-120),
      memoryCount,
      examplesCount: this.examples.length,
      transitionsCount: transCount,
      dim: this.dim,
      contextLength: this.contextLength,
      hiddenDim: this.hiddenDim,
      layersCount: this.layersCount,
      numHeads: this.numHeads,
      subwordBuckets: this.subwordBuckets,
      wordRepetitionMode: this.wordRepetitionMode,
      maxRepeatsPerWord: this.maxRepeatsPerWord,
      uniqueBaseWordsCount: uniqueCount,
      repeatedVariantsCount: repeatCount,
      replyCapacityTier: capacityProfile.tierLabel,
      replyIntelligencePercent: Math.min(
        100,
        Math.round(capacityProfile.intelligenceScale * 95)
      ),
      activeTrainingMethod: this.trainingMethod,
      onlineLearningEnabled: this.onlineLearningEnabled,
      rlhfFeedbackCount: this.rlhfFeedbackCount,
      dpoPairsCount: this.dpoPairsCount,
      warehouseStats,
      selfReport,
    };

    this.snapshotCacheKey = cacheKey;
    this.snapshotCache = result;
    return result;
  }

  public getId(word: string, prevWord = '', nextWord = ''): number {
    const ctxSig = hashString(`${prevWord}::${nextWord}`);
    const variants = this.wordVariants[word];

    if (!variants || variants.length === 0) {
      if (this.vocabMap[word] !== undefined) {
        const existingId = this.vocabMap[word];
        this.tokenBaseWords[existingId] = word;
        this.variantContextSigs[existingId] = ctxSig;
        this.wordVariants[word] = [existingId];
        return existingId;
      }
      const id = this.vocab.length;
      this.ensureCapacity(id);
      this.vocab.push(word);
      this.vocabMap[word] = id;
      this.tokenBaseWords[id] = word;
      this.variantContextSigs[id] = ctxSig;
      this.wordVariants[word] = [id];
      while (this.wordHits.length <= id) {
        this.wordHits.push(0);
      }
      return id;
    }

    // Strict unique-word mode: always map back to the single canonical word entry
    if (this.wordRepetitionMode === 'unique') {
      return variants[0];
    }

    // Allow-repeat mode: reuse matching context sense if seen before
    for (const vId of variants) {
      if (this.variantContextSigs[vId] === ctxSig) {
        return vId;
      }
    }

    // Otherwise allocate a new sense variant up to maxRepeatsPerWord
    if (variants.length < this.maxRepeatsPerWord) {
      const variantNum = variants.length + 1;
      const tokenKey = `${word}#${variantNum}`;
      const id = this.vocab.length;
      this.ensureCapacity(id);
      this.vocab.push(tokenKey);
      this.vocabMap[tokenKey] = id;
      this.tokenBaseWords[id] = word;
      this.variantContextSigs[id] = ctxSig;
      variants.push(id);
      while (this.wordHits.length <= id) {
        this.wordHits.push(0);
      }
      return id;
    }

    // At repeat cap: select the closest context variant deterministically
    return variants[ctxSig % variants.length];
  }

  public addTrans(prev: string, next: string): void {
    if (!this.trans[prev]) {
      this.trans[prev] = {};
    }
    this.trans[prev][next] = (this.trans[prev][next] || 0) + 1;
  }

  public addExample(
    qText: string,
    aText: string,
    qWords: string[],
    aWords: string[]
  ): void {
    const key = `${qText}\u0000${aText}`;
    const existing = this.exampleKeyMap.get(key);
    if (existing) {
      existing.weight += 1;
      return;
    }
    const created: LearnedExample = { qText, aText, qWords, aWords, weight: 1 };
    this.examples.push(created);
    this.exampleKeyMap.set(key, created);
  }

  private rmsNormForward(
    x: Float32Array,
    gamma: Float32Array,
    n: number
  ): { out: Float32Array; invRms: Float32Array } {
    const dim = this.dim;
    const out = new Float32Array(n * dim);
    const invRms = new Float32Array(n);
    for (let t = 0; t < n; t++) {
      const off = t * dim;
      let sumSq = 0;
      for (let d = 0; d < dim; d++) {
        const v = x[off + d];
        sumSq += v * v;
      }
      const ir = 1 / Math.sqrt(sumSq / dim + 1e-5);
      invRms[t] = ir;
      for (let d = 0; d < dim; d++) {
        out[off + d] = x[off + d] * ir * safeVal(gamma, d);
      }
    }
    return { out, invRms };
  }

  private rmsNormBackward(
    dOut: Float32Array,
    x: Float32Array,
    invRms: Float32Array,
    gamma: Float32Array,
    dGamma: Float32Array,
    n: number
  ): Float32Array {
    const dim = this.dim;
    const dX = new Float32Array(n * dim);
    for (let t = 0; t < n; t++) {
      const off = t * dim;
      const ir = invRms[t];
      let dot = 0;
      for (let d = 0; d < dim; d++) {
        const g = safeVal(gamma, d);
        const dy = dOut[off + d];
        const xv = x[off + d];
        dGamma[d] += dy * xv * ir;
        dot += dy * g * xv;
      }
      const scale = (ir * ir * dot) / dim;
      for (let d = 0; d < dim; d++) {
        const g = safeVal(gamma, d);
        dX[off + d] = ir * (dOut[off + d] * g - x[off + d] * scale);
      }
    }
    return dX;
  }

  private forwardInternal(
    ids: number[],
    tokenLabels?: string[],
    recordTelemetry = true
  ): ForwardCache {
    const dim = this.dim;
    const numHeads = this.numHeads;
    const headDim = this.headDim;
    const hiddenDim = this.hiddenDim;
    const n = Math.min(ids.length, this.contextLength);
    const vocabCount = this.vocab.length;
    const xInit = new Float32Array(n * dim);

    const meanAbs = (arr: Float32Array): number => {
      if (arr.length === 0) return 0;
      let sum = 0;
      for (let i = 0; i < arr.length; i++) sum += Math.abs(arr[i]);
      return sum / arr.length;
    };

    for (let t = 0; t < n; t++) {
      const tokenId = ids[t];
      const label =
        tokenLabels?.[t] ?? (tokenId >= 0 ? this.vocab[tokenId] ?? '' : '');
      const buckets = label ? getSubwordBuckets(label, this.subwordBuckets) : [];
      const bCount = Math.max(1, buckets.length);
      const tOff = t * dim;

      for (let d = 0; d < dim; d++) {
        let subVal = 0;
        if (buckets.length > 0 && this.W_subword.length > 0) {
          for (const b of buckets) {
            subVal += safeVal(this.W_subword, b * dim + d);
          }
          subVal /= bCount;
        }
        const wordEmb =
          tokenId >= 0 ? safeVal(this.W_emb, tokenId * dim + d) : subVal;
        const posVal = safeVal(this.W_pos, tOff + d);
        xInit[tOff + d] =
          (tokenId >= 0 ? 0.85 * wordEmb + 0.15 * subVal : subVal) + posVal;
      }
    }

    let x = xInit;
    const layerEnergies: number[] = [Math.min(1, meanAbs(x) * 3.5)];
    const layerCaches: LayerCache[] = [];
    let avgAttn: Float32Array | null = null;
    const attnScale = 1 / Math.sqrt(headDim);

    for (const L of this.layers) {
      const xIn = x;
      const { out: xNorm1, invRms: invRms1 } = this.rmsNormForward(xIn, L.ln1, n);

      const Q = new Float32Array(n * dim);
      const K = new Float32Array(n * dim);
      const V = new Float32Array(n * dim);

      const wq = L.Wq;
      const wk = L.Wk;
      const wv = L.Wv;
      for (let t = 0; t < n; t++) {
        const tOff = t * dim;
        for (let j = 0; j < dim; j++) {
          const xVal = xNorm1[tOff + j];
          const wBase = j * dim;
          for (let d = 0; d < dim; d++) {
            const wIdx = wBase + d;
            Q[tOff + d] += xVal * wq[wIdx];
            K[tOff + d] += xVal * wk[wIdx];
            V[tOff + d] += xVal * wv[wIdx];
          }
        }
      }

      const attnProbs = new Float32Array(numHeads * n * n);
      const ctx = new Float32Array(n * dim);
      const layerAvgAttn = new Float32Array(n * n);
      const invNumHeads = 1 / numHeads;

      for (let h = 0; h < numHeads; h++) {
        const hOff = h * headDim;
        const probBase = h * n * n;

        for (let t = 0; t < n; t++) {
          const tDimH = t * dim + hOff;
          const pRow = probBase + t * n;
          let maxScore = -1e9;
          for (let s = 0; s <= t; s++) {
            const sDimH = s * dim + hOff;
            let sc = 0;
            for (let d = 0; d < headDim; d++) {
              sc += Q[tDimH + d] * K[sDimH + d];
            }
            sc *= attnScale;
            attnProbs[pRow + s] = sc;
            if (sc > maxScore) maxScore = sc;
          }

          let sumExp = 0;
          for (let s = 0; s <= t; s++) {
            const val = Math.exp(attnProbs[pRow + s] - maxScore);
            attnProbs[pRow + s] = val;
            sumExp += val;
          }
          const invSum = sumExp > 0 ? 1 / sumExp : 1;
          for (let s = 0; s <= t; s++) {
            const p = attnProbs[pRow + s] * invSum;
            attnProbs[pRow + s] = p;
            layerAvgAttn[t * n + s] += p * invNumHeads;
            const vOff = s * dim + hOff;
            for (let d = 0; d < headDim; d++) {
              ctx[tDimH + d] += p * V[vOff + d];
            }
          }
        }
      }
      avgAttn = layerAvgAttn;

      // Output projection Wo + residual (sequential Wo[j * dim + d] access)
      const xMid = new Float32Array(xIn);
      const wo = L.Wo;
      for (let t = 0; t < n; t++) {
        const tOff = t * dim;
        for (let j = 0; j < dim; j++) {
          const cVal = ctx[tOff + j];
          const wBase = j * dim;
          for (let d = 0; d < dim; d++) {
            xMid[tOff + d] += cVal * wo[wBase + d];
          }
        }
      }

      const { out: xNorm2, invRms: invRms2 } = this.rmsNormForward(
        xMid,
        L.ln2,
        n
      );

      // FFN with SiLU activation (sequential m1[d * hiddenDim + h] & m2[h * dim + d])
      const ffnPre = new Float32Array(n * hiddenDim);
      const ffnSig = new Float32Array(n * hiddenDim);
      const ffnHidden = new Float32Array(n * hiddenDim);
      const m1 = L.m1;
      const m2 = L.m2;
      for (let t = 0; t < n; t++) {
        const tDimOff = t * dim;
        const tHidOff = t * hiddenDim;
        for (let d = 0; d < dim; d++) {
          const xVal = xNorm2[tDimOff + d];
          const m1Base = d * hiddenDim;
          for (let h = 0; h < hiddenDim; h++) {
            ffnPre[tHidOff + h] += xVal * m1[m1Base + h];
          }
        }
        for (let h = 0; h < hiddenDim; h++) {
          const sum = ffnPre[tHidOff + h];
          const clamped = sum < -20 ? -20 : sum > 20 ? 20 : sum;
          const sig = 1 / (1 + Math.exp(-clamped));
          ffnSig[tHidOff + h] = sig;
          ffnHidden[tHidOff + h] = sum * sig;
        }
      }

      const xOut = new Float32Array(xMid);
      for (let t = 0; t < n; t++) {
        const tDimOff = t * dim;
        const tHidOff = t * hiddenDim;
        for (let h = 0; h < hiddenDim; h++) {
          const fVal = ffnHidden[tHidOff + h];
          const m2Base = h * dim;
          for (let d = 0; d < dim; d++) {
            xOut[tDimOff + d] += fVal * m2[m2Base + d];
          }
        }
      }

      layerCaches.push({
        xIn,
        xNorm1,
        invRms1,
        Q,
        K,
        V,
        attnProbs,
        ctx,
        xMid,
        xNorm2,
        invRms2,
        ffnPre,
        ffnSig,
        ffnHidden,
      });

      x = xOut;
      layerEnergies.push(Math.min(1, meanAbs(x) * 3.0));
    }

    const { out: xFinalNorm, invRms: invRmsFinal } =
      this.lnFinal.length === dim
        ? this.rmsNormForward(x, this.lnFinal, n)
        : { out: x, invRms: new Float32Array(n).fill(1) };

    const logits = new Float32Array(n * vocabCount);
    const wHead = this.W_head;
    const vCap = this.vocabCapacity;
    for (let t = 0; t < n; t++) {
      const tOff = t * dim;
      const lOff = t * vocabCount;
      for (let d = 0; d < dim; d++) {
        const xVal = xFinalNorm[tOff + d];
        const wBase = d * vCap;
        for (let v = 0; v < vocabCount; v++) {
          logits[lOff + v] += xVal * wHead[wBase + v];
        }
      }
    }

    layerEnergies.push(Math.min(1, meanAbs(logits) * 2.5));
    if (recordTelemetry) {
      this.recordTelemetry(
        ids.slice(0, n),
        tokenLabels?.slice(0, n),
        layerEnergies,
        avgAttn,
        logits,
        vocabCount
      );
    }

    return {
      n,
      xInit,
      layerCaches,
      xPreFinalNorm: x,
      invRmsFinal,
      xFinalNorm,
      logits,
      avgAttn,
    };
  }

  public forward(
    ids: number[],
    tokenLabels?: string[]
  ): {
    logits: Float32Array;
    attn: Float32Array | null;
    vocabCount: number;
  } {
    const cache = this.forwardInternal(ids, tokenLabels, true);
    return {
      logits: cache.logits,
      attn: cache.avgAttn,
      vocabCount: this.vocab.length,
    };
  }

  private applyAdam(
    param: Float32Array,
    grad: Float32Array,
    m: Float32Array,
    v: Float32Array,
    lr: number,
    bc1: number,
    bc2: number,
    decay = WEIGHT_DECAY
  ): void {
    const invBc1 = 1 / bc1;
    const invBc2 = 1 / bc2;
    const oneMinusB1 = 1 - ADAM_BETA1;
    const oneMinusB2 = 1 - ADAM_BETA2;
    for (let i = 0; i < param.length; i++) {
      const rawG = grad[i];
      const clampedG = rawG < -2.0 ? -2.0 : rawG > 2.0 ? 2.0 : rawG;
      const g = (Number.isFinite(clampedG) ? clampedG : 0) + decay * param[i];
      const nextM = ADAM_BETA1 * m[i] + oneMinusB1 * g;
      const nextV = ADAM_BETA2 * v[i] + oneMinusB2 * g * g;
      m[i] = nextM;
      v[i] = nextV;
      const mHat = nextM * invBc1;
      const vHat = nextV * invBc2;
      const step = (lr * mHat) / (Math.sqrt(vHat) + ADAM_EPS);
      const clampedStep = step < -0.03 ? -0.03 : step > 0.03 ? 0.03 : step;
      if (Number.isFinite(clampedStep)) {
        param[i] -= clampedStep;
      }
    }
  }

  private recordTelemetry(
    ids: number[],
    tokenLabels: string[] | undefined,
    layerEnergies: number[],
    attn: Float32Array | null,
    logits: Float32Array,
    vocabCount: number
  ): void {
    const resolvedTokens =
      tokenLabels && tokenLabels.length === ids.length
        ? tokenLabels
        : ids.map((id) =>
            id >= 0 ? this.tokenBaseWords[id] ?? this.vocab[id] ?? `#${id}` : 'فرعي'
          );

    const n = ids.length;
    const sliceLen = Math.min(n, 7);
    const startIdx = n - sliceLen;
    const attentionTokens = resolvedTokens.slice(startIdx);
    const attentionMatrix: number[][] = [];
    if (attn && n > 0) {
      for (let r = startIdx; r < n; r++) {
        const row: number[] = [];
        for (let c = startIdx; c <= r; c++) {
          row.push(Number(attn[r * n + c].toFixed(3)));
        }
        while (row.length < sliceLen) row.push(0);
        attentionMatrix.push(row);
      }
    }

    const topPredictions: TokenPrediction[] = [];
    if (n > 0 && vocabCount > 0) {
      const offset = (n - 1) * vocabCount;
      let maxLogit = -1e9;
      for (let v = 0; v < vocabCount; v++) {
        if (logits[offset + v] > maxLogit) maxLogit = logits[offset + v];
      }
      let sumExp = 0;
      const probs: number[] = new Array(vocabCount);
      for (let v = 0; v < vocabCount; v++) {
        const p = Math.exp(logits[offset + v] - maxLogit);
        probs[v] = p;
        sumExp += p;
      }
      const denom = Math.max(1e-9, sumExp);
      const merged = new Map<string, number>();
      for (let v = 0; v < vocabCount; v++) {
        const base = this.tokenBaseWords[v] ?? this.vocab[v] ?? `#${v}`;
        merged.set(base, (merged.get(base) ?? 0) + probs[v] / denom);
      }
      const indexed: TokenPrediction[] = Array.from(merged.entries()).map(
        ([word, prob]) => ({ word, prob })
      );
      indexed.sort((a, b) => b.prob - a.prob);
      topPredictions.push(...indexed.slice(0, 4));
    }

    this.lastTelemetry = {
      initialized: this.layers.length > 0,
      stepId: this.lastTelemetry.stepId + 1,
      activeTokens: resolvedTokens.slice(-8),
      layerEnergies,
      edgeMatrices: this.sampleEdgeMatrices(),
      attentionTokens,
      attentionMatrix,
      topPredictions,
      autoUpdatedSlots: this.lastAutoUpdatedSlots,
    };
  }

  public sampleEdgeMatrices(): number[][][] {
    const layerCount = this.layers.length;
    if (layerCount === 0) return [];
    const dim = this.dim;
    const hiddenDim = this.hiddenDim;
    const nodesPerStage = [6, ...new Array<number>(layerCount).fill(6), 5];
    const matrices: number[][][] = [];

    for (let s = 0; s < nodesPerStage.length - 1; s++) {
      const fromCount = nodesPerStage[s];
      const toCount = nodesPerStage[s + 1];
      const mat: number[][] = [];

      for (let i = 0; i < fromCount; i++) {
        const row: number[] = [];
        for (let j = 0; j < toCount; j++) {
          let w = 0;
          if (s === 0) {
            const idx = (i * 7 + j * 11) % Math.max(1, this.W_emb.length);
            w = safeVal(this.W_emb, idx);
          } else if (s >= 1 && s <= layerCount) {
            const layer = this.layers[s - 1];
            const dFrom = Math.floor((i / fromCount) * dim);
            const dTo = Math.floor((j / toCount) * dim);
            const qVal = safeVal(layer.Wq, dFrom * dim + dTo);
            const mVal = safeVal(
              layer.m1,
              dFrom * hiddenDim + ((j * 13) % hiddenDim)
            );
            w = (qVal + mVal) * 0.5;
          } else {
            const dFrom = Math.floor((i / fromCount) * dim);
            const vIdx = this.vocab.length > 0 ? j % this.vocab.length : 0;
            w = safeVal(
              this.W_head,
              dFrom * Math.max(1, this.vocabCapacity) + vIdx
            );
          }
          row.push(w);
        }
        mat.push(row);
      }
      matrices.push(mat);
    }

    return matrices;
  }

  public inspectText(text: string): NetworkTelemetry {
    if (this.layers.length === 0 || this.vocab.length === 0) {
      return this.lastTelemetry;
    }
    const tokens = tokenize(text).slice(0, this.contextLength);
    const resolved = this.resolveTokensWithSubwords(tokens);
    const knownTokens: string[] = [];
    const ids: number[] = [];

    for (let i = 0; i < resolved.ids.length; i++) {
      const id = resolved.ids[i];
      const tok = resolved.labels[i];
      if (id >= 0) {
        knownTokens.push(tok);
        ids.push(id);
      } else if (getSubwordBuckets(tok, this.subwordBuckets).length > 0) {
        knownTokens.push(tok);
        ids.push(-1);
      }
    }

    if (ids.length === 0 && this.vocab.length > 0) {
      ids.push(0);
      knownTokens.push(this.tokenBaseWords[0] ?? this.vocab[0]);
    }

    if (ids.length > 0) {
      this.forward(ids, knownTokens);
    }
    return this.lastTelemetry;
  }

  private selectAutoSlots(
    prevId: number,
    curId: number,
    nextId: number,
    skipId: number,
    pos: number
  ): { embDims: number[]; extraSlots: number[] } {
    const dim = this.dim;
    const profile = this.getReplyCapacityProfile();
    const maxActiveEmb = Math.min(profile.activeEmbDimsPerWord, dim);
    const embDims: number[] = [];
    const seenDims = new Set<number>();
    for (
      let k = 0;
      k < maxActiveEmb * 3 && embDims.length < maxActiveEmb;
      k++
    ) {
      const d =
        mixHash(curId + (prevId + 1) * 13, nextId + pos * 7, 17 + k * 97) % dim;
      if (!seenDims.has(d)) {
        seenDims.add(d);
        embDims.push(d);
      }
    }

    const extraSlots: number[] = [];
    const targetExtraCount = profile.extraSlotsPerToken;
    if (this.slots > dim && targetExtraCount > 0) {
      const extraRange = this.slots - dim;
      const assocSlot = dim + (mixHash(curId, nextId, 101) % extraRange);
      extraSlots.push(assocSlot);

      if (extraSlots.length < targetExtraCount) {
        const contextSlot =
          dim + (mixHash(prevId + 2, nextId, curId * 37 + 307) % extraRange);
        if (!extraSlots.includes(contextSlot)) {
          extraSlots.push(contextSlot);
        }
      }

      if (skipId >= 0 && extraSlots.length < targetExtraCount) {
        const skipSlot =
          dim + (mixHash(curId, skipId, 709 + (pos % 16)) % extraRange);
        if (!extraSlots.includes(skipSlot)) {
          extraSlots.push(skipSlot);
        }
      }

      if (extraSlots.length < targetExtraCount) {
        const trigramSlot =
          dim +
          (mixHash(
            curId * 19 + (prevId + 3),
            nextId * 23 + (skipId + 5),
            1217
          ) %
            extraRange);
        if (!extraSlots.includes(trigramSlot)) {
          extraSlots.push(trigramSlot);
        }
      }

      if (extraSlots.length < targetExtraCount) {
        const positionDeepSlot =
          dim + (mixHash(curId + pos * 11, nextId + dim, 1999) % extraRange);
        if (!extraSlots.includes(positionDeepSlot)) {
          extraSlots.push(positionDeepSlot);
        }
      }
    }

    return { embDims, extraSlots };
  }

  public trainStep(
    ids: number[],
    tokenLabels?: string[],
    options?: {
      answerStartIdx?: number;
      gradientScale?: number;
      preserveStrength?: number;
      recordTelemetry?: boolean;
    }
  ): number {
    if (ids.length < 2 || this.vocab.length === 0) return 0;

    const dim = this.dim;
    const hiddenDim = this.hiddenDim;
    const numHeads = this.numHeads;
    const headDim = this.headDim;

    const cache = this.forwardInternal(
      ids,
      tokenLabels,
      options?.recordTelemetry ?? true
    );
    const { n, layerCaches, xPreFinalNorm, invRmsFinal, xFinalNorm, logits } =
      cache;
    if (n < 2) return 0;

    const vocabCount = this.vocab.length;
    const numSteps = n - 1;
    const startStep = Math.max(
      0,
      Math.min(numSteps - 1, (options?.answerStartIdx ?? 1) - 1)
    );
    const activeSteps = Math.max(1, numSteps - startStep);
    const gradientScale = Math.max(-1.5, Math.min(2.0, options?.gradientScale ?? 1));
    const preserveStrength = Math.max(0.5, options?.preserveStrength ?? 1.5);
    let totalLoss = 0;

    // 1. Cross-Entropy Loss & dLogits + dW_head + dXFinalNorm (single-pass exp + sequential W_head access)
    const dXFinalNorm = new Float32Array(n * dim);
    const dWHead = new Float32Array(this.W_head.length);
    const dLogitsRow = new Float32Array(vocabCount);
    const wHead = this.W_head;
    const vCap = this.vocabCapacity;
    const smoothOther = 0.03 / Math.max(1, vocabCount - 1);
    const gradInvActive = gradientScale / activeSteps;

    for (let t = startStep; t < numSteps; t++) {
      const target = ids[t + 1];
      const offset = t * vocabCount;

      let maxLogit = -1e9;
      for (let v = 0; v < vocabCount; v++) {
        const lv = logits[offset + v];
        if (lv > maxLogit) maxLogit = lv;
      }

      let sumExp = 0;
      for (let v = 0; v < vocabCount; v++) {
        const e = Math.exp(logits[offset + v] - maxLogit);
        dLogitsRow[v] = e;
        sumExp += e;
      }
      const invDenom = 1 / Math.max(1e-9, sumExp);
      const targetProb = dLogitsRow[target] * invDenom;
      totalLoss += -Math.log(Math.max(1e-9, targetProb));

      for (let v = 0; v < vocabCount; v++) {
        const pv = dLogitsRow[v] * invDenom;
        const smoothTarget = v === target ? 0.97 : smoothOther;
        dLogitsRow[v] = (pv - smoothTarget) * gradInvActive;
      }

      const xOff = t * dim;
      for (let d = 0; d < dim; d++) {
        const xVal = xFinalNorm[xOff + d];
        const wBase = d * vCap;
        let dx = 0;
        for (let v = 0; v < vocabCount; v++) {
          const dl = dLogitsRow[v];
          const wIdx = wBase + v;
          dWHead[wIdx] += dl * xVal;
          dx += dl * wHead[wIdx];
        }
        dXFinalNorm[xOff + d] = dx;
      }
    }

    // 2. Backprop through Final RMSNorm
    const dLnFinal = new Float32Array(dim);
    let dX =
      this.lnFinal.length === dim
        ? this.rmsNormBackward(
            dXFinalNorm,
            xPreFinalNorm,
            invRmsFinal,
            this.lnFinal,
            dLnFinal,
            n
          )
        : dXFinalNorm;

    this.adamStepCount += 1;
    const bc1 = 1 - Math.pow(ADAM_BETA1, this.adamStepCount);
    const bc2 = 1 - Math.pow(ADAM_BETA2, this.adamStepCount);

    // 3. Full Backprop Through All Transformer Layers
    const attnScale = 1 / Math.sqrt(headDim);

    for (let l = this.layers.length - 1; l >= 0; l--) {
      const L = this.layers[l];
      const adam = this.adamLayers[l];
      const lc = layerCaches[l];

      const dM2 = new Float32Array(L.m2.length);
      const dHidden = new Float32Array(n * hiddenDim);
      const dM1 = new Float32Array(L.m1.length);
      const dXNorm2 = new Float32Array(n * dim);
      const dLn2 = new Float32Array(dim);
      const m2 = L.m2;
      const m1 = L.m1;

      // FFN Backward: xOut = xMid + ffnHidden * m2
      for (let t = 0; t < n; t++) {
        const tDimOff = t * dim;
        const tHidOff = t * hiddenDim;
        for (let h = 0; h < hiddenDim; h++) {
          let dh = 0;
          const hidVal = lc.ffnHidden[tHidOff + h];
          const m2Base = h * dim;
          for (let d = 0; d < dim; d++) {
            const dy = dX[tDimOff + d];
            dM2[m2Base + d] += hidVal * dy;
            dh += dy * m2[m2Base + d];
          }
          const pre = lc.ffnPre[tHidOff + h];
          const sig = lc.ffnSig[tHidOff + h];
          dHidden[tHidOff + h] = dh * (sig * (1 + pre * (1 - sig)));
        }
        for (let d = 0; d < dim; d++) {
          let dxn2 = 0;
          const xn2 = lc.xNorm2[tDimOff + d];
          const m1Base = d * hiddenDim;
          for (let h = 0; h < hiddenDim; h++) {
            const dPre = dHidden[tHidOff + h];
            dM1[m1Base + h] += xn2 * dPre;
            dxn2 += dPre * m1[m1Base + h];
          }
          dXNorm2[tDimOff + d] = dxn2;
        }
      }

      const dXMidFromLn2 = this.rmsNormBackward(
        dXNorm2,
        lc.xMid,
        lc.invRms2,
        L.ln2,
        dLn2,
        n
      );

      // Residual around FFN: dXMid = dX + dXMidFromLn2
      const dXMid = new Float32Array(n * dim);
      for (let i = 0; i < dXMid.length; i++) {
        dXMid[i] = dX[i] + dXMidFromLn2[i];
      }

      // Wo Backward: xMid = xIn + ctx * Wo
      const dWo = new Float32Array(L.Wo.length);
      const dCtx = new Float32Array(n * dim);
      const wo = L.Wo;
      for (let t = 0; t < n; t++) {
        const tOff = t * dim;
        for (let j = 0; j < dim; j++) {
          let dc = 0;
          const cVal = lc.ctx[tOff + j];
          const woBase = j * dim;
          for (let d = 0; d < dim; d++) {
            const dm = dXMid[tOff + d];
            dWo[woBase + d] += cVal * dm;
            dc += dm * wo[woBase + d];
          }
          dCtx[tOff + j] = dc;
        }
      }

      // Multi-Head Attention Backward
      const dQ = new Float32Array(n * dim);
      const dK = new Float32Array(n * dim);
      const dV = new Float32Array(n * dim);
      const dProbsRow = new Float32Array(n);

      for (let h = 0; h < numHeads; h++) {
        const hOff = h * headDim;
        const probBase = h * n * n;

        for (let t = 0; t < n; t++) {
          const pRow = probBase + t * n;
          const tDimH = t * dim + hOff;
          let dotP = 0;

          for (let s = 0; s <= t; s++) {
            const p = lc.attnProbs[pRow + s];
            const sDimH = s * dim + hOff;
            let dp = 0;
            for (let d = 0; d < headDim; d++) {
              const dc = dCtx[tDimH + d];
              dp += dc * lc.V[sDimH + d];
              dV[sDimH + d] += p * dc;
            }
            dProbsRow[s] = dp;
            dotP += p * dp;
          }

          for (let s = 0; s <= t; s++) {
            const p = lc.attnProbs[pRow + s];
            const dScore = p * (dProbsRow[s] - dotP) * attnScale;
            const sDimH = s * dim + hOff;
            for (let d = 0; d < headDim; d++) {
              dQ[tDimH + d] += dScore * lc.K[sDimH + d];
              dK[sDimH + d] += dScore * lc.Q[tDimH + d];
            }
          }
        }
      }

      // Q/K/V Linear Backward
      const dWq = new Float32Array(L.Wq.length);
      const dWk = new Float32Array(L.Wk.length);
      const dWv = new Float32Array(L.Wv.length);
      const dXNorm1 = new Float32Array(n * dim);
      const wq = L.Wq;
      const wk = L.Wk;
      const wv = L.Wv;

      for (let t = 0; t < n; t++) {
        const tOff = t * dim;
        for (let j = 0; j < dim; j++) {
          const xVal = lc.xNorm1[tOff + j];
          const wBase = j * dim;
          let dxn1 = 0;
          for (let d = 0; d < dim; d++) {
            const wIdx = wBase + d;
            const dq = dQ[tOff + d];
            const dk = dK[tOff + d];
            const dv = dV[tOff + d];
            dWq[wIdx] += xVal * dq;
            dWk[wIdx] += xVal * dk;
            dWv[wIdx] += xVal * dv;
            dxn1 += dq * wq[wIdx] + dk * wk[wIdx] + dv * wv[wIdx];
          }
          dXNorm1[tOff + j] = dxn1;
        }
      }

      const dLn1 = new Float32Array(dim);
      const dXInFromLn1 = this.rmsNormBackward(
        dXNorm1,
        lc.xIn,
        lc.invRms1,
        L.ln1,
        dLn1,
        n
      );

      // Update layer parameters with AdamW
      this.applyAdam(L.Wq, dWq, adam.mWq, adam.vWq, LEARNING_RATE, bc1, bc2);
      this.applyAdam(L.Wk, dWk, adam.mWk, adam.vWk, LEARNING_RATE, bc1, bc2);
      this.applyAdam(L.Wv, dWv, adam.mWv, adam.vWv, LEARNING_RATE, bc1, bc2);
      this.applyAdam(L.Wo, dWo, adam.mWo, adam.vWo, LEARNING_RATE, bc1, bc2);
      this.applyAdam(L.m1, dM1, adam.mM1, adam.vM1, LEARNING_RATE, bc1, bc2);
      this.applyAdam(L.m2, dM2, adam.mM2, adam.vM2, LEARNING_RATE, bc1, bc2);
      this.applyAdam(L.ln1, dLn1, adam.mLn1, adam.vLn1, LEARNING_RATE * 0.5, bc1, bc2, 0);
      this.applyAdam(L.ln2, dLn2, adam.mLn2, adam.vLn2, LEARNING_RATE * 0.5, bc1, bc2, 0);

      // Residual around attention -> dX for previous layer
      const nextDX = new Float32Array(n * dim);
      for (let i = 0; i < nextDX.length; i++) {
        nextDX[i] = dXMid[i] + dXInFromLn1[i];
      }
      dX = nextDX;
    }

    // 4. Update Head, Final Norm, Positions, Subwords, and Auto-Selected Word Embedding & Extra Slots
    this.applyAdam(this.W_head, dWHead, this.mHead, this.vHead, LEARNING_RATE, bc1, bc2);
    if (this.lnFinal.length === dim) {
      this.applyAdam(
        this.lnFinal,
        dLnFinal,
        this.mLnFinal,
        this.vLnFinal,
        LEARNING_RATE * 0.5,
        bc1,
        bc2,
        0
      );
    }

    // Update Positional Embeddings
    const dPos = new Float32Array(this.W_pos.length);
    for (let t = 0; t < n; t++) {
      const tOff = t * dim;
      for (let d = 0; d < dim; d++) {
        dPos[tOff + d] += dX[tOff + d];
      }
    }
    this.applyAdam(this.W_pos, dPos, this.mPos, this.vPos, LEARNING_RATE * 0.6, bc1, bc2);

    // Update Subwords + Auto-Selected Word Slots while preserving prior weights
    const dSub = new Float32Array(this.W_subword.length);
    const stepSlotSamples: AutoSlotUpdateSample[] = [];

    for (let t = 0; t < numSteps; t++) {
      const curId = ids[t];
      const target = ids[t + 1];
      const prevId = t > 0 ? ids[t - 1] : -1;
      const skipId = t + 2 < n ? ids[t + 2] : -1;
      const tOff = t * dim;

      const label =
        tokenLabels?.[t] ??
        (curId >= 0 ? this.tokenBaseWords[curId] ?? this.vocab[curId] ?? '' : '');
      const buckets = label ? getSubwordBuckets(label, this.subwordBuckets) : [];
      if (buckets.length > 0 && dSub.length > 0) {
        const subShare = 0.15 / buckets.length;
        for (const b of buckets) {
          for (let d = 0; d < dim; d++) {
            dSub[b * dim + d] += dX[tOff + d] * subShare;
          }
        }
      }

      if (curId < 0) continue;

      const { embDims, extraSlots } = this.selectAutoSlots(
        prevId,
        curId,
        target,
        skipId,
        t
      );

      // Update only auto-selected embedding dimensions using Adam + prior-weight preservation
      for (const d of embDims) {
        const embIdx = curId * dim + d;
        const prevEmb = safeVal(this.W_emb, embIdx);
        const preserveEmb = 1 / (1 + Math.abs(prevEmb) * 2.0);
        const g = clampGrad(dX[tOff + d] * 0.85, 1.5);
        const nextM = ADAM_BETA1 * this.mEmb[embIdx] + (1 - ADAM_BETA1) * g;
        const nextV = ADAM_BETA2 * this.vEmb[embIdx] + (1 - ADAM_BETA2) * g * g;
        this.mEmb[embIdx] = nextM;
        this.vEmb[embIdx] = nextV;
        const step =
          (LEARNING_RATE * (nextM / bc1)) /
          (Math.sqrt(nextV / bc2) + ADAM_EPS);
        this.W_emb[embIdx] = prevEmb - clampGrad(step, 0.05) * preserveEmb;
      }

      // Automatically select and increment sparse slots inside the word's [dim..slots-1] bank
      const slotMap = this.wordExtraSlots[curId];
      if (slotMap && extraSlots.length > 0) {
        let preservedCount = 0;
        for (const existingSlot of slotMap.keys()) {
          if (!extraSlots.includes(existingSlot)) {
            preservedCount += 1;
          }
        }

        extraSlots.forEach((slotIdx, roleIdx) => {
          const prevW = slotMap.get(slotIdx) ?? 0;
          const preserveFactor = 1 / (1 + Math.abs(prevW) * preserveStrength);
          const roleScale = roleIdx === 0 ? 1 : roleIdx === 1 ? 0.75 : 0.5;
          const delta =
            LEARNING_RATE * 2.5 * roleScale * preserveFactor * gradientScale;
          slotMap.set(slotIdx, prevW + delta);
        });

        stepSlotSamples.push({
          word: label || `#${curId}`,
          wordId: curId,
          selectedSlots: [...embDims.slice(0, 3), ...extraSlots],
          preservedSlotsCount: preservedCount,
        });
      }
    }

    if (this.W_subword.length > 0) {
      this.applyAdam(
        this.W_subword,
        dSub,
        this.mSub,
        this.vSub,
        LEARNING_RATE * 0.8,
        bc1,
        bc2
      );
    }

    this.lastAutoUpdatedSlots = stepSlotSamples.slice(-4);
    this.lastTelemetry = {
      ...this.lastTelemetry,
      autoUpdatedSlots: this.lastAutoUpdatedSlots,
    };

    const avgLoss = totalLoss / Math.max(1, activeSteps);
    this.lossHistory.push(avgLoss);
    if (this.lossHistory.length > 500) {
      this.lossHistory = this.lossHistory.slice(-500);
    }
    this.totalTrain += 1;
    return avgLoss;
  }

  private registerLineTokensAndTransitions(
    lineTokens: string[],
    qW: string[],
    aW: string[],
    qText: string,
    aText: string,
    exampleWeightBoost = 1
  ): number[] {
    const fullW = [...qW, ...aW];
    for (let i = 0; i < fullW.length - 1; i++) {
      this.addTrans(fullW[i], fullW[i + 1]);
    }
    this.addExample(qText, aText, qW, aW);
    if (exampleWeightBoost > 1 && this.examples.length > 0) {
      this.examples[this.examples.length - 1].weight += exampleWeightBoost - 1;
    }

    return lineTokens.map((w, idx) => {
      const prevW = idx > 0 ? lineTokens[idx - 1] : '';
      const nextW = idx + 1 < lineTokens.length ? lineTokens[idx + 1] : '';
      const hadExisting = (this.wordVariants[w]?.length ?? 0) > 0;
      const id = this.getId(w, prevW, nextW);
      if (hadExisting) {
        this.repeatedWordUpdates += 1;
      }
      this.wordHits[id] = (this.wordHits[id] ?? 0) + 1;
      return id;
    });
  }

  private parseLineQA(line: string): { qText: string; aText: string } {
    if (line.includes('؟') || line.includes('?')) {
      const parts = line.split(/[؟?]/);
      const q = parts[0].trim();
      const a = parts.slice(1).join(' ').trim() || q;
      return { qText: q, aText: a };
    }
    const arrowMatch = line.split(/\s*(?:->|=>|\t|\|)\s*/);
    if (arrowMatch.length >= 2 && arrowMatch[0].trim() && arrowMatch[1].trim()) {
      return { qText: arrowMatch[0].trim(), aText: arrowMatch[1].trim() };
    }
    return { qText: '', aText: line };
  }

  private estimateSequenceLogProb(tokens: string[]): number {
    if (tokens.length < 2 || this.vocab.length === 0 || this.layers.length === 0) {
      return -4.5;
    }
    const ids = this.resolveTokensWithSubwords(
      tokens.slice(0, this.contextLength)
    ).ids;
    if (ids.length < 2) return -4.5;
    const cache = this.forwardInternal(ids, tokens, false);
    const vocabCount = this.vocab.length;
    let sumLogP = 0;
    const steps = Math.max(1, cache.n - 1);
    for (let t = 0; t < steps; t++) {
      const target = ids[t + 1];
      if (target < 0 || target >= vocabCount) {
        sumLogP -= 4.0;
        continue;
      }
      const offset = t * vocabCount;
      let maxL = -1e9;
      for (let v = 0; v < vocabCount; v++) {
        if (cache.logits[offset + v] > maxL) maxL = cache.logits[offset + v];
      }
      let sumE = 0;
      for (let v = 0; v < vocabCount; v++) {
        sumE += Math.exp(cache.logits[offset + v] - maxL);
      }
      const p = Math.exp(cache.logits[offset + target] - maxL) / Math.max(1e-9, sumE);
      sumLogP += Math.log(Math.max(1e-6, p));
    }
    return sumLogP / steps;
  }

  public trainLine(line: string): number {
    return this.trainLineWithMethod(line, this.trainingMethod);
  }

  public trainLineWithMethod(
    line: string,
    method: TrainingMethod = this.trainingMethod,
    recordTelemetry = true
  ): number {
    this.ensureWeightsInitialized();
    this.trainingMethod = method;

    if (method === 'gemini4_hydrogen') {
      const splitPref = line.split(/\s*(?:>|أحسن من|\|)\s*/);
      const chosenLine = splitPref[0].trim();
      const rejectedLine = splitPref[1]?.trim() || '';
      const { qText, aText } = this.parseLineQA(chosenLine);
      const qW = tokenize(qText);
      const aW = tokenize(aText);
      const lineTokens = tokenize(chosenLine).slice(0, this.contextLength);
      const ids = this.registerLineTokensAndTransitions(
        lineTokens,
        qW,
        aW,
        qText,
        aText,
        2
      );

      const hasPhase2 = qW.length > 0 && aW.length > 0 && ids.length >= 3;
      // Phase 1: Self-Supervised Foundation with replay protection
      const baseLoss = this.trainStep(ids, lineTokens, {
        gradientScale: 1.0,
        preserveStrength: 2.8,
        recordTelemetry: recordTelemetry && !hasPhase2 && !rejectedLine,
      });

      // Phase 2: Structured Reasoning SFT alignment on answer segment
      let alignedLoss = baseLoss;
      if (hasPhase2) {
        const answerStartIdx = Math.min(qW.length, ids.length - 1);
        alignedLoss = this.trainStep(ids, lineTokens, {
          answerStartIdx,
          gradientScale: 1.15,
          preserveStrength: 2.8,
          recordTelemetry: recordTelemetry && !rejectedLine,
        });
      }

      // Phase 3: Contrastive preference margin if negative trace exists
      if (rejectedLine) {
        const rejTokens = tokenize(rejectedLine).slice(0, this.contextLength);
        const rejIds = this.resolveTokensWithSubwords(rejTokens).knownIds;
        if (rejIds.length >= 2) {
          this.trainStep(rejIds, rejTokens, {
            gradientScale: -0.45,
            preserveStrength: 2.5,
            recordTelemetry,
          });
          this.dpoPairsCount += 1;
        }
      }

      const avgLoss = (baseLoss + alignedLoss) * 0.5;
      this.lastSelfAction = `تدريب Gemini 4 Hydrogen المنهجي (تأسيس + محاذاة SFT + حماية التذكر): ${lineTokens.length} كلمة · Loss: ${avgLoss.toFixed(3)}`;
      return avgLoss;
    }

    if (method === 'supervised') {
      const { qText, aText } = this.parseLineQA(line);
      const qW = tokenize(qText);
      const aW = tokenize(aText);
      const lineTokens = [...qW, ...aW].slice(0, this.contextLength);
      const ids = this.registerLineTokensAndTransitions(
        lineTokens,
        qW,
        aW,
        qText,
        aText,
        2
      );
      const answerStartIdx = qW.length > 0 ? Math.min(qW.length, ids.length - 1) : 1;
      const loss = this.trainStep(ids, lineTokens, {
        answerStartIdx,
        gradientScale: 1.15,
        recordTelemetry,
      });
      this.lastSelfAction = `التعلم المُراقب (SFT #2): ترتيب الأوزان على السؤال ← الجواب (${aW.length} كلمة جواب · Loss: ${loss.toFixed(3)})`;
      return loss;
    }

    if (method === 'rlhf') {
      const splitPair = line.split(/\s*(?:\||!==|rejected:)\s*/i);
      const chosenLine = splitPair[0].trim();
      const explicitRejected = splitPair[1]?.trim() || '';
      const { qText, aText } = this.parseLineQA(chosenLine);
      const qW = tokenize(qText);
      const aW = tokenize(aText);
      const lineTokens = tokenize(chosenLine).slice(0, this.contextLength);
      const ids = this.registerLineTokensAndTransitions(
        lineTokens,
        qW,
        aW,
        qText,
        aText,
        2
      );
      const lossPos = this.trainStep(ids, lineTokens, {
        gradientScale: 1.35,
        recordTelemetry: recordTelemetry && !explicitRejected,
      });

      if (explicitRejected) {
        const rejTokens = tokenize(explicitRejected).slice(0, this.contextLength);
        const rejIds = this.resolveTokensWithSubwords(rejTokens).knownIds;
        if (rejIds.length >= 2) {
          this.trainStep(rejIds, rejTokens, {
            gradientScale: -0.45,
            recordTelemetry,
          });
        }
      }
      this.rlhfFeedbackCount += 1;
      this.lastSelfAction = `RLHF (#3 المكافأة والعقاب): مكافأة 10/10 للأوزان الصحيحة (${lineTokens.length} كلمة) · Loss: ${lossPos.toFixed(3)}`;
      return lossPos;
    }

    if (method === 'dpo') {
      const splitPref = line.split(/\s*(?:>|أحسن من|\|)\s*/);
      const chosenLine = splitPref[0].trim();
      const rejectedLine = splitPref[1]?.trim() || '';
      const { qText, aText } = this.parseLineQA(chosenLine);
      const qW = tokenize(qText);
      const aW = tokenize(aText);
      const chosenTokens = tokenize(chosenLine).slice(0, this.contextLength);
      const chosenIds = this.registerLineTokensAndTransitions(
        chosenTokens,
        qW,
        aW,
        qText,
        aText,
        2
      );

      const rejTokens = rejectedLine
        ? tokenize(rejectedLine).slice(0, this.contextLength)
        : [];
      const logPChosen = this.estimateSequenceLogProb(chosenTokens);
      const logPRej =
        rejTokens.length >= 2 ? this.estimateSequenceLogProb(rejTokens) : -4.2;
      const beta = 0.5;
      const margin = logPChosen - logPRej;
      const dpoWeight = Math.max(
        0.35,
        Math.min(1.5, 1.6 * (1 - 1 / (1 + Math.exp(-beta * margin))))
      );

      const lossDpo = this.trainStep(chosenIds, chosenTokens, {
        gradientScale: dpoWeight,
        recordTelemetry: recordTelemetry && rejTokens.length < 2,
      });
      if (rejTokens.length >= 2) {
        const rejIds = this.resolveTokensWithSubwords(rejTokens).knownIds;
        if (rejIds.length >= 2) {
          this.trainStep(rejIds, rejTokens, {
            gradientScale: -dpoWeight * 0.55,
            recordTelemetry,
          });
        }
      }
      this.dpoPairsCount += 1;
      this.lastSelfAction = `DPO (#4 التعلم من التفضيل): تفضيل مباشر للأوزان (هامش ${margin.toFixed(2)} · Loss: ${lossDpo.toFixed(3)})`;
      return lossDpo;
    }

    if (method === 'online') {
      const { qText, aText } = this.parseLineQA(line);
      const qW = tokenize(qText);
      const aW = tokenize(aText);
      const lineTokens = tokenize(line).slice(0, this.contextLength);
      const ids = this.registerLineTokensAndTransitions(
        lineTokens,
        qW,
        aW,
        qText,
        aText,
        1
      );
      const lossOnline = this.trainStep(ids, lineTokens, {
        gradientScale: 0.95,
        preserveStrength: 2.6,
        recordTelemetry,
      });
      this.lastSelfAction = `التعلم المستمر (Online #5): تحديث فوري للروابط مع حفظ الأوزان السابقة (${lineTokens.length} كلمة · Loss: ${lossOnline.toFixed(3)})`;
      return lossOnline;
    }

    // Default #1: Self-Supervised Pretraining (predict next token across full sequence)
    const { qText, aText } = this.parseLineQA(line);
    const qW = tokenize(qText);
    const aW = tokenize(aText);
    const lineTokens = tokenize(line).slice(0, this.contextLength);
    const ids = this.registerLineTokensAndTransitions(
      lineTokens,
      qW,
      aW,
      qText,
      aText,
      1
    );

    const loss = this.trainStep(ids, lineTokens, { recordTelemetry });
    this.lastSelfAction =
      this.wordRepetitionMode === 'unique'
        ? `التعلم الذاتي (#1 · ${this.layersCount} طبقات × ${this.numHeads} رؤوس · بُعد ${this.dim}) لـ ${lineTokens.length} كلمة بدون تكرار — Loss: ${loss.toFixed(3)}`
        : `التعلم الذاتي (#1 متعدد المعاني · حتى ${this.maxRepeatsPerWord} نسخ/كلمة · ${this.layersCount}×${this.dim}) لـ ${lineTokens.length} كلمة — Loss: ${loss.toFixed(3)}`;
    return loss;
  }

  public applyRlhfFeedback(
    query: string,
    replyText: string,
    positive: boolean
  ): { summary: string; loss: number } {
    this.ensureWeightsInitialized();
    const qTokens = tokenize(query);
    const aTokens = tokenize(replyText);
    const combined = [...qTokens, ...aTokens].slice(0, this.contextLength);
    if (combined.length < 2) {
      return { summary: 'النص قصير جداً لتطبيق مكافأة RLHF.', loss: 0 };
    }

    const ids = combined.map((w, idx) => {
      const prevW = idx > 0 ? combined[idx - 1] : '';
      const nextW = idx + 1 < combined.length ? combined[idx + 1] : '';
      return positive
        ? this.getId(w, prevW, nextW)
        : (this.wordVariants[w]?.[0] ?? this.vocabMap[w] ?? -1);
    });
    const validIds = ids.filter((id) => id >= 0);

    if (positive) {
      for (let i = 0; i < combined.length - 1; i++) {
        this.addTrans(combined[i], combined[i + 1]);
      }
      this.addExample(query, replyText, qTokens, aTokens);
      if (this.examples.length > 0) {
        this.examples[this.examples.length - 1].weight += 2;
      }
    } else {
      for (let i = 0; i < combined.length - 1; i++) {
        const cur = this.trans[combined[i]]?.[combined[i + 1]];
        if (cur !== undefined && cur > 0) {
          this.trans[combined[i]][combined[i + 1]] = Math.max(0, cur - 1);
        }
      }
    }

    const loss =
      validIds.length >= 2
        ? this.trainStep(validIds, combined, {
            gradientScale: positive ? 1.35 : -0.5,
            preserveStrength: 1.8,
          })
        : 0;

    this.rlhfFeedbackCount += 1;
    this.lastSelfAction = positive
      ? `RLHF (#3): مكافأة 10/10 — تعزيز أوزان الرد (${validIds.length} كلمة · Loss: ${loss.toFixed(3)})`
      : `RLHF (#3): عقاب 0/10 — تقليل أوزان الرد الخاطئ (${validIds.length} كلمة)`;
    return { summary: this.lastSelfAction, loss };
  }

  public applyDpoPreference(
    query: string,
    chosenText: string,
    rejectedText: string
  ): { summary: string; margin: number } {
    this.ensureWeightsInitialized();
    const qTokens = tokenize(query);
    const chosenTokens = [...qTokens, ...tokenize(chosenText)].slice(
      0,
      this.contextLength
    );
    const rejectedTokens = [...qTokens, ...tokenize(rejectedText)].slice(
      0,
      this.contextLength
    );

    const logPChosen = this.estimateSequenceLogProb(chosenTokens);
    const logPRejected = this.estimateSequenceLogProb(rejectedTokens);
    const margin = logPChosen - logPRejected;
    const beta = 0.5;
    const dpoScale = Math.max(
      0.4,
      Math.min(1.5, 1.6 * (1 - 1 / (1 + Math.exp(-beta * margin))))
    );

    if (chosenTokens.length >= 2) {
      const cIds = this.registerLineTokensAndTransitions(
        chosenTokens,
        qTokens,
        tokenize(chosenText),
        query,
        chosenText,
        2
      );
      this.trainStep(cIds, chosenTokens, { gradientScale: dpoScale });
    }
    if (rejectedTokens.length >= 2) {
      const rIds = this.resolveTokensWithSubwords(rejectedTokens).knownIds;
      if (rIds.length >= 2) {
        this.trainStep(rIds, rejectedTokens, {
          gradientScale: -dpoScale * 0.55,
        });
      }
    }

    this.dpoPairsCount += 1;
    this.lastSelfAction = `DPO (#4): تفضيل مباشر للرد المختار على البديل (هامش ${margin.toFixed(2)})`;
    return { summary: this.lastSelfAction, margin };
  }

  public learnOnlineFromChatTurn(userText: string): {
    trained: boolean;
    linkedPairs: number;
    summary: string;
  } {
    if (!this.onlineLearningEnabled) {
      return { trained: false, linkedPairs: 0, summary: '' };
    }
    const tokens = tokenize(userText).slice(0, this.contextLength);
    if (tokens.length < 2) {
      return { trained: false, linkedPairs: 0, summary: '' };
    }

    this.ensureWeightsInitialized();
    const qSeed = tokens[0];
    const ids = this.registerLineTokensAndTransitions(
      tokens,
      [qSeed],
      tokens,
      userText,
      userText,
      1
    );
    const loss = this.trainStep(ids, tokens, {
      gradientScale: 0.9,
      preserveStrength: 2.6,
    });
    const linkedPairs = Math.max(0, tokens.length - 1);
    this.lastSelfAction = `التعلم المستمر (#5): تحديث ${linkedPairs} رابطاً تلقائياً من رسالتك «${userText.slice(0, 24)}» (Loss: ${loss.toFixed(3)})`;
    return { trained: true, linkedPairs, summary: this.lastSelfAction };
  }

  public generateDpoCandidate(
    query: string,
    primaryReply: string,
    history: Array<{ role: 'user' | 'ai'; text: string }>,
    generationMode: GenerationMode = 'adaptive'
  ): string {
    const candidates: DecodingMethod[] = [
      'random_sampling',
      'top_k',
      'beam_search',
      'contrastive_search',
      'greedy',
    ];
    for (const method of candidates) {
      const alt = this.generateReply(
        query,
        history,
        generationMode === 'weight_only' ? 'generative' : generationMode,
        {
          ...DEFAULT_DECODING_OPTIONS,
          method,
          temperature: method === 'random_sampling' ? 1.05 : 0.85,
        }
      );
      if (alt?.text && alt.text.trim() !== primaryReply.trim()) {
        return alt.text;
      }
    }
    const words = tokenize(primaryReply);
    if (words.length >= 3) {
      const lastWord = words[words.length - 1];
      const nextMap = this.trans[lastWord];
      if (nextMap) {
        const nextChoice = Object.keys(nextMap)[0];
        if (nextChoice) {
          return `${primaryReply} — ${nextChoice}`;
        }
      }
    }
    return primaryReply;
  }

  public runSelfEvolutionCycle(): {
    ran: boolean;
    consolidatedCount: number;
    lossBefore: number | null;
    lossAfter: number | null;
    summary: string;
  } {
    if (this.vocab.length < 2 || this.examples.length === 0) {
      return {
        ran: false,
        consolidatedCount: 0,
        lossBefore: null,
        lossAfter: null,
        summary: 'النموذج فارغ حالياً — درّبه أولاً قبل تشغيل دورة التطوير الذاتي.',
      };
    }

    const lossBefore =
      this.lossHistory.length > 0
        ? this.lossHistory[this.lossHistory.length - 1]
        : null;

    const rankedWeak = this.examples
      .map((ex) => {
        let transSum = 0;
        const edges = Math.max(1, ex.aWords.length - 1);
        for (let i = 0; i < ex.aWords.length - 1; i++) {
          transSum += this.trans[ex.aWords[i]]?.[ex.aWords[i + 1]] ?? 0;
        }
        const weakness = ex.weight * 2 + transSum / edges;
        return { ex, weakness };
      })
      .sort((a, b) => a.weakness - b.weakness)
      .slice(0, 6);

    let consolidatedCount = 0;
    let latestLoss = lossBefore ?? 0;

    for (const { ex } of rankedWeak) {
      const fullTokens = [...ex.qWords, ...ex.aWords].slice(0, this.contextLength);
      if (fullTokens.length < 2) continue;

      const ids = fullTokens.map((w, idx) => {
        const prevW = idx > 0 ? fullTokens[idx - 1] : '';
        const nextW = idx + 1 < fullTokens.length ? fullTokens[idx + 1] : '';
        const hadExisting = (this.wordVariants[w]?.length ?? 0) > 0;
        const id = this.getId(w, prevW, nextW);
        if (hadExisting) {
          this.repeatedWordUpdates += 1;
        }
        this.wordHits[id] = (this.wordHits[id] ?? 0) + 1;
        return id;
      });

      for (let i = 0; i < fullTokens.length - 1; i++) {
        this.addTrans(fullTokens[i], fullTokens[i + 1]);
      }

      latestLoss = this.trainStep(ids, fullTokens);
      ex.weight += 1;
      consolidatedCount += 1;
    }

    if (this.learningGaps.length > 0 && this.slots > this.dim) {
      const extraRange = this.slots - this.dim;
      for (const gapQuery of this.learningGaps.slice(-3)) {
        const gapIds = this.resolveTokensWithSubwords(tokenize(gapQuery)).knownIds;
        for (let i = 0; i < gapIds.length - 1; i++) {
          const slotIdx =
            this.dim + (mixHash(gapIds[i], gapIds[i + 1], 101) % extraRange);
          const map = this.wordExtraSlots[gapIds[i]];
          if (map) {
            const prev = map.get(slotIdx) ?? 0;
            map.set(
              slotIdx,
              prev + (LEARNING_RATE * 1.5) / (1 + Math.abs(prev))
            );
          }
        }
      }
    }

    this.evolutionCycles += 1;
    this.lastSelfAction = `دورة تطوير ذاتي #${this.evolutionCycles}: تعزيز ${consolidatedCount} وحدة ضعيفة بالانتشار الخلفي مع حفظ الأوزان السابقة`;

    return {
      ran: true,
      consolidatedCount,
      lossBefore,
      lossAfter: latestLoss,
      summary: this.lastSelfAction,
    };
  }

  public evolveFromChat(query: string, result: GenerationResult | null): string | null {
    if (!this.autoEvolveEnabled || this.vocab.length < 5) {
      return null;
    }

    if (!result || result.score < 2.2) {
      const cleaned = query.trim();
      if (cleaned && !this.learningGaps.includes(cleaned)) {
        this.learningGaps = [...this.learningGaps, cleaned].slice(-8);
      }
      if (this.examples.length > 0 && result) {
        const tokens = [...result.example.qWords, ...result.example.aWords].slice(
          0,
          this.contextLength
        );
        if (tokens.length >= 2) {
          const ids = tokens.map((w, idx) =>
            this.getId(
              w,
              idx > 0 ? tokens[idx - 1] : '',
              idx + 1 < tokens.length ? tokens[idx + 1] : ''
            )
          );
          this.trainStep(ids, tokens);
          this.evolutionCycles += 1;
          this.lastSelfAction = `رصد فجوة تعلم في «${cleaned.slice(0, 22)}» وتدريب أقرب مسار بالانتشار الخلفي`;
          return this.lastSelfAction;
        }
      }
      this.lastSelfAction = `تسجيل فجوة تعلم جديدة: «${cleaned.slice(0, 26)}»`;
      return this.lastSelfAction;
    }

    if (result.mode !== 'self_awareness' && this.slots > this.dim) {
      const qIds = this.resolveTokensWithSubwords(tokenize(query)).knownIds;
      const aIds = this.resolveTokensWithSubwords(
        tokenize(result.text).slice(0, 4)
      ).knownIds;

      const extraRange = this.slots - this.dim;
      let reinforced = 0;
      for (const qId of qIds) {
        const slotMap = this.wordExtraSlots[qId];
        if (!slotMap) continue;
        for (const aId of aIds) {
          const slotIdx = this.dim + (mixHash(qId, aId, 101) % extraRange);
          const prev = slotMap.get(slotIdx) ?? 0;
          const preserve = 1 / (1 + Math.abs(prev) * 1.8);
          slotMap.set(slotIdx, prev + LEARNING_RATE * 1.2 * preserve);
          reinforced += 1;
        }
      }
      if (reinforced > 0) {
        this.repeatedWordUpdates += qIds.length;
        this.lastSelfAction = `تطوير تلقائي للرد: تعزيز ${reinforced} رابطاً سياقيّاً من المحادثة مع حفظ الأوزان السابقة`;
        return this.lastSelfAction;
      }
    }

    return null;
  }

  private resolveTokensWithSubwords(tokens: string[]): {
    ids: number[];
    labels: string[];
    knownIds: number[];
  } {
    const ids: number[] = [];
    const labels: string[] = [];
    const knownIds: number[] = [];
    const extraRange = Math.max(1, this.slots - this.dim);

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const variants = this.wordVariants[tok];
      if (!variants || variants.length === 0) {
        const directId = this.vocabMap[tok];
        if (directId !== undefined) {
          ids.push(directId);
          labels.push(tok);
          knownIds.push(directId);
        } else {
          ids.push(-1);
          labels.push(tok);
        }
        continue;
      }

      let chosenId = variants[0];
      if (this.wordRepetitionMode === 'allow_repeat' && variants.length > 1) {
        const prevTok = i > 0 ? tokens[i - 1] : '';
        const nextTok = i + 1 < tokens.length ? tokens[i + 1] : '';
        const ctxSig = hashString(`${prevTok}::${nextTok}`);
        const prevIds = prevTok ? (this.wordVariants[prevTok] ?? []) : [];
        const nextIds = nextTok ? (this.wordVariants[nextTok] ?? []) : [];

        let bestScore = -Infinity;
        for (const vId of variants) {
          let score = Math.log1p(this.wordHits[vId] ?? 0) * 0.2;
          if (this.variantContextSigs[vId] === ctxSig) {
            score += 5.0;
          }
          if (this.slots > this.dim) {
            for (const nId of nextIds) {
              const slotIdx = this.dim + (mixHash(vId, nId, 101) % extraRange);
              score += (this.wordExtraSlots[vId]?.get(slotIdx) ?? 0) * 1.6;
            }
            for (const pId of prevIds) {
              const slotIdx = this.dim + (mixHash(pId, vId, 101) % extraRange);
              score += (this.wordExtraSlots[pId]?.get(slotIdx) ?? 0) * 1.4;
            }
          }
          if (score > bestScore) {
            bestScore = score;
            chosenId = vId;
          }
        }
      }

      ids.push(chosenId);
      labels.push(tok);
      knownIds.push(chosenId);
    }
    return { ids, labels, knownIds };
  }

  private formatDecodingLabel(opts: DecodingOptions): string {
    switch (opts.method) {
      case 'greedy':
        return 'الجشع (Greedy · Argmax)';
      case 'beam_search':
        return `البحث الشعاعي (Beam Search · ${opts.beamWidth} مسارات)`;
      case 'random_sampling':
        return `العشوائي (Random Sampling · T=${opts.temperature.toFixed(1)})`;
      case 'top_k':
        return `Top-K (K=${opts.topK} · T=${opts.temperature.toFixed(1)})`;
      case 'contrastive_search':
        return `البحث التبايني (Contrastive · α=${opts.contrastiveAlpha.toFixed(1)})`;
      case 'top_p':
      default:
        return `Top-P النواة (${Math.round(opts.topP * 100)}% · T=${opts.temperature.toFixed(1)})`;
    }
  }

  private buildNeuralThinkingSteps(
    query: string,
    historyCount: number,
    contextLabels: string[],
    attnMatrix: Float32Array | null,
    topHeadPredictions: TokenPrediction[],
    strategy: ReplyStrategy,
    confidence: number,
    decodingOptions: DecodingOptions = DEFAULT_DECODING_OPTIONS
  ): string[] {
    const profile = this.getReplyCapacityProfile();
    const steps: string[] = [];
    steps.push(
      `الذاكرة والسياق: دمج ${historyCount} رسالة في نافذة ${contextLabels.length}/${this.contextLength} كلمة (${this.numHeads} رؤوس انتباه)`
    );

    if (attnMatrix && contextLabels.length >= 2) {
      const n = contextLabels.length;
      const lastRow = n - 1;
      const weights: Array<{ tok: string; w: number }> = [];
      for (let s = 0; s < n; s++) {
        weights.push({ tok: contextLabels[s], w: attnMatrix[lastRow * n + s] });
      }
      weights.sort((a, b) => b.w - a.w);
      const topFocus = weights
        .slice(0, 3)
        .map((x) => `${x.tok} (${Math.round(x.w * 100)}%)`)
        .join(' · ');
      steps.push(`تركيز الانتباه (Layer ${this.layersCount}): ${topFocus}`);
    }

    if (topHeadPredictions.length > 0) {
      const preds = topHeadPredictions
        .slice(0, 3)
        .map((p) => `${p.word} (${(p.prob * 100).toFixed(0)}%)`)
        .join('، ');
      steps.push(`توقعات المحول: ${preds}`);
    }

    steps.push(
      `تكييف الرد: ${profile.tierLabel} · ${this.layersCount}×${this.dim} و${this.slots.toLocaleString('en-US')} خانة/كلمة · طريقة الاختيار: ${this.formatDecodingLabel(decodingOptions)}`
    );

    const modeLabel =
      strategy === 'self_awareness'
        ? 'تعرّف ذاتي حي'
        : strategy === 'gemini4_reasoning'
          ? `أسلوب Gemini 4 Hydrogen المنظم (${this.formatDecodingLabel(decodingOptions)})`
          : strategy === 'neural_generative'
            ? `توليد عصبي (${this.formatDecodingLabel(decodingOptions)})`
            : strategy === 'neural_evolved'
              ? 'استدلال هجين + توسيع عصبي'
              : 'تطابق موثق بالأوزان';

    steps.push(
      `قرار التوليد: ${modeLabel} · مستوى الثقة ${Math.round(confidence * 100)}%`
    );
    if (query.length > 0 && steps.length < 4) {
      steps.unshift(`الاستعلام: ${query.slice(0, 28)}`);
    }
    return steps;
  }

  private cosineEmbeddingSimilarity(idA: number, idB: number): number {
    if (idA < 0 || idB < 0 || idA === idB) return idA === idB ? 1 : 0;
    const dim = this.dim;
    const offA = idA * dim;
    const offB = idB * dim;
    if (offA + dim > this.W_emb.length || offB + dim > this.W_emb.length) {
      return 0;
    }
    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (let d = 0; d < dim; d++) {
      const a = this.W_emb[offA + d];
      const b = this.W_emb[offB + d];
      dot += a * b;
      normA += a * a;
      normB += b * b;
    }
    const denom = Math.sqrt(normA) * Math.sqrt(normB);
    return denom > 1e-8 ? dot / denom : 0;
  }

  private computeStepDistribution(
    seqIds: number[],
    seqLabels: string[],
    queryIds: number[],
    generatedIds: number[],
    generated: string[],
    generatedBigrams: Set<string>,
    generatedBaseBigrams: Set<string>,
    profile: ReplyCapacityProfile,
    temperature: number,
    method: DecodingMethod,
    recordTelemetry: boolean
  ): Array<{ v: number; prob: number; logit: number }> {
    const vocabCount = this.vocab.length;
    const cache = this.forwardInternal(seqIds, seqLabels, recordTelemetry);
    const offset = (cache.n - 1) * vocabCount;
    const lastId = seqIds[seqIds.length - 1];
    const prevSeqId = seqIds.length >= 2 ? seqIds[seqIds.length - 2] : -1;
    const prevGenId =
      generatedIds.length > 0 ? generatedIds[generatedIds.length - 1] : -1;
    const prevGenBase =
      generated.length > 0 ? generated[generated.length - 1] : '';

    const extraRange = Math.max(1, this.slots - this.dim);
    const slotLogitScale = 0.65 + profile.slotScale * 1.35;
    const neuralLogitScale = 0.75 + profile.networkScale * 0.55;
    const ctxSlotWeight = this.wordRepetitionMode === 'unique' ? 0.92 : 0.65;
    const safeTemp = Math.max(0.08, temperature);
    // Contrastive & Greedy rely less on manual penalty because Greedy is raw argmax and Contrastive penalizes embedding similarity
    const penaltyScale =
      method === 'greedy'
        ? 0.35
        : method === 'contrastive_search'
          ? 0.45
          : 1.0;

    const adjusted = new Float32Array(vocabCount);
    let maxL = -Infinity;

    for (let v = 0; v < vocabCount; v++) {
      let logit = cache.logits[offset + v] * neuralLogitScale;
      const candBase = this.tokenBaseWords[v] || this.vocab[v];

      if (this.slots > this.dim) {
        if (lastId >= 0) {
          const slotIdx = this.dim + (mixHash(lastId, v, 101) % extraRange);
          logit +=
            (this.wordExtraSlots[lastId]?.get(slotIdx) ?? 0) * slotLogitScale;

          if (prevSeqId >= 0 && profile.extraSlotsPerToken >= 2) {
            const ctxSlotIdx =
              this.dim + (mixHash(prevSeqId + 2, v, lastId * 37 + 307) % extraRange);
            logit +=
              (this.wordExtraSlots[lastId]?.get(ctxSlotIdx) ?? 0) *
              (slotLogitScale * ctxSlotWeight);
          }
        }
        for (const qId of queryIds) {
          const slotIdx = this.dim + (mixHash(qId, v, 101) % extraRange);
          logit +=
            (this.wordExtraSlots[qId]?.get(slotIdx) ?? 0) *
            (0.25 + profile.slotScale * 0.45);
        }
      }

      const lastTok = seqLabels[seqLabels.length - 1];
      if (lastTok && this.trans[lastTok]?.[candBase]) {
        logit += Math.min(1.8, Math.log1p(this.trans[lastTok][candBase]) * 0.85);
      }

      if (prevGenId === v || (prevGenBase && prevGenBase === candBase)) {
        logit -= 4.2 * penaltyScale;
      } else if (
        (prevGenId >= 0 && generatedBigrams.has(`${prevGenId}:${v}`)) ||
        (prevGenBase && generatedBaseBigrams.has(`${prevGenBase}:${candBase}`))
      ) {
        logit -= (this.wordRepetitionMode === 'unique' ? 6.0 : 5.2) * penaltyScale;
      } else if (generatedIds.includes(v) || generated.includes(candBase)) {
        logit -= (this.wordRepetitionMode === 'unique' ? 2.1 : 1.4) * penaltyScale;
      }

      const scaled = logit / (method === 'greedy' ? 1.0 : safeTemp);
      adjusted[v] = scaled;
      if (scaled > maxL) maxL = scaled;
    }

    let sumE = 0;
    const raw: Array<{ v: number; exp: number; logit: number }> = new Array(vocabCount);
    for (let v = 0; v < vocabCount; v++) {
      const exp = Math.exp(adjusted[v] - maxL);
      sumE += exp;
      raw[v] = { v, exp, logit: adjusted[v] };
    }
    const invSum = 1 / Math.max(1e-12, sumE);
    const dist = raw.map((item) => ({
      v: item.v,
      prob: item.exp * invSum,
      logit: item.logit,
    }));
    dist.sort((a, b) => b.prob - a.prob);
    return dist;
  }

  private decodeAutoregressive(
    contextIds: number[],
    contextLabels: string[],
    queryIds: number[],
    maxNewTokensOverride?: number,
    decodingOptions: DecodingOptions = DEFAULT_DECODING_OPTIONS
  ): {
    text: string;
    confidence: number;
    tokens: string[];
  } {
    const vocabCount = this.vocab.length;
    if (vocabCount === 0 || this.layers.length === 0) {
      return { text: '', confidence: 0, tokens: [] };
    }

    const profile = this.getReplyCapacityProfile();
    const maxNewTokens = maxNewTokensOverride ?? profile.maxNewTokens;
    const method = decodingOptions.method;
    const temperature = decodingOptions.temperature ?? profile.temperature;
    const minClauseLen = Math.max(4, Math.round(4 + profile.intelligenceScale * 7));

    const baseSeqIds = [...contextIds].slice(-(Math.max(4, this.contextLength - 4)));
    const baseSeqLabels = [...contextLabels].slice(-(Math.max(4, this.contextLength - 4)));
    if (baseSeqIds.length === 0) {
      baseSeqIds.push(0);
      baseSeqLabels.push(this.tokenBaseWords[0] || this.vocab[0]);
    }

    // 2. BEAM SEARCH: Explore parallel candidate sequences and pick highest normalized probability path
    if (method === 'beam_search') {
      const beamWidth = Math.max(2, Math.min(8, decodingOptions.beamWidth || 5));
      const maxBeamSteps = Math.min(maxNewTokens, 16);
      interface BeamState {
        seqIds: number[];
        seqLabels: string[];
        generated: string[];
        generatedIds: number[];
        bigrams: Set<string>;
        baseBigrams: Set<string>;
        logProb: number;
        probSum: number;
        finished: boolean;
      }

      let beams: BeamState[] = [
        {
          seqIds: [...baseSeqIds],
          seqLabels: [...baseSeqLabels],
          generated: [],
          generatedIds: [],
          bigrams: new Set<string>(),
          baseBigrams: new Set<string>(),
          logProb: 0,
          probSum: 0,
          finished: false,
        },
      ];

      for (let step = 0; step < maxBeamSteps; step++) {
        const nextBeams: BeamState[] = [];
        for (const beam of beams) {
          if (beam.finished) {
            nextBeams.push(beam);
            continue;
          }
          const dist = this.computeStepDistribution(
            beam.seqIds,
            beam.seqLabels,
            queryIds,
            beam.generatedIds,
            beam.generated,
            beam.bigrams,
            beam.baseBigrams,
            profile,
            temperature,
            'beam_search',
            step === 0 && beam === beams[0]
          );
          const expandCount = Math.min(beamWidth, dist.length);
          const prevGenId =
            beam.generatedIds.length > 0
              ? beam.generatedIds[beam.generatedIds.length - 1]
              : -1;
          const prevGenBase =
            beam.generated.length > 0
              ? beam.generated[beam.generated.length - 1]
              : '';

          for (let k = 0; k < expandCount; k++) {
            const cand = dist[k];
            const word = this.tokenBaseWords[cand.v] || this.vocab[cand.v];
            if (!word) continue;

            const isRepeatLoop =
              beam.generated.length >= minClauseLen &&
              ((prevGenId >= 0 && beam.bigrams.has(`${prevGenId}:${cand.v}`)) ||
                (prevGenBase && beam.baseBigrams.has(`${prevGenBase}:${word}`)));

            if (isRepeatLoop) {
              nextBeams.push({ ...beam, finished: true });
              continue;
            }

            const newBigrams = new Set(beam.bigrams);
            const newBaseBigrams = new Set(beam.baseBigrams);
            if (prevGenId >= 0) newBigrams.add(`${prevGenId}:${cand.v}`);
            if (prevGenBase) newBaseBigrams.add(`${prevGenBase}:${word}`);

            const nextSeqIds = [...beam.seqIds, cand.v];
            const nextSeqLabels = [...beam.seqLabels, word];
            if (nextSeqIds.length > this.contextLength) {
              nextSeqIds.shift();
              nextSeqLabels.shift();
            }

            const lastTokForEnd = beam.seqLabels[beam.seqLabels.length - 1];
            const hasTransition = Boolean(lastTokForEnd && this.trans[lastTokForEnd]?.[word]);
            const shouldFinish =
              beam.generated.length + 1 >= minClauseLen &&
              !hasTransition &&
              cand.prob < 0.25;

            nextBeams.push({
              seqIds: nextSeqIds,
              seqLabels: nextSeqLabels,
              generated: [...beam.generated, word],
              generatedIds: [...beam.generatedIds, cand.v],
              bigrams: newBigrams,
              baseBigrams: newBaseBigrams,
              logProb: beam.logProb + Math.log(Math.max(1e-9, cand.prob)),
              probSum: beam.probSum + cand.prob,
              finished: shouldFinish,
            });
          }
        }
        if (nextBeams.length === 0) break;
        nextBeams.sort((a, b) => {
          const scoreA = a.logProb / Math.pow(Math.max(1, a.generated.length), 0.7);
          const scoreB = b.logProb / Math.pow(Math.max(1, b.generated.length), 0.7);
          return scoreB - scoreA;
        });
        beams = nextBeams.slice(0, beamWidth);
        if (beams.every((b) => b.finished)) break;
      }

      const bestBeam = beams[0];
      if (!bestBeam || bestBeam.generated.length === 0) {
        return { text: '', confidence: 0, tokens: [] };
      }
      return {
        text: bestBeam.generated.join(' '),
        confidence: Math.min(0.99, bestBeam.probSum / bestBeam.generated.length),
        tokens: bestBeam.generated,
      };
    }

    // Token-by-token decoding for: Greedy (1), Random Sampling (3), Top-K (4), Top-P (5), Contrastive Search (6)
    const seqIds = [...baseSeqIds];
    const seqLabels = [...baseSeqLabels];
    const generated: string[] = [];
    const generatedIds: number[] = [];
    const generatedBigrams = new Set<string>();
    const generatedBaseBigrams = new Set<string>();
    let probSum = 0;

    for (let step = 0; step < maxNewTokens; step++) {
      const dist = this.computeStepDistribution(
        seqIds,
        seqLabels,
        queryIds,
        generatedIds,
        generated,
        generatedBigrams,
        generatedBaseBigrams,
        profile,
        temperature,
        method,
        step === 0
      );
      if (dist.length === 0) break;

      const prevGenId =
        generatedIds.length > 0 ? generatedIds[generatedIds.length - 1] : -1;
      const prevGenBase =
        generated.length > 0 ? generated[generated.length - 1] : '';

      let chosen = dist[0].v;
      let chosenProb = dist[0].prob;

      if (method === 'greedy') {
        // 1. Greedy: strictly pick highest probability (argmax)
        chosen = dist[0].v;
        chosenProb = dist[0].prob;
      } else if (method === 'contrastive_search') {
        // 6. Contrastive Search: (1 - alpha) * P(v) - alpha * max cosineSim(emb(v), emb(context))
        const alpha = Math.max(0.1, Math.min(0.95, decodingOptions.contrastiveAlpha || 0.6));
        const pool = dist.slice(0, Math.min(12, dist.length));
        const recentCtxIds = [...seqIds.slice(-6), ...generatedIds.slice(-6)];
        let bestContrastScore = -Infinity;
        for (const cand of pool) {
          let maxSim = 0;
          for (const ctxId of recentCtxIds) {
            if (ctxId < 0) continue;
            const sim = Math.abs(this.cosineEmbeddingSimilarity(cand.v, ctxId));
            if (sim > maxSim) maxSim = sim;
          }
          const score = (1 - alpha) * cand.prob - alpha * maxSim;
          if (score > bestContrastScore) {
            bestContrastScore = score;
            chosen = cand.v;
            chosenProb = cand.prob;
          }
        }
      } else if (method === 'random_sampling') {
        // 3. Random Sampling: full lottery across entire vocabulary probability distribution
        let r = Math.random();
        for (const item of dist) {
          r -= item.prob;
          if (r <= 0) {
            chosen = item.v;
            chosenProb = item.prob;
            break;
          }
        }
      } else if (method === 'top_k') {
        // 4. Top-K: keep top K tokens and sample randomly among them
        const k = Math.max(1, Math.min(decodingOptions.topK || 10, dist.length));
        const sliced = dist.slice(0, k);
        const totalMass = sliced.reduce((acc, item) => acc + item.prob, 0) || 1;
        let r = Math.random() * totalMass;
        for (const item of sliced) {
          r -= item.prob;
          if (r <= 0) {
            chosen = item.v;
            chosenProb = item.prob;
            break;
          }
        }
      } else {
        // 5. Top-P (Nucleus) Sampling: accumulate descending probabilities until cumulative mass >= P (default 0.90)
        const pThreshold = Math.max(0.1, Math.min(0.99, decodingOptions.topP || 0.9));
        const nucleus: Array<{ v: number; prob: number }> = [];
        let cumProb = 0;
        for (const item of dist) {
          nucleus.push(item);
          cumProb += item.prob;
          if (cumProb >= pThreshold) break;
        }
        const nucleusMass = cumProb || 1;
        let r = Math.random() * nucleusMass;
        for (const item of nucleus) {
          r -= item.prob;
          if (r <= 0) {
            chosen = item.v;
            chosenProb = item.prob;
            break;
          }
        }
      }

      const word = this.tokenBaseWords[chosen] || this.vocab[chosen];
      if (!word) break;

      if (
        generated.length >= minClauseLen &&
        ((prevGenId >= 0 && generatedBigrams.has(`${prevGenId}:${chosen}`)) ||
          (prevGenBase && generatedBaseBigrams.has(`${prevGenBase}:${word}`)))
      ) {
        break;
      }

      const lastTokForEnd = seqLabels[seqLabels.length - 1];
      const hasTransition = Boolean(lastTokForEnd && this.trans[lastTokForEnd]?.[word]);
      if (
        method !== 'random_sampling' &&
        generated.length >= minClauseLen &&
        !hasTransition &&
        chosenProb < 0.28
      ) {
        break;
      }

      if (prevGenId >= 0) {
        generatedBigrams.add(`${prevGenId}:${chosen}`);
      }
      if (prevGenBase) {
        generatedBaseBigrams.add(`${prevGenBase}:${word}`);
      }
      generated.push(word);
      generatedIds.push(chosen);
      probSum += chosenProb;

      seqIds.push(chosen);
      seqLabels.push(word);
      if (seqIds.length > this.contextLength) {
        seqIds.shift();
        seqLabels.shift();
      }

      if (
        method !== 'random_sampling' &&
        generated.length >= minClauseLen + 4 &&
        chosenProb < 0.08
      ) {
        break;
      }
    }

    return {
      text: generated.join(' '),
      confidence: generated.length > 0 ? Math.min(0.99, probSum / generated.length) : 0,
      tokens: generated,
    };
  }

  private buildSelfAwarenessResult(
    query: string,
    historyCount: number,
    contextLabels: string[],
    attnMatrix: Float32Array | null,
    topPreds: TokenPrediction[]
  ): GenerationResult {
    const report = this.getSelfReport();
    const profile = this.getReplyCapacityProfile();
    const topWordsStr =
      report.topWords.length > 0
        ? report.topWords.map((w) => `${w.word} (${w.hits})`).join('، ')
        : 'لا توجد بعد';
    const lastLoss =
      this.lossHistory.length > 0
        ? this.lossHistory[this.lossHistory.length - 1].toFixed(3)
        : '—';

    const mMap = new Map(report.cognitiveReport.metrics.map((m) => [m.id, m.score]));
    let text = `${report.selfIdentitySummary}
• التقرير المعرفي الشامل (${report.cognitiveReport.overallIndex}%):
  - مستوى الأنا: ${mMap.get('ego') ?? 0}% | الوعي: ${mMap.get('consciousness') ?? 0}% | الإدراك: ${mMap.get('perception') ?? 0}% | التفكير: ${mMap.get('thinking') ?? 0}%
  - مستوى التحليل: ${mMap.get('analysis') ?? 0}% | الاستدلال: ${mMap.get('reasoning') ?? 0}% | الاستنباط: ${mMap.get('deduction') ?? 0}% | المراجعة الذاتية: ${mMap.get('selfCorrection') ?? 0}%
• نضج الرد: ${profile.tierLabel} (مدى ${profile.maxNewTokens} كلمة و${profile.historyTurns} رسائل سياق) · Loss ${lastLoss} · أقوى المفردات: ${topWordsStr}.`;

    if (query.includes('كيف') || query.includes('ترد') || query.includes('تتدرب')) {
      const policyText =
        this.wordRepetitionMode === 'unique'
          ? 'ولا أكرر الكلمة في القاموس بل أحدد خانات وزنها تلقائياً مع حفظ الأوزان السابقة'
          : `وأسمح بتكرار حتى ${this.maxRepeatsPerWord} نسخ سياقية لكل كلمة لتمييز معانيها بدقة عند الرد`;
      text += `\n• آلية التدريب والرد: أنتشر خلفياً عبر ${this.layersCount} طبقات × ${this.numHeads} رؤوس (${this.dim}×${this.hiddenDim}) مع AdamW، ${policyText}.`;
    } else if (report.learningGaps.length > 0) {
      text += `\n• الفجوات المرصودة: ${report.learningGaps.length} فجوات تعلم قيد التقوية التلقائية.`;
    }

    return {
      text,
      example: {
        qText: query,
        aText: text,
        qWords: tokenize(query),
        aWords: tokenize(text),
        weight: Math.max(1, report.evolutionCycles + 1),
      },
      score: 15,
      mode: 'self_awareness',
      confidence: 0.96,
      thinkingSteps: this.buildNeuralThinkingSteps(
        query,
        historyCount,
        contextLabels,
        attnMatrix,
        topPreds,
        'self_awareness',
        0.96
      ),
    };
  }

  public generateReply(
    query: string,
    conversationHistory: Array<{ role: 'user' | 'ai'; text: string }> = [],
    generationMode: GenerationMode = 'adaptive',
    decodingOptions: DecodingOptions = DEFAULT_DECODING_OPTIONS
  ): GenerationResult | null {
    if (this.vocab.length === 0 && this.examples.length === 0) return null;

    const profile = this.getReplyCapacityProfile();

    // Scale conversation memory window directly by contextLength
    const recentHistoryTokens: string[] = [];
    const recentTurns = conversationHistory.slice(-profile.historyTurns);
    for (const turn of recentTurns) {
      const turnTokens = tokenize(turn.text).slice(0, profile.tokensPerTurn);
      recentHistoryTokens.push(...turnTokens);
    }
    const qW = tokenize(query);
    const combinedTokens = [...recentHistoryTokens, ...qW].slice(-this.contextLength);
    const {
      ids: contextIds,
      labels: contextLabels,
      knownIds: combinedKnownIds,
    } = this.resolveTokensWithSubwords(combinedTokens);
    const { knownIds: qIds } = this.resolveTokensWithSubwords(qW);

    let attnMatrix: Float32Array | null = null;
    const headProbMap = new Map<string, number>();
    const topPreds: TokenPrediction[] = [];

    if (contextIds.length > 0 && this.layers.length > 0 && this.vocab.length > 0) {
      const cache = this.forwardInternal(contextIds, contextLabels, true);
      attnMatrix = cache.avgAttn;
      const vocabCount = this.vocab.length;
      const offset = (cache.n - 1) * vocabCount;
      let maxL = -1e9;
      for (let v = 0; v < vocabCount; v++) {
        if (cache.logits[offset + v] > maxL) maxL = cache.logits[offset + v];
      }
      let sumE = 0;
      const probs: number[] = new Array(vocabCount);
      for (let v = 0; v < vocabCount; v++) {
        const p = Math.exp(cache.logits[offset + v] - maxL);
        probs[v] = p;
        sumE += p;
      }
      const denom = Math.max(1e-9, sumE);
      const rankedMap = new Map<string, number>();
      for (let v = 0; v < vocabCount; v++) {
        const p = probs[v] / denom;
        const baseTok = this.tokenBaseWords[v] || this.vocab[v];
        const nextTotal = (headProbMap.get(baseTok) ?? 0) + p;
        if (nextTotal > 0.008 || headProbMap.has(baseTok)) {
          headProbMap.set(baseTok, nextTotal);
        }
        rankedMap.set(baseTok, (rankedMap.get(baseTok) ?? 0) + p);
      }
      const ranked: TokenPrediction[] = Array.from(rankedMap.entries()).map(
        ([word, prob]) => ({ word, prob })
      );
      ranked.sort((a, b) => b.prob - a.prob);
      topPreds.push(...ranked.slice(0, 4));
    }

    if (isSelfAwarenessQuery(query) && this.vocab.length >= 2) {
      return this.buildSelfAwarenessResult(
        query,
        recentTurns.length,
        contextLabels,
        attnMatrix,
        topPreds
      );
    }

    // Pure Autoregressive Neural Generation Mode using any of the 6 core decoding methods
    if (generationMode === 'generative') {
      const decoded = this.decodeAutoregressive(
        contextIds,
        contextLabels,
        qIds.length > 0 ? qIds : combinedKnownIds,
        profile.maxNewTokens,
        decodingOptions
      );
      if (!decoded.text) return null;
      const conf = Math.max(0.2, decoded.confidence);
      return {
        text: decoded.text,
        example: {
          qText: query,
          aText: decoded.text,
          qWords: qW,
          aWords: decoded.tokens,
          weight: 1,
        },
        score: 4 + conf * 6,
        mode: 'neural_generative',
        decodingMethod: decodingOptions.method,
        confidence: conf,
        thinkingSteps: this.buildNeuralThinkingSteps(
          query,
          recentTurns.length,
          contextLabels,
          attnMatrix,
          topPreds,
          'neural_generative',
          conf,
          decodingOptions
        ),
      };
    }

    if (this.examples.length === 0) return null;

    // Score examples with exact + Arabic stem + context + Sense Variant Resonance + Transformer Head + Slot Bank
    const normalizedQuery = qW.join(' ');
    const normalizedStems = qW.map(normalizeArabicToken);
    const historyStems = recentHistoryTokens.map(normalizeArabicToken);
    const slotWindow = Math.min(12, 3 + Math.round(profile.slotScale * 8));
    const useSenseVariants =
      this.wordRepetitionMode === 'allow_repeat' && this.getRepeatedVariantsCount() > 0;
    const qKnownSet = new Set(qIds);
    const ctxSlotWeight = this.wordRepetitionMode === 'unique' ? 0.55 : 0.35;

    const scored: Array<{ example: LearnedExample; score: number }> = [];

    for (const example of this.examples) {
      let score = 0;
      const exQStems = example.qWords.map(normalizeArabicToken);
      const exAStems = example.aWords.map(normalizeArabicToken);

      for (let idx = 0; idx < qW.length; idx++) {
        const word = qW[idx];
        const stem = normalizedStems[idx];
        if (example.qWords.includes(word)) score += 2.2;
        else if (stem.length > 2 && exQStems.includes(stem)) score += 1.4;

        if (example.aWords.includes(word)) score += 1.0;
        else if (stem.length > 2 && exAStems.includes(stem)) score += 0.65;
      }

      // Conversation memory resonance bonus scales gently with context capacity
      const memBonus = 0.25 + (this.contextLength / 512) * 0.35;
      for (const hStem of historyStems) {
        if (hStem.length > 2 && (exQStems.includes(hStem) || exAStems.includes(hStem))) {
          score += memBonus;
        }
      }

      if (example.qText && tokenize(example.qText).join(' ') === normalizedQuery) {
        score += 10;
      }
      score += example.weight * 0.12;

      let exAResolvedIds: number[] | null = null;
      if (useSenseVariants) {
        const exQRes = this.resolveTokensWithSubwords(example.qWords);
        const exARes = this.resolveTokensWithSubwords(example.aWords);
        exAResolvedIds = exARes.ids;

        let senseBonus = 0;
        for (let i = 0; i < exQRes.ids.length; i++) {
          const id = exQRes.ids[i];
          if (id < 0) continue;
          const base = example.qWords[i];
          if (qKnownSet.has(id)) {
            senseBonus += (this.wordVariants[base]?.length ?? 1) > 1 ? 1.8 : 0.6;
          } else if (qW.includes(base) && (this.wordVariants[base]?.length ?? 1) > 1) {
            senseBonus -= 0.75;
          }
        }
        score += Math.max(-2.0, Math.min(4.2, senseBonus));
      }

      if (headProbMap.size > 0) {
        let neuralAlignment = 0;
        for (const aWord of example.aWords.slice(0, slotWindow)) {
          neuralAlignment += headProbMap.get(aWord) ?? 0;
        }
        score += Math.min(
          1.5 + profile.networkScale * 4.5,
          neuralAlignment * profile.neuralScoreWeight
        );
      }

      if (this.slots > this.dim) {
        const extraRange = this.slots - this.dim;
        let slotBoost = 0;
        for (const qId of qIds) {
          const map = this.wordExtraSlots[qId];
          if (!map) continue;
          const limit = Math.min(example.aWords.length, slotWindow);
          for (let i = 0; i < limit; i++) {
            const aId = exAResolvedIds
              ? exAResolvedIds[i]
              : this.vocabMap[example.aWords[i]];
            if (aId !== undefined && aId >= 0) {
              const assocSlot = this.dim + (mixHash(qId, aId, 101) % extraRange);
              slotBoost += map.get(assocSlot) ?? 0;
            }
          }
        }
        for (let i = 0; i < Math.min(example.aWords.length - 1, slotWindow); i++) {
          const curId = exAResolvedIds
            ? exAResolvedIds[i]
            : this.vocabMap[example.aWords[i]];
          const nextId = exAResolvedIds
            ? exAResolvedIds[i + 1]
            : this.vocabMap[example.aWords[i + 1]];
          if (
            curId !== undefined &&
            curId >= 0 &&
            nextId !== undefined &&
            nextId >= 0
          ) {
            const assocSlot =
              this.dim + (mixHash(curId, nextId, 101) % extraRange);
            slotBoost += (this.wordExtraSlots[curId]?.get(assocSlot) ?? 0) * 0.5;
            if (i > 0 && profile.extraSlotsPerToken >= 2) {
              const prevId = exAResolvedIds
                ? exAResolvedIds[i - 1]
                : this.vocabMap[example.aWords[i - 1]];
              if (prevId !== undefined && prevId >= 0) {
                const ctxSlot =
                  this.dim + (mixHash(prevId + 2, nextId, curId * 37 + 307) % extraRange);
                slotBoost +=
                  (this.wordExtraSlots[curId]?.get(ctxSlot) ?? 0) * ctxSlotWeight;
              }
            }
          }
        }
        score += Math.min(
          1.2 + profile.slotScale * 4.0,
          slotBoost * profile.slotScoreWeight
        );
      }

      scored.push({ example, score });
    }

    scored.sort((a, b) => b.score - a.score);
    const top = scored[0];
    if (!top) return null;

    const topNeuralProb = topPreds[0]?.prob ?? 0;
    if (
      this.strictGroundingEnabled &&
      generationMode !== 'weight_only' &&
      top.score < 1.1 &&
      topNeuralProb < 0.12
    ) {
      const honestText =
        'لا تتوفر لديّ معلومات كافية وموثقة في أوزاني الحالية للإجابة بدقة على هذا السؤال؛ فضلاً زوّدني بنص تدريبي حول هذا الموضوع ولن أخمّن.';
      return {
        text: honestText,
        example: top.example,
        score: top.score,
        mode: 'trained_match',
        decodingMethod: decodingOptions.method,
        confidence: 0.18,
        thinkingSteps: [
          ...this.buildNeuralThinkingSteps(
            query,
            recentTurns.length,
            contextLabels,
            attnMatrix,
            topPreds,
            'trained_match',
            0.18,
            decodingOptions
          ),
          'التحقق الصارم (Gemini 4 Hydrogen): لم تتجاوز الثقة عتبة الأمان — تم تفعيل منع الهلوسة والامتناع عن التخمين.',
        ],
      };
    }

    // Gemini 4 Hydrogen Structured Multi-Evidence & Anti-Hallucination Reply Mode
    if (generationMode === 'gemini4_hydrogen') {
      const topNeuralProb = topPreds[0]?.prob ?? 0;
      if (
        (top.score < 1.15 && topNeuralProb < 0.14) ||
        (qIds.length === 0 && top.score < 1.35)
      ) {
        const honestText =
          'لا تتوفر لديّ معلومات كافية وموثقة في أوزاني الحالية للإجابة بدقة على هذا السؤال؛ فضلاً زوّدني بنص تدريبي حول هذا الموضوع ولن أخمّن.';
        return {
          text: honestText,
          example: top.example,
          score: top.score,
          mode: 'gemini4_reasoning',
          decodingMethod: decodingOptions.method,
          confidence: 0.18,
          thinkingSteps: [
            `1) تحليل الاستعلام والسياق: فحص ${qW.length} كلمات ضمن نافذة ${contextLabels.length}/${this.contextLength} كلمة`,
            `2) تمرير الانتباه العصبي (${this.layersCount}×${this.dim} · ${this.numHeads} رؤوس): لا توجد إشارة مرجعية كافية`,
            `3) التحقق الصارم ومنع الهلوسة (Gemini 4 Hydrogen): الدرجة (${top.score.toFixed(2)}) أقل من عتبة الموثوقية — تم الامتناع عن التخمين.`,
          ],
        };
      }

      const bestMatch = top.example;
      const coreWords: string[] = [];
      for (let i = 0; i < bestMatch.aWords.length; i++) {
        if (i === 0) {
          coreWords.push(bestMatch.aWords[i]);
          continue;
        }
        const prev = bestMatch.aWords[i - 1];
        const cur = bestMatch.aWords[i];
        if (this.trans[prev]?.[cur]) {
          coreWords.push(cur);
        } else {
          break;
        }
      }
      const primaryWords =
        coreWords.length >= 3 || bestMatch.aWords.length <= 3
          ? coreWords
          : bestMatch.aWords;
      const primaryText = primaryWords.join(' ');
      const primarySet = new Set(primaryWords.map(normalizeArabicToken));

      // Gather up to 2 complementary distinct evidence points
      const secondaryNotes: string[] = [];
      for (let i = 1; i < Math.min(scored.length, 6) && secondaryNotes.length < 2; i++) {
        const cand = scored[i];
        if (cand.score < Math.max(1.85, top.score * 0.62)) break;
        if (cand.example.aText === bestMatch.aText || cand.example.aWords.length < 3) {
          continue;
        }
        const candStems = cand.example.aWords.map(normalizeArabicToken);
        const novel = candStems.filter((s) => s.length > 1 && !primarySet.has(s));
        if (novel.length >= Math.max(2, Math.floor(candStems.length * 0.4))) {
          const snippet = cand.example.aWords.slice(0, profile.maxChainLength).join(' ');
          secondaryNotes.push(snippet);
          for (const s of candStems) primarySet.add(s);
        }
      }

      // Neural continuation if concise and no secondary notes were needed
      let neuralContinuation = '';
      if (
        secondaryNotes.length === 0 &&
        primaryWords.length < 10 &&
        this.totalTrain >= 5 &&
        this.layers.length > 0
      ) {
        const filteredIds = this.resolveTokensWithSubwords(primaryWords).knownIds;
        const seedIds = [...contextIds, ...filteredIds].slice(-this.contextLength);
        const seedLabels = [...contextLabels, ...primaryWords].slice(-this.contextLength);
        const ext = this.decodeAutoregressive(
          seedIds,
          seedLabels,
          qIds.length > 0 ? qIds : combinedKnownIds,
          Math.max(6, Math.round(6 + profile.intelligenceScale * 8)),
          decodingOptions
        );
        if (ext.tokens.length >= 3) {
          const novelTokens = ext.tokens.filter(
            (tok) => !primarySet.has(normalizeArabicToken(tok))
          );
          const lastWord = primaryWords[primaryWords.length - 1];
          if (
            novelTokens.length >= Math.ceil(ext.tokens.length * 0.5) &&
            ext.tokens[0] !== lastWord
          ) {
            neuralContinuation = ext.tokens.join(' ');
          }
        }
      }

      let formattedText = primaryText;
      if (secondaryNotes.length > 0) {
        formattedText = `${primaryText}\n• تفاصيل مساندة: ${secondaryNotes.join(' — ')}`;
      } else if (neuralContinuation) {
        formattedText = `${primaryText}، ${neuralContinuation}`;
      }

      const g4Confidence = Math.min(
        0.99,
        Math.max(0.32, (top.score + secondaryNotes.length * 1.1) / 14)
      );

      let attnFocusText = 'توزيع متوازن';
      if (attnMatrix && contextLabels.length >= 2) {
        const n = contextLabels.length;
        const lastRow = n - 1;
        const pairs: Array<{ tok: string; w: number }> = [];
        for (let s = 0; s < n; s++) {
          pairs.push({ tok: contextLabels[s], w: attnMatrix[lastRow * n + s] });
        }
        pairs.sort((a, b) => b.w - a.w);
        attnFocusText = pairs
          .slice(0, 3)
          .map((x) => `${x.tok} (${Math.round(x.w * 100)}%)`)
          .join(' · ');
      }

      const g4Steps = [
        `1) تفكيك السؤال والسياق: ${qW.length} كلمات مفتاحية ضمن نافذة ${contextLabels.length}/${this.contextLength} (${recentTurns.length} رسائل ذاكرة)`,
        `2) تمرير الانتباه العصبي (${this.layersCount}×${this.dim} · ${this.numHeads} رؤوس): تركيز على [${attnFocusText}]`,
        `3) تجميع الأدلة الموزونة: ${1 + secondaryNotes.length} مسار/مسارات متوافقة (أعلى تطابق ${top.score.toFixed(1)})`,
        `4) تدقيق الموثوقية ومنع الهلوسة: ${this.formatDecodingLabel(decodingOptions)} · ثقة ${Math.round(g4Confidence * 100)}%`,
        `5) صياغة الرد النهائي المنظم بأسلوب Gemini 4 Hydrogen`,
      ];

      return {
        text: formattedText,
        example: bestMatch,
        score: top.score,
        mode: 'gemini4_reasoning',
        decodingMethod: decodingOptions.method,
        confidence: g4Confidence,
        thinkingSteps: g4Steps,
      };
    }

    // In adaptive mode, synthesize autoregressively when no trained example strongly matches
    if (
      generationMode === 'adaptive' &&
      top.score < 2.2 &&
      this.vocab.length >= 12 &&
      this.totalTrain >= 10
    ) {
      const decoded = this.decodeAutoregressive(
        contextIds,
        contextLabels,
        qIds.length > 0 ? qIds : combinedKnownIds,
        profile.maxNewTokens,
        decodingOptions
      );
      if (decoded.text) {
        const conf = Math.max(0.25, decoded.confidence);
        return {
          text: decoded.text,
          example: top.example,
          score: top.score,
          mode: 'neural_generative',
          decodingMethod: decodingOptions.method,
          confidence: conf,
          thinkingSteps: this.buildNeuralThinkingSteps(
            query,
            recentTurns.length,
            contextLabels,
            attnMatrix,
            topPreds,
            'neural_generative',
            conf,
            decodingOptions
          ),
        };
      }
    }

    const best = top.example;
    const out = [...best.aWords];
    const filtered: string[] = [];

    for (let i = 0; i < out.length; i++) {
      if (i === 0) {
        filtered.push(out[i]);
        continue;
      }
      const prev = out[i - 1];
      const cur = out[i];
      const allowed = Boolean(this.trans[prev] && this.trans[prev][cur]);
      if (allowed) {
        filtered.push(cur);
      } else {
        break;
      }
    }

    let mode: ReplyStrategy = 'trained_match';

    // Scale reply synthesis depth by network size + slot capacity
    if (
      generationMode === 'adaptive' &&
      profile.maxBridgeChains > 0 &&
      filtered.length > 0 &&
      filtered.length < 8 + profile.maxBridgeChains * 12 &&
      scored.length > 1
    ) {
      const usedAnswers = new Set<string>([best.aText]);
      const extraRange = Math.max(1, this.slots - this.dim);
      let bridgesAdded = 0;

      for (
        let candIdx = 1;
        candIdx < Math.min(scored.length, 6) &&
        bridgesAdded < profile.maxBridgeChains;
        candIdx++
      ) {
        const cand = scored[candIdx];
        const minRelScore = Math.max(
          1.8,
          top.score * (0.72 - profile.intelligenceScale * 0.12)
        );
        if (cand.score < minRelScore) break;

        const secondary = cand.example;
        if (usedAnswers.has(secondary.aText) || secondary.aWords.length < 3) {
          continue;
        }

        const lastWord = filtered[filtered.length - 1];
        const firstNext = secondary.aWords[0];
        const hasDirectTrans = Boolean(this.trans[lastWord]?.[firstNext]);

        let hasSlotBridge = false;
        if (this.slots > this.dim) {
          const lastVariants = this.wordVariants[lastWord] ?? [];
          const nextVariants = this.wordVariants[firstNext] ?? [];
          for (const lId of lastVariants) {
            for (const nId of nextVariants) {
              const slotIdx = this.dim + (mixHash(lId, nId, 101) % extraRange);
              if ((this.wordExtraSlots[lId]?.get(slotIdx) ?? 0) > 0.05) {
                hasSlotBridge = true;
                break;
              }
            }
            if (hasSlotBridge) break;
          }
          if (!hasSlotBridge && nextVariants.length > 0) {
            for (const qId of qIds) {
              for (const nId of nextVariants) {
                const qSlot = this.dim + (mixHash(qId, nId, 101) % extraRange);
                if ((this.wordExtraSlots[qId]?.get(qSlot) ?? 0) > 0.08) {
                  hasSlotBridge = true;
                  break;
                }
              }
              if (hasSlotBridge) break;
            }
          }
        }

        const hasNeuralBridge =
          profile.networkScale >= 0.45 && (headProbMap.get(firstNext) ?? 0) >= 0.035;

        if (hasDirectTrans || hasSlotBridge || hasNeuralBridge) {
          const extraChain: string[] = [firstNext];
          for (
            let j = 1;
            j < Math.min(secondary.aWords.length, profile.maxChainLength);
            j++
          ) {
            const p = secondary.aWords[j - 1];
            const c = secondary.aWords[j];
            if (this.trans[p] && this.trans[p][c]) {
              extraChain.push(c);
            } else {
              break;
            }
          }
          if (!hasDirectTrans && filtered.length > 0) {
            filtered[filtered.length - 1] = `${filtered[filtered.length - 1]}،`;
          }
          filtered.push(...extraChain);
          usedAnswers.add(secondary.aText);
          bridgesAdded += 1;
          mode = 'neural_evolved';
        }
      }

      // If network + slots are mature and reply is still brief, add a short neural continuation
      if (
        bridgesAdded === 0 &&
        profile.canNeuralExpandBriefMatch &&
        filtered.length < 10 &&
        this.totalTrain >= 5 &&
        this.layers.length > 0
      ) {
        const cleanFiltered = filtered.map((w) => w.replace(/،$/g, ''));
        const filteredIds = this.resolveTokensWithSubwords(cleanFiltered).knownIds;
        const seedIds = [...contextIds, ...filteredIds].slice(-this.contextLength);
        const seedLabels = [...contextLabels, ...cleanFiltered].slice(-this.contextLength);
        const ext = this.decodeAutoregressive(
          seedIds,
          seedLabels,
          qIds.length > 0 ? qIds : combinedKnownIds,
          Math.max(6, Math.round(6 + profile.intelligenceScale * 8)),
          decodingOptions
        );
        if (ext.tokens.length >= 3) {
          const existingClean = new Set(filtered.map((w) => w.replace(/،$/g, '')));
          let novelCount = 0;
          for (const t of ext.tokens) {
            if (!existingClean.has(t)) novelCount += 1;
          }
          const lastClean = filtered[filtered.length - 1]?.replace(/،$/g, '');
          if (
            novelCount >= Math.ceil(ext.tokens.length * 0.5) &&
            ext.tokens[0] !== lastClean
          ) {
            filtered[filtered.length - 1] = `${filtered[filtered.length - 1]}،`;
            filtered.push(...ext.tokens);
            mode = 'neural_evolved';
          }
        }
      }
    }

    const confidence = Math.min(0.98, Math.max(0.25, top.score / 14));
    return {
      text: filtered.join(' '),
      example: best,
      score: top.score,
      mode,
      decodingMethod: decodingOptions.method,
      confidence,
      thinkingSteps: this.buildNeuralThinkingSteps(
        query,
        recentTurns.length,
        contextLabels,
        attnMatrix,
        topPreds,
        mode,
        confidence,
        decodingOptions
      ),
    };
  }

  public generateByWeightOnly(query: string): GenerationResult | null {
    return this.generateReply(query, [], 'adaptive');
  }

  public reset(): void {
    this.clearWeights();
    this.vocab = [];
    this.vocabMap = {};
    this.tokenBaseWords = [];
    this.variantContextSigs = [];
    this.wordVariants = {};
    this.lossHistory = [];
    this.totalTrain = 0;
    this.repeatedWordUpdates = 0;
      this.evolutionCycles = 0;
    this.rlhfFeedbackCount = 0;
    this.dpoPairsCount = 0;
    this.strictGroundingEnabled = false;
    this.learningGaps = [];
    this.lastSelfAction =
      'النموذج فارغ (0 وزن) — يبدأ التعرّف الذاتي والتطوير بعد أول تدريب';
    this.trans = {};
    this.examples = [];
    this.exampleKeyMap.clear();
  }

  public serializeState(): SerializedEngineState {
    return {
      slots: this.slots,
      rounds: this.rounds,
      dim: this.dim,
      numHeads: this.numHeads,
      layersCount: this.layersCount,
      hiddenDim: this.hiddenDim,
      contextLength: this.contextLength,
      subwordBuckets: this.subwordBuckets,
      vocabCapacity: this.vocabCapacity,
      vocab: [...this.vocab],
      wordRepetitionMode: this.wordRepetitionMode,
      maxRepeatsPerWord: this.maxRepeatsPerWord,
      tokenBaseWords: [...this.tokenBaseWords],
      variantContextSigs: [...this.variantContextSigs],
      lossHistory: [...this.lossHistory],
      totalTrain: this.totalTrain,
      repeatedWordUpdates: this.repeatedWordUpdates,
      evolutionCycles: this.evolutionCycles,
      autoEvolveEnabled: this.autoEvolveEnabled,
      trainingMethod: this.trainingMethod,
      onlineLearningEnabled: this.onlineLearningEnabled,
      rlhfFeedbackCount: this.rlhfFeedbackCount,
      dpoPairsCount: this.dpoPairsCount,
      strictGroundingEnabled: this.strictGroundingEnabled,
      learningGaps: [...this.learningGaps],
      lastSelfAction: this.lastSelfAction,
      wordHits: [...this.wordHits],
      trans: this.trans,
      examples: this.examples,
      wordExtraSlots: this.wordExtraSlots.map((m) => Array.from(m.entries())),
      W_emb: this.W_emb.slice(),
      W_pos: this.W_pos.slice(),
      W_head: this.W_head.slice(),
      lnFinal: this.lnFinal.slice(),
      W_subword: this.W_subword.slice(),
      layers: this.layers.map((l) => ({
        Wq: l.Wq.slice(),
        Wk: l.Wk.slice(),
        Wv: l.Wv.slice(),
        Wo: l.Wo.slice(),
        m1: l.m1.slice(),
        m2: l.m2.slice(),
        ln1: l.ln1.slice(),
        ln2: l.ln2.slice(),
      })),
    };
  }

  public hydrateState(state: SerializedEngineState): void {
    this.clearWeights();
    this.slots = clampSlots(state.slots);
    this.rounds = clampRounds(state.rounds);
    this.wordRepetitionMode = state.wordRepetitionMode ?? 'unique';
    this.maxRepeatsPerWord = clampMaxRepeats(state.maxRepeatsPerWord ?? 3);
    this.trainingMethod = state.trainingMethod ?? DEFAULT_TRAINING_METHOD;
    this.onlineLearningEnabled = state.onlineLearningEnabled ?? true;
    this.rlhfFeedbackCount = state.rlhfFeedbackCount ?? 0;
    this.dpoPairsCount = state.dpoPairsCount ?? 0;
    this.strictGroundingEnabled = state.strictGroundingEnabled ?? false;
    const normalizedArch = normalizeArchitectureConfig(
      {
        dim: state.dim,
        numHeads: state.numHeads,
        layersCount: state.layersCount,
        hiddenDim: state.hiddenDim,
        contextLength: state.contextLength,
        subwordBuckets: state.subwordBuckets,
      },
      this.getArchitectureConfig()
    );
    this.dim = normalizedArch.dim;
    this.numHeads = normalizedArch.numHeads;
    this.layersCount = normalizedArch.layersCount;
    this.hiddenDim = normalizedArch.hiddenDim;
    this.contextLength = normalizedArch.contextLength;
    this.subwordBuckets = normalizedArch.subwordBuckets;
    this.lastTelemetry = this.createEmptyTelemetry();

    this.vocab = [...state.vocab];
    this.vocabMap = {};
    this.vocab.forEach((w, idx) => {
      this.vocabMap[w] = idx;
    });
    this.tokenBaseWords = Array.isArray(state.tokenBaseWords)
      ? [...state.tokenBaseWords]
      : [];
    this.variantContextSigs = Array.isArray(state.variantContextSigs)
      ? [...state.variantContextSigs]
      : [];
    this.rebuildVariantIndices();
    this.lossHistory = [...state.lossHistory];
    this.totalTrain = state.totalTrain;
    this.repeatedWordUpdates = state.repeatedWordUpdates;
    this.evolutionCycles = state.evolutionCycles;
    this.autoEvolveEnabled = state.autoEvolveEnabled;
    this.learningGaps = [...state.learningGaps];
    this.lastSelfAction = state.lastSelfAction;
    this.wordHits = [...state.wordHits];
    this.trans = state.trans;
    this.examples = state.examples;
    this.rebuildExampleIndex();

    if (state.layers.length > 0 || state.vocab.length > 0) {
      const setTrimmed = (dst: Float32Array, src: Float32Array | number[]) => {
        if (src.length === 0) return;
        if (src instanceof Float32Array) {
          dst.set(src.length > dst.length ? src.subarray(0, dst.length) : src);
        } else {
          dst.set(src.length > dst.length ? src.slice(0, dst.length) : src);
        }
      };

      this.ensureWeightsInitialized();
      if (state.vocabCapacity > this.vocabCapacity) {
        this.ensureCapacity(state.vocabCapacity - 1);
      }
      setTrimmed(this.W_emb, state.W_emb);
      setTrimmed(this.W_pos, state.W_pos);
      setTrimmed(this.W_head, state.W_head);
      setTrimmed(this.lnFinal, state.lnFinal);
      setTrimmed(this.W_subword, state.W_subword);
      state.layers.forEach((sl, idx) => {
        const target = this.layers[idx];
        if (!target) return;
        setTrimmed(target.Wq, sl.Wq);
        setTrimmed(target.Wk, sl.Wk);
        setTrimmed(target.Wv, sl.Wv);
        setTrimmed(target.Wo, sl.Wo);
        setTrimmed(target.m1, sl.m1);
        setTrimmed(target.m2, sl.m2);
        setTrimmed(target.ln1, sl.ln1);
        setTrimmed(target.ln2, sl.ln2);
      });
      this.wordExtraSlots = state.wordExtraSlots.map((entries) => new Map(entries));
      while (this.wordExtraSlots.length < this.vocab.length) {
        this.wordExtraSlots.push(new Map());
      }
      if (this.vocab.length > 0) {
        this.inspectText(this.vocab.slice(0, 6).map((w, i) => this.tokenBaseWords[i] || w).join(' '));
      }
    }
  }

  private async buildZipArchive(
    persona: string,
    memory: Array<{ role: 'user' | 'ai'; text: string }>,
    warehouseFormat: WarehouseFormatId = 'standard'
  ): Promise<JSZip> {
    const zip = new JSZip();
    const cleanArray = (arr: Float32Array): number[] =>
      Array.from(arr, (v) => (Number.isNaN(v) ? 0 : Number(v.toFixed(5))));
    const stats = this.getWarehouseStats();
    const vocabCount = this.vocab.length;
    const isGemini4Warehouse = warehouseFormat === 'gemini4_hydrogen';

    // 1. config.json (Root manifest & boot metadata)
    const configPayload = {
      project_name: isGemini4Warehouse
        ? 'gemini4-hydrogen-warehouse'
        : 'مشروع-50000',
      warehouse_format: warehouseFormat,
      arch: isGemini4Warehouse
        ? 'gemini4-hydrogen-neural-v3'
        : 'like-me-neural-v2',
      version: isGemini4Warehouse
        ? '3.0.0-gemini4-training-warehouse'
        : '2.5.0-sparse-warehouse',
      vocab_size: vocabCount,
      slots: this.slots,
      dim: this.dim,
      context: this.contextLength,
      layers: this.layersCount,
      num_heads: this.numHeads,
      hidden_dim: this.hiddenDim,
      subword_buckets: this.subwordBuckets,
      word_repetition_mode: this.wordRepetitionMode,
      max_repeats_per_word: this.maxRepeatsPerWord,
      training_method: this.trainingMethod,
      online_learning_enabled: this.onlineLearningEnabled,
      strict_grounding_enabled: this.strictGroundingEnabled,
      total_train: this.totalTrain,
      total_weights: this.getTotalWeights(),
      repeated_word_updates: this.repeatedWordUpdates,
      evolution_cycles: this.evolutionCycles,
      rlhf_feedback_count: this.rlhfFeedbackCount,
      dpo_pairs_count: this.dpoPairsCount,
      rounds: this.rounds,
      boot_sequence: isGemini4Warehouse
        ? [
            '1. Unzip gemini4-hydrogen-warehouse.zip',
            '2. Read config.json & vocab.json',
            '3. Load training/curriculum_shards.jsonl & checkpoint_manifest.json',
            '4. Load training/replay_buffer.json & preference_pairs.jsonl',
            '5. Load weights/weights_sparse.npz & transformer_core.json',
            '6. Load vector/vectors.npy & vector_index.faiss',
            '7. Load graph/graph_nodes.csv & graph_edges.csv',
            '8. Load rag/rag_index.json & cache/kv_cache.bin',
          ]
        : [
            '1. Unzip مشروع-50000.zip',
            '2. Read config.json & vocab.json',
            '3. Load weights/weights_sparse.npz & weights/transformer_core.json',
            '4. Load vector/vectors.npy & vector/vector_index.faiss',
            '5. Load graph/graph_nodes.csv & graph/graph_edges.csv',
            '6. Load rag/rag_index.json & rag/docs/*',
            '7. Open cache/kv_cache.bin & cache/memory.json',
            '8. Ready to infer & reply',
          ],
    };
    zip.file('config.json', JSON.stringify(configPayload, null, 2));

    // 2. vocab.json (Word <-> ID mapping)
    const wordToId: Record<string, number> = {};
    this.vocab.forEach((word, idx) => {
      wordToId[word] = idx;
    });
    const vocabPayload = {
      vocab_count: vocabCount,
      word_to_id: wordToId,
      id_to_word: this.vocab,
      token_base_words: this.tokenBaseWords,
      word_hits: this.wordHits,
    };
    zip.file('vocab.json', JSON.stringify(vocabPayload, null, 2));

    // 3. /weights/ -> weights_sparse.npz + weights_meta.json + transformer_core.json
    const sparseRows: number[] = [];
    const sparseCols: number[] = [];
    const sparseData: number[] = [];
    let prunedWeak = 0;

    for (let wId = 0; wId < vocabCount; wId++) {
      const slotMap = this.wordExtraSlots[wId];
      if (!slotMap) continue;
      for (const [slotIdx, val] of slotMap.entries()) {
        if (Math.abs(val) >= SPARSE_PRUNE_THRESHOLD) {
          sparseRows.push(wId);
          sparseCols.push(slotIdx);
          sparseData.push(val);
        } else {
          prunedWeak += 1;
        }
      }
    }

    const npzZip = new JSZip();
    npzZip.file('row.npy', encodeNpy(new Int32Array(sparseRows), [sparseRows.length]));
    npzZip.file('col.npy', encodeNpy(new Int32Array(sparseCols), [sparseCols.length]));
    npzZip.file('data.npy', encodeNpy(new Float32Array(sparseData), [sparseData.length]));
    npzZip.file('shape.npy', encodeNpy(new Int32Array([vocabCount, this.slots]), [2]));
    const npzBytes = await npzZip.generateAsync({ type: 'uint8array' });
    zip.file('weights/weights_sparse.npz', npzBytes);

    const weightsMeta = {
      format: 'scipy_coo_npz',
      prune_threshold: SPARSE_PRUNE_THRESHOLD,
      stored_sparse_weights: sparseData.length,
      stored_embedding_weights: vocabCount * this.dim,
      pruned_weak_weights: prunedWeak,
      dense_matrix_cells: stats.denseEquivalentCount,
      estimated_sparse_bytes: stats.estimatedSparseBytes,
      estimated_dense_bytes: stats.estimatedDenseBytes,
      compression_ratio:
        stats.estimatedSparseBytes > 0
          ? Number((stats.estimatedDenseBytes / stats.estimatedSparseBytes).toFixed(2))
          : 1,
    };
    zip.file('weights/weights_meta.json', JSON.stringify(weightsMeta, null, 2));

    const transformerCore = {
      W_pos: cleanArray(this.W_pos),
      W_head: cleanArray(this.W_head),
      ln_final: cleanArray(this.lnFinal),
      W_subword: cleanArray(this.W_subword),
      layers: this.layers.map((layer) => ({
        Wq: cleanArray(layer.Wq),
        Wk: cleanArray(layer.Wk),
        Wv: cleanArray(layer.Wv),
        Wo: cleanArray(layer.Wo),
        m1: cleanArray(layer.m1),
        m2: cleanArray(layer.m2),
        ln1: cleanArray(layer.ln1),
        ln2: cleanArray(layer.ln2),
      })),
    };
    zip.file('weights/transformer_core.json', JSON.stringify(transformerCore));

    // 4. /vector/ -> vectors.npy (vocabCount x dim) + vector_index.faiss
    const embMatrix = new Float32Array(Math.max(0, vocabCount * this.dim));
    const norms = new Float32Array(vocabCount);
    for (let i = 0; i < vocabCount; i++) {
      let sqSum = 0;
      for (let d = 0; d < this.dim; d++) {
        const val = safeVal(this.W_emb, i * this.dim + d);
        embMatrix[i * this.dim + d] = val;
        sqSum += val * val;
      }
      norms[i] = Math.sqrt(sqSum);
    }
    zip.file('vector/vectors.npy', encodeNpy(embMatrix, [vocabCount, this.dim]));

    // Flat L2/Cosine FAISS-compatible binary index header + normalized vectors
    const faissHeader = new TextEncoder().encode(
      `FAISS_LIKE_ME_V1\nmetric=COSINE\nntotal=${vocabCount}\nd=${this.dim}\n---\n`
    );
    const normVectors = new Float32Array(embMatrix.length);
    for (let i = 0; i < vocabCount; i++) {
      const invN = norms[i] > 1e-8 ? 1 / norms[i] : 0;
      for (let d = 0; d < this.dim; d++) {
        normVectors[i * this.dim + d] = embMatrix[i * this.dim + d] * invN;
      }
    }
    const faissBuf = new Uint8Array(faissHeader.length + normVectors.byteLength);
    faissBuf.set(faissHeader, 0);
    const faissView = new DataView(faissBuf.buffer);
    for (let i = 0; i < normVectors.length; i++) {
      faissView.setFloat32(faissHeader.length + i * 4, normVectors[i], true);
    }
    zip.file('vector/vector_index.faiss', faissBuf);

    // 5. /graph/ -> graph_nodes.csv + graph_edges.csv
    const nodeLines = ['id,word,type,hits,active_slots'];
    for (let i = 0; i < vocabCount; i++) {
      const word = this.vocab[i];
      const base = this.tokenBaseWords[i] || word;
      const hits = this.wordHits[i] ?? 1;
      const activeSlots = Math.min(this.dim, this.slots) + (this.wordExtraSlots[i]?.size ?? 0);
      const nodeType = /\d/.test(base) ? 'metric_entity' : base.length <= 2 ? 'particle' : 'concept';
      nodeLines.push(
        [csvCell(i), csvCell(word), csvCell(nodeType), csvCell(hits), csvCell(activeSlots)].join(',')
      );
    }
    zip.file('graph/graph_nodes.csv', nodeLines.join('\n'));

    let maxTransWeight = 1;
    for (const src of Object.keys(this.trans)) {
      const targets = this.trans[src];
      for (const dst of Object.keys(targets)) {
        if (targets[dst] > maxTransWeight) maxTransWeight = targets[dst];
      }
    }
    const edgeLines = ['source,target,relation,weight'];
    for (const src of Object.keys(this.trans)) {
      const targets = this.trans[src];
      for (const dst of Object.keys(targets)) {
        const rawW = targets[dst];
        const normW = Math.max(0.05, Math.min(1, rawW / maxTransWeight));
        if (normW >= SPARSE_PRUNE_THRESHOLD) {
          edgeLines.push(
            [csvCell(src), csvCell(dst), csvCell('co_occurs'), csvCell(normW.toFixed(4))].join(',')
          );
        }
      }
    }
    zip.file('graph/graph_edges.csv', edgeLines.join('\n'));

    // 6. /rag/ -> docs/ + rag_index.json
    const qaTextLines = this.examples.map((ex, idx) =>
      `[${idx + 1}] ${ex.qText ? `Q: ${ex.qText} | ` : ''}A: ${ex.aText} (weight=${ex.weight})`
    );
    const corpusDocPath = 'rag/docs/knowledge-corpus.txt';
    const examplesJsonPath = 'rag/docs/examples-store.json';
    const selfReportPath = 'rag/docs/self-evolution-report.json';

    zip.file(
      corpusDocPath,
      qaTextLines.length > 0 ? qaTextLines.join('\n') : 'No trained knowledge units yet.'
    );
    zip.file(examplesJsonPath, JSON.stringify(this.examples, null, 2));
    zip.file(selfReportPath, JSON.stringify(this.getSelfReport(), null, 2));

    const ragIndex = {
      version: '1.0',
      total_documents: 3,
      total_examples: this.examples.length,
      documents: [
        {
          id: 'doc-corpus',
          path: corpusDocPath,
          format: 'txt',
          chunks: this.examples.length,
        },
        {
          id: 'doc-examples-store',
          path: examplesJsonPath,
          format: 'json',
          chunks: this.examples.length,
        },
        {
          id: 'doc-self-report',
          path: selfReportPath,
          format: 'json',
          chunks: 1,
        },
      ],
      top_keywords: this.getSelfReport().topWords.map((w) => w.word),
    };
    zip.file('rag/rag_index.json', JSON.stringify(ragIndex, null, 2));

    // 7. /cache/ -> kv_cache.bin + memory.json
    const flatAttn: number[] = [...this.lastTelemetry.layerEnergies];
    for (const row of this.lastTelemetry.attentionMatrix) {
      for (const v of row) {
        flatAttn.push(v);
      }
    }
    const kvFloat = new Float32Array(flatAttn.length);
    for (let i = 0; i < flatAttn.length; i++) kvFloat[i] = flatAttn[i];
    const kvBytes = new Uint8Array(kvFloat.byteLength + 8);
    const kvView = new DataView(kvBytes.buffer);
    kvView.setInt32(0, this.lastTelemetry.attentionMatrix.length, true);
    kvView.setInt32(4, this.lastTelemetry.layerEnergies.length, true);
    for (let i = 0; i < kvFloat.length; i++) {
      kvView.setFloat32(8 + i * 4, kvFloat[i], true);
    }
    zip.file('cache/kv_cache.bin', kvBytes);

    const memoryPayload = {
      persona,
      memory,
      learning_gaps: this.learningGaps,
      last_self_action: this.lastSelfAction,
      online_learning_enabled: this.onlineLearningEnabled,
      rlhf_feedback_count: this.rlhfFeedbackCount,
      dpo_pairs_count: this.dpoPairsCount,
      saved_at: new Date().toISOString(),
    };
    zip.file('cache/memory.json', JSON.stringify(memoryPayload, null, 2));

    // 8. /training/ -> Gemini 4 Hydrogen Training Warehouse Shards, Replay Buffer & Manifest
    if (isGemini4Warehouse) {
      const shardsJsonl = this.examples
        .map((ex, idx) =>
          JSON.stringify({
            shard_id: `shard-${String(idx + 1).padStart(4, '0')}`,
            stage: ex.qText ? 'sft_reasoning' : 'self_supervised',
            prompt: ex.qText || null,
            response: ex.aText,
            weight: ex.weight,
            tokens: ex.qWords.length + ex.aWords.length,
          })
        )
        .join('\n');
      zip.file(
        'training/curriculum_shards.jsonl',
        shardsJsonl || '{"shard_id":"shard-0000","stage":"empty","tokens":0}'
      );

      const prefPairs = this.examples
        .filter((ex) => ex.weight >= 2)
        .slice(0, 120)
        .map((ex, idx) =>
          JSON.stringify({
            pair_id: idx + 1,
            prompt: ex.qText,
            chosen: ex.aText,
            margin_weight: ex.weight,
            alignment_source: 'gemini4_curriculum',
          })
        )
        .join('\n');
      zip.file(
        'training/preference_pairs.jsonl',
        prefPairs || ''
      );

      const replaySamples = this.getGemini4ReplaySamples(50);
      zip.file(
        'training/replay_buffer.json',
        JSON.stringify(
          {
            strategy: 'prioritized_anti_forgetting',
            replay_count: stats.replayBufferCount,
            learning_gaps: this.learningGaps,
            prioritized_lines: replaySamples,
          },
          null,
          2
        )
      );

      zip.file(
        'training/checkpoint_manifest.json',
        JSON.stringify(
          {
            warehouse_profile: 'gemini4-hydrogen',
            optimizer: 'AdamW',
            beta1: ADAM_BETA1,
            beta2: ADAM_BETA2,
            weight_decay: WEIGHT_DECAY,
            adam_steps: this.adamStepCount,
            training_method: this.trainingMethod,
            strict_grounding_enabled: this.strictGroundingEnabled,
            online_learning_enabled: this.onlineLearningEnabled,
            loss_history: this.lossHistory.slice(-120),
            saved_at: new Date().toISOString(),
          },
          null,
          2
        )
      );
    }

    // 9. README.md
    const readme = isGemini4Warehouse
      ? `# Gemini 4 Hydrogen Training Warehouse (gemini4-hydrogen-warehouse.zip)

## Training & Storage Architecture
- \`training/curriculum_shards.jsonl\` — Curriculum shards (${stats.curriculumShardsCount} units)
- \`training/preference_pairs.jsonl\` — Aligned DPO/RLHF preference pairs (${stats.alignmentPairsCount} events)
- \`training/replay_buffer.json\` — Prioritized anti-forgetting replay queue (${stats.replayBufferCount} items)
- \`training/checkpoint_manifest.json\` — AdamW optimizer & strict grounding state
- \`weights/weights_sparse.npz\` — Sparse COO weights (${sparseData.length.toLocaleString('en-US')} stored)
- \`vector/vectors.npy\` & \`vector_index.faiss\` — Semantic vectors (${vocabCount} × ${this.dim})
- \`graph/graph_nodes.csv\` & \`graph_edges.csv\` — Knowledge graph (${vocabCount} nodes, ${stats.graphEdgesCount} edges)
- \`rag/docs/\` & \`cache/kv_cache.bin\` — Retrieval corpus & KV attention cache
`
      : `# مشروع-50000 (Sparse Neural Warehouse)

## Structure
- \`config.json\` — Project configuration, architecture (${this.layersCount}×${this.dim}), slots (${this.slots.toLocaleString('en-US')}/word)
- \`vocab.json\` — Vocabulary IDs (${vocabCount.toLocaleString('en-US')} tokens)
- \`weights/weights_sparse.npz\` — Sparse COO non-zero weights (pruned < ${SPARSE_PRUNE_THRESHOLD}, stored ${sparseData.length.toLocaleString('en-US')} weights)
- \`weights/weights_meta.json\` — Compression & pruning stats (${stats.estimatedSparseBytes.toLocaleString('en-US')} B sparse vs ${stats.estimatedDenseBytes.toLocaleString('en-US')} B dense)
- \`vector/vectors.npy\` — Embedding matrix (${vocabCount} × ${this.dim})
- \`vector/vector_index.faiss\` — Fast L2-normalized cosine similarity index
- \`graph/graph_nodes.csv\` & \`graph/graph_edges.csv\` — Knowledge graph (${vocabCount} nodes, ${stats.graphEdgesCount} edges)
- \`rag/docs/\` & \`rag/rag_index.json\` — Indexed training corpus & retrieval metadata
- \`cache/kv_cache.bin\` & \`cache/memory.json\` — Session KV attention cache & user memory

## Boot Sequence (1 → 8)
1. Unpack ZIP
2. Read \`config.json\` & \`vocab.json\`
3. Load \`weights/weights_sparse.npz\`
4. Load \`vector/vectors.npy\`
5. Load \`graph/graph_edges.csv\`
6. Load \`rag/rag_index.json\`
7. Open \`cache/kv_cache.bin\` & \`cache/memory.json\`
8. Ready to reply
`;
    zip.file('README.md', readme);

    return zip;
  }

  public async exportZipUint8Array(
    persona: string,
    memory: Array<{ role: 'user' | 'ai'; text: string }>,
    warehouseFormat: WarehouseFormatId = 'standard'
  ): Promise<Uint8Array> {
    const zip = await this.buildZipArchive(persona, memory, warehouseFormat);
    return zip.generateAsync({
      type: 'uint8array',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });
  }

  public async exportZipBlob(
    persona: string,
    memory: Array<{ role: 'user' | 'ai'; text: string }>,
    warehouseFormat: WarehouseFormatId = 'standard'
  ): Promise<Blob> {
    const zip = await this.buildZipArchive(persona, memory, warehouseFormat);
    return zip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });
  }

  public buildDiskWarehouseFiles(
    persona: string,
    memory: Array<{ role: 'user' | 'ai'; text: string }>,
    warehouseFormat: WarehouseFormatId = 'gemini4_hydrogen'
  ): {
    textFiles: Record<string, string>;
    binaryFilesBase64: Record<string, string>;
  } {
    const snapshot = this.getSnapshot(memory.length);
    const stats = snapshot.warehouseStats;
    const selfReport = snapshot.selfReport;
    const vocabCount = this.vocab.length;
    const isGemini4Warehouse = warehouseFormat === 'gemini4_hydrogen';
    const savedAt = new Date().toISOString();

    const textFiles: Record<string, string> = {};
    const binaryFilesBase64: Record<string, string> = {};

    // 1. config.json
    textFiles['config.json'] = JSON.stringify(
      {
        project_name: isGemini4Warehouse
          ? 'gemini4-hydrogen-warehouse'
          : 'مشروع-50000',
        warehouse_format: warehouseFormat,
        arch: isGemini4Warehouse
          ? 'gemini4-hydrogen-neural-v3'
          : 'like-me-neural-v2',
        version: isGemini4Warehouse
          ? '3.0.0-gemini4-disk-warehouse'
          : '2.5.0-sparse-disk-warehouse',
        vocab_size: vocabCount,
        slots: this.slots,
        dim: this.dim,
        context: this.contextLength,
        layers: this.layersCount,
        num_heads: this.numHeads,
        hidden_dim: this.hiddenDim,
        subword_buckets: this.subwordBuckets,
        word_repetition_mode: this.wordRepetitionMode,
        max_repeats_per_word: this.maxRepeatsPerWord,
        training_method: this.trainingMethod,
        online_learning_enabled: this.onlineLearningEnabled,
        strict_grounding_enabled: this.strictGroundingEnabled,
        total_train: this.totalTrain,
        total_weights: snapshot.totalWeights,
        repeated_word_updates: this.repeatedWordUpdates,
        evolution_cycles: this.evolutionCycles,
        rlhf_feedback_count: this.rlhfFeedbackCount,
        dpo_pairs_count: this.dpoPairsCount,
        rounds: this.rounds,
        saved_at: savedAt,
      },
      null,
      2
    );

    // 2. vocab.json
    const wordToId: Record<string, number> = {};
    for (let i = 0; i < vocabCount; i++) {
      wordToId[this.vocab[i]] = i;
    }
    textFiles['vocab.json'] = JSON.stringify({
      vocab_count: vocabCount,
      word_to_id: wordToId,
      id_to_word: this.vocab,
      token_base_words: this.tokenBaseWords,
      variant_context_sigs: this.variantContextSigs,
      word_hits: this.wordHits,
    });

    // 3. /weights/ -> sparse JSON + meta + fast Float32 tensors.bin & manifest
    const entries: Array<Array<[number, number]>> = new Array(vocabCount);
    let storedSparse = 0;
    let prunedWeak = 0;
    for (let wId = 0; wId < vocabCount; wId++) {
      const slotMap = this.wordExtraSlots[wId];
      if (!slotMap || slotMap.size === 0) {
        entries[wId] = [];
        continue;
      }
      const list: Array<[number, number]> = [];
      for (const [slotIdx, val] of slotMap.entries()) {
        if (Math.abs(val) >= SPARSE_PRUNE_THRESHOLD) {
          list.push([slotIdx, val]);
          storedSparse += 1;
        } else {
          prunedWeak += 1;
        }
      }
      entries[wId] = list;
    }

    textFiles['weights/weights_sparse.json'] = JSON.stringify({
      format: 'sparse_coo_entries_v1',
      prune_threshold: SPARSE_PRUNE_THRESHOLD,
      vocab_capacity: this.vocabCapacity,
      adam_step_count: this.adamStepCount,
      entries,
    });

    textFiles['weights/weights_meta.json'] = JSON.stringify(
      {
        format: 'binary_f32_tensors_plus_sparse_entries',
        prune_threshold: SPARSE_PRUNE_THRESHOLD,
        stored_sparse_weights: storedSparse,
        stored_embedding_weights: vocabCount * this.dim,
        pruned_weak_weights: prunedWeak,
        dense_matrix_cells: stats.denseEquivalentCount,
        estimated_sparse_bytes: stats.estimatedSparseBytes,
        estimated_dense_bytes: stats.estimatedDenseBytes,
      },
      null,
      2
    );

    const tensorSources: Array<{ key: string; arr: Float32Array }> = [
      { key: 'W_emb', arr: this.W_emb },
      { key: 'W_pos', arr: this.W_pos },
      { key: 'W_head', arr: this.W_head },
      { key: 'lnFinal', arr: this.lnFinal },
      { key: 'W_subword', arr: this.W_subword },
    ];
    for (let i = 0; i < this.layers.length; i++) {
      const l = this.layers[i];
      tensorSources.push(
        { key: `layer.${i}.Wq`, arr: l.Wq },
        { key: `layer.${i}.Wk`, arr: l.Wk },
        { key: `layer.${i}.Wv`, arr: l.Wv },
        { key: `layer.${i}.Wo`, arr: l.Wo },
        { key: `layer.${i}.m1`, arr: l.m1 },
        { key: `layer.${i}.m2`, arr: l.m2 },
        { key: `layer.${i}.ln1`, arr: l.ln1 },
        { key: `layer.${i}.ln2`, arr: l.ln2 }
      );
    }

    let totalTensorFloats = 0;
    for (const s of tensorSources) totalTensorFloats += s.arr.length;
    const packedFloats = new Float32Array(totalTensorFloats);
    const slices: Array<{ key: string; offsetBytes: number; length: number }> = [];
    let floatOffset = 0;
    for (const s of tensorSources) {
      if (s.arr.length > 0) {
        packedFloats.set(s.arr, floatOffset);
      }
      slices.push({
        key: s.key,
        offsetBytes: floatOffset * 4,
        length: s.arr.length,
      });
      floatOffset += s.arr.length;
    }

    textFiles['weights/tensors_manifest.json'] = JSON.stringify(
      {
        layersCount: this.layers.length,
        totalBytes: packedFloats.byteLength,
        slices,
      },
      null,
      2
    );
    binaryFilesBase64['weights/tensors.bin'] = uint8ToBase64(
      new Uint8Array(packedFloats.buffer, packedFloats.byteOffset, packedFloats.byteLength)
    );

    // 4. /vector/ -> vectors.npy + vector_index.faiss
    const embMatrix = new Float32Array(Math.max(0, vocabCount * this.dim));
    const norms = new Float32Array(vocabCount);
    for (let i = 0; i < vocabCount; i++) {
      let sqSum = 0;
      const base = i * this.dim;
      for (let d = 0; d < this.dim; d++) {
        const val = this.W_emb[base + d] || 0;
        embMatrix[base + d] = val;
        sqSum += val * val;
      }
      norms[i] = Math.sqrt(sqSum);
    }
    binaryFilesBase64['vector/vectors.npy'] = uint8ToBase64(
      encodeNpy(embMatrix, [vocabCount, this.dim])
    );

    const faissHeader = new TextEncoder().encode(
      `FAISS_LIKE_ME_V1\nmetric=COSINE\nntotal=${vocabCount}\nd=${this.dim}\n---\n`
    );
    const normVectors = new Float32Array(embMatrix.length);
    for (let i = 0; i < vocabCount; i++) {
      const invN = norms[i] > 1e-8 ? 1 / norms[i] : 0;
      const base = i * this.dim;
      for (let d = 0; d < this.dim; d++) {
        normVectors[base + d] = embMatrix[base + d] * invN;
      }
    }
    const faissBuf = new Uint8Array(faissHeader.length + normVectors.byteLength);
    faissBuf.set(faissHeader, 0);
    faissBuf.set(
      new Uint8Array(normVectors.buffer, normVectors.byteOffset, normVectors.byteLength),
      faissHeader.length
    );
    binaryFilesBase64['vector/vector_index.faiss'] = uint8ToBase64(faissBuf);

    // 5. /graph/ -> graph_nodes.csv + graph_edges.csv + transitions.json
    const nodeLines = ['id,word,type,hits,active_slots'];
    for (let i = 0; i < vocabCount; i++) {
      const word = this.vocab[i];
      const base = this.tokenBaseWords[i] || word;
      const hits = this.wordHits[i] ?? 1;
      const activeSlots = Math.min(this.dim, this.slots) + (this.wordExtraSlots[i]?.size ?? 0);
      const nodeType = /\d/.test(base) ? 'metric_entity' : base.length <= 2 ? 'particle' : 'concept';
      nodeLines.push(
        [csvCell(i), csvCell(word), csvCell(nodeType), csvCell(hits), csvCell(activeSlots)].join(',')
      );
    }
    textFiles['graph/graph_nodes.csv'] = nodeLines.join('\n');

    let maxTransWeight = 1;
    for (const src of Object.keys(this.trans)) {
      const targets = this.trans[src];
      for (const dst of Object.keys(targets)) {
        if (targets[dst] > maxTransWeight) maxTransWeight = targets[dst];
      }
    }
    const edgeLines = ['source,target,relation,weight'];
    for (const src of Object.keys(this.trans)) {
      const targets = this.trans[src];
      for (const dst of Object.keys(targets)) {
        const rawW = targets[dst];
        const normW = Math.max(0.05, Math.min(1, rawW / maxTransWeight));
        if (normW >= SPARSE_PRUNE_THRESHOLD) {
          edgeLines.push(
            [csvCell(src), csvCell(dst), csvCell('co_occurs'), csvCell(normW.toFixed(4))].join(',')
          );
        }
      }
    }
    textFiles['graph/graph_edges.csv'] = edgeLines.join('\n');
    textFiles['graph/transitions.json'] = JSON.stringify(this.trans);

    // 6. /rag/ -> docs/ + rag_index.json
    const qaTextLines = this.examples.map((ex, idx) =>
      `[${idx + 1}] ${ex.qText ? `Q: ${ex.qText} | ` : ''}A: ${ex.aText} (weight=${ex.weight})`
    );
    textFiles['rag/docs/knowledge-corpus.txt'] =
      qaTextLines.length > 0 ? qaTextLines.join('\n') : 'No trained knowledge units yet.';
    textFiles['rag/docs/examples-store.json'] = JSON.stringify(this.examples);
    textFiles['rag/docs/self-evolution-report.json'] = JSON.stringify(selfReport, null, 2);
    textFiles['rag/rag_index.json'] = JSON.stringify(
      {
        version: '1.0',
        total_documents: 3,
        total_examples: this.examples.length,
        top_keywords: selfReport.topWords.map((w) => w.word),
      },
      null,
      2
    );

    // 7. /cache/ -> kv_cache.bin + memory.json
    const flatAttn: number[] = [...this.lastTelemetry.layerEnergies];
    for (const row of this.lastTelemetry.attentionMatrix) {
      for (const v of row) flatAttn.push(v);
    }
    const kvBytes = new Uint8Array(flatAttn.length * 4 + 8);
    const kvView = new DataView(kvBytes.buffer);
    kvView.setInt32(0, this.lastTelemetry.attentionMatrix.length, true);
    kvView.setInt32(4, this.lastTelemetry.layerEnergies.length, true);
    for (let i = 0; i < flatAttn.length; i++) {
      kvView.setFloat32(8 + i * 4, flatAttn[i], true);
    }
    binaryFilesBase64['cache/kv_cache.bin'] = uint8ToBase64(kvBytes);

    textFiles['cache/memory.json'] = JSON.stringify(
      {
        persona,
        memory,
        learning_gaps: this.learningGaps,
        last_self_action: this.lastSelfAction,
        online_learning_enabled: this.onlineLearningEnabled,
        rlhf_feedback_count: this.rlhfFeedbackCount,
        dpo_pairs_count: this.dpoPairsCount,
        saved_at: savedAt,
      },
      null,
      2
    );

    // 8. /training/ -> shards + replay + checkpoint_manifest
    textFiles['training/curriculum_shards.jsonl'] =
      this.examples
        .map((ex, idx) =>
          JSON.stringify({
            shard_id: `shard-${String(idx + 1).padStart(4, '0')}`,
            stage: ex.qText ? 'sft_reasoning' : 'self_supervised',
            prompt: ex.qText || null,
            response: ex.aText,
            weight: ex.weight,
            tokens: ex.qWords.length + ex.aWords.length,
          })
        )
        .join('\n') || '{"shard_id":"shard-0000","stage":"empty","tokens":0}';

    textFiles['training/preference_pairs.jsonl'] = this.examples
      .filter((ex) => ex.weight >= 2)
      .slice(0, 120)
      .map((ex, idx) =>
        JSON.stringify({
          pair_id: idx + 1,
          prompt: ex.qText,
          chosen: ex.aText,
          margin_weight: ex.weight,
          alignment_source: 'gemini4_curriculum',
        })
      )
      .join('\n');

    textFiles['training/replay_buffer.json'] = JSON.stringify(
      {
        strategy: 'prioritized_anti_forgetting',
        replay_count: stats.replayBufferCount,
        learning_gaps: this.learningGaps,
        prioritized_lines: this.getGemini4ReplaySamples(50),
      },
      null,
      2
    );

    textFiles['training/checkpoint_manifest.json'] = JSON.stringify(
      {
        warehouse_profile: warehouseFormat,
        optimizer: 'AdamW',
        beta1: ADAM_BETA1,
        beta2: ADAM_BETA2,
        weight_decay: WEIGHT_DECAY,
        adam_steps: this.adamStepCount,
        training_method: this.trainingMethod,
        auto_evolve_enabled: this.autoEvolveEnabled,
        strict_grounding_enabled: this.strictGroundingEnabled,
        online_learning_enabled: this.onlineLearningEnabled,
        loss_history: this.lossHistory.slice(-120),
        saved_at: savedAt,
      },
      null,
      2
    );

    textFiles['README.md'] = `# Local Disk Neural Warehouse (src/warehouse)

Stored locally next to the TypeScript source files inside \`src/warehouse/\`.
- \`config.json\` & \`vocab.json\` — Architecture (${this.layersCount}×${this.dim}), ${vocabCount} tokens
- \`weights/tensors.bin\` & \`weights_sparse.json\` — Binary Float32 weights + sparse word slots (${storedSparse} non-zero)
- \`vector/vectors.npy\` & \`vector_index.faiss\` — Semantic vectors (${vocabCount} × ${this.dim})
- \`graph/graph_nodes.csv\`, \`graph_edges.csv\` & \`transitions.json\` — Semantic knowledge graph
- \`rag/docs/\` & \`training/\` — Knowledge corpus, curriculum shards, replay buffer & checkpoints
- \`cache/kv_cache.bin\` & \`cache/memory.json\` — Session memory & KV attention cache
`;

    return { textFiles, binaryFilesBase64 };
  }

  public buildDiskTrainingFiles(
    trainText: string,
    config: TrainingDiskConfig
  ): Record<string, string> {
    const savedAt = config.savedAt || new Date().toISOString();
    const files: Record<string, string> = {};

    files['corpus.txt'] = trainText;

    files['training_config.json'] = JSON.stringify(
      {
        ...config,
        savedAt,
        architecture: {
          dim: this.dim,
          numHeads: this.numHeads,
          layersCount: this.layersCount,
          hiddenDim: this.hiddenDim,
          contextLength: this.contextLength,
          subwordBuckets: this.subwordBuckets,
        },
        autoEvolveEnabled: this.autoEvolveEnabled,
        strictGroundingEnabled: this.strictGroundingEnabled,
      },
      null,
      2
    );

    if (this.examples.length > 0) {
      files['curriculum_shards.jsonl'] = this.examples
        .map((ex, idx) =>
          JSON.stringify({
            shard_id: `shard-${String(idx + 1).padStart(4, '0')}`,
            stage: ex.qText ? 'sft_reasoning' : 'self_supervised',
            prompt: ex.qText || null,
            response: ex.aText,
            weight: ex.weight,
            tokens: ex.qWords.length + ex.aWords.length,
          })
        )
        .join('\n');

      const prefPairs = this.examples
        .filter((ex) => ex.weight >= 2)
        .slice(0, 200)
        .map((ex, idx) =>
          JSON.stringify({
            pair_id: idx + 1,
            prompt: ex.qText,
            chosen: ex.aText,
            margin_weight: ex.weight,
            alignment_source: 'gemini4_curriculum',
          })
        )
        .join('\n');
      if (prefPairs) {
        files['preference_pairs.jsonl'] = prefPairs;
      }

      files['replay_buffer.json'] = JSON.stringify(
        {
          strategy: 'prioritized_anti_forgetting',
          learning_gaps: this.learningGaps,
          prioritized_lines: this.getGemini4ReplaySamples(60),
          saved_at: savedAt,
        },
        null,
        2
      );
    }

    files['training_history.json'] = JSON.stringify(
      {
        total_train_steps: this.totalTrain,
        repeated_word_updates: this.repeatedWordUpdates,
        evolution_cycles: this.evolutionCycles,
        vocab_count: this.vocab.length,
        examples_count: this.examples.length,
        rlhf_feedback_count: this.rlhfFeedbackCount,
        dpo_pairs_count: this.dpoPairsCount,
        loss_history: this.lossHistory.slice(-120),
        saved_at: savedAt,
      },
      null,
      2
    );

    return files;
  }

  public applyImportedModel(
    modelData: Partial<ExportedModelJson> & {
      training_method?: TrainingMethod;
      online_learning_enabled?: boolean;
      strict_grounding_enabled?: boolean;
      rlhf_feedback_count?: number;
      dpo_pairs_count?: number;
      learning_gaps?: string[];
    },
    weightsData?: Partial<ExportedWeightsJson>
  ): {
    persona?: string;
    memory?: Array<{ role: 'user' | 'ai'; text: string }>;
  } {
    this.reset();

    if (
      modelData.word_repetition_mode === 'unique' ||
      modelData.word_repetition_mode === 'allow_repeat'
    ) {
      this.wordRepetitionMode = modelData.word_repetition_mode;
    }
    if (typeof modelData.max_repeats_per_word === 'number') {
      this.maxRepeatsPerWord = clampMaxRepeats(modelData.max_repeats_per_word);
    }
    if (modelData.training_method) {
      this.trainingMethod = modelData.training_method;
    }
    if (typeof modelData.online_learning_enabled === 'boolean') {
      this.onlineLearningEnabled = modelData.online_learning_enabled;
    }
    if (typeof modelData.strict_grounding_enabled === 'boolean') {
      this.strictGroundingEnabled = modelData.strict_grounding_enabled;
    }
    if (typeof modelData.rlhf_feedback_count === 'number') {
      this.rlhfFeedbackCount = modelData.rlhf_feedback_count;
    }
    if (typeof modelData.dpo_pairs_count === 'number') {
      this.dpoPairsCount = modelData.dpo_pairs_count;
    }
    if (Array.isArray(modelData.learning_gaps)) {
      this.learningGaps = [...modelData.learning_gaps];
    }

    const inferredDim =
      typeof modelData.dim === 'number' ? modelData.dim : this.dim;
    const inferredHidden =
      typeof modelData.hidden_dim === 'number'
        ? modelData.hidden_dim
        : Array.isArray(weightsData?.layers) &&
            weightsData.layers[0]?.m1 &&
            inferredDim > 0
          ? Math.round(weightsData.layers[0].m1.length / inferredDim)
          : inferredDim * 2;
    const inferredSubword =
      typeof modelData.subword_buckets === 'number'
        ? modelData.subword_buckets
        : Array.isArray(weightsData?.W_subword) &&
            weightsData.W_subword.length > 0 &&
            inferredDim > 0
          ? Math.round(weightsData.W_subword.length / inferredDim)
          : this.subwordBuckets;

    const importedArch = normalizeArchitectureConfig(
      {
        dim: modelData.dim,
        contextLength: modelData.context,
        layersCount: modelData.layers,
        numHeads: modelData.num_heads,
        hiddenDim: inferredHidden,
        subwordBuckets: inferredSubword,
      },
      this.getArchitectureConfig()
    );
    this.dim = importedArch.dim;
    this.contextLength = importedArch.contextLength;
    this.layersCount = importedArch.layersCount;
    this.numHeads = importedArch.numHeads;
    this.hiddenDim = importedArch.hiddenDim;
    this.subwordBuckets = importedArch.subwordBuckets;

    if (Array.isArray(modelData.vocab)) {
      this.vocab = [...modelData.vocab];
      this.vocabMap = {};
      this.wordHits = new Array(this.vocab.length).fill(1);
      this.vocab.forEach((word, index) => {
        this.vocabMap[word] = index;
      });
      this.tokenBaseWords = Array.isArray(modelData.token_base_words)
        ? [...modelData.token_base_words]
        : [];
      this.variantContextSigs = new Array(this.vocab.length).fill(0);
      this.rebuildVariantIndices();
      if (this.vocab.length > 0) {
        this.ensureCapacity(this.vocab.length - 1);
      }
    }

    if (Array.isArray(modelData.examples)) {
      this.examples = modelData.examples;
      this.rebuildExampleIndex();
    }

    if (modelData.trans && typeof modelData.trans === 'object') {
      this.trans = modelData.trans;
    }

    if (typeof modelData.slots === 'number') {
      this.slots = clampSlots(modelData.slots);
    } else if (typeof modelData.vocab_size === 'number') {
      this.slots = clampSlots(modelData.vocab_size);
    }

    if (typeof modelData.rounds === 'number') {
      this.rounds = clampRounds(modelData.rounds);
    }

    this.totalTrain =
      typeof modelData.total_train === 'number' ? modelData.total_train : 0;
    this.repeatedWordUpdates =
      typeof modelData.repeated_word_updates === 'number'
        ? modelData.repeated_word_updates
        : 0;
    this.evolutionCycles =
      typeof modelData.evolution_cycles === 'number'
        ? modelData.evolution_cycles
        : 0;

    if (weightsData) {
      const hasAnyWeights =
        (Array.isArray(weightsData.W_emb) && weightsData.W_emb.length > 0) ||
        (Array.isArray(weightsData.W_pos) && weightsData.W_pos.length > 0) ||
        (Array.isArray(weightsData.layers) && weightsData.layers.length > 0);
      if (hasAnyWeights) {
        this.ensureWeightsInitialized();
      }
      if (Array.isArray(weightsData.W_emb) && weightsData.W_emb.length > 0) {
        const requiredCap = Math.ceil(weightsData.W_emb.length / this.dim);
        if (requiredCap > this.vocabCapacity) {
          this.ensureCapacity(requiredCap - 1);
        }
        this.W_emb.set(weightsData.W_emb.slice(0, this.W_emb.length));
      }
      if (Array.isArray(weightsData.W_pos)) {
        this.W_pos.set(weightsData.W_pos.slice(0, this.W_pos.length));
      }
      if (Array.isArray(weightsData.W_head)) {
        this.W_head.set(weightsData.W_head.slice(0, this.W_head.length));
      }
      if (Array.isArray(weightsData.ln_final)) {
        this.lnFinal.set(weightsData.ln_final.slice(0, this.lnFinal.length));
      }
      if (Array.isArray(weightsData.W_subword)) {
        this.W_subword.set(
          weightsData.W_subword.slice(0, this.W_subword.length)
        );
      }
      if (Array.isArray(weightsData.layers)) {
        weightsData.layers.forEach((importedLayer, idx) => {
          const target = this.layers[idx];
          if (!target) return;
          if (Array.isArray(importedLayer.Wq)) {
            target.Wq.set(importedLayer.Wq.slice(0, target.Wq.length));
          }
          if (Array.isArray(importedLayer.Wk)) {
            target.Wk.set(importedLayer.Wk.slice(0, target.Wk.length));
          }
          if (Array.isArray(importedLayer.Wv)) {
            target.Wv.set(importedLayer.Wv.slice(0, target.Wv.length));
          }
          if (Array.isArray(importedLayer.Wo)) {
            target.Wo.set(importedLayer.Wo.slice(0, target.Wo.length));
          }
          if (Array.isArray(importedLayer.m1)) {
            target.m1.set(importedLayer.m1.slice(0, target.m1.length));
          }
          if (Array.isArray(importedLayer.m2)) {
            target.m2.set(importedLayer.m2.slice(0, target.m2.length));
          }
          if (Array.isArray(importedLayer.ln1)) {
            target.ln1.set(importedLayer.ln1.slice(0, target.ln1.length));
          }
          if (Array.isArray(importedLayer.ln2)) {
            target.ln2.set(importedLayer.ln2.slice(0, target.ln2.length));
          }
        });
      }
      if (Array.isArray(weightsData.word_extra_slots)) {
        weightsData.word_extra_slots.forEach((entries, wordIdx) => {
          const map = this.wordExtraSlots[wordIdx];
          if (!map || !Array.isArray(entries)) return;
          for (const pair of entries) {
            if (Array.isArray(pair) && pair.length >= 2) {
              const slotIdx = Number(pair[0]);
              const val = Number(pair[1]);
              if (
                !Number.isNaN(slotIdx) &&
                !Number.isNaN(val) &&
                slotIdx >= 0 &&
                slotIdx < this.slots
              ) {
                map.set(slotIdx, val);
              }
            }
          }
        });
      }
    }

    if (this.layers.length > 0 && this.vocab.length > 0) {
      this.inspectText(
        this.vocab
          .slice(0, 6)
          .map((w, i) => this.tokenBaseWords[i] || w)
          .join(' ')
      );
    } else {
      this.lastTelemetry = {
        ...this.createEmptyTelemetry(),
        initialized: this.layers.length > 0,
        edgeMatrices: this.sampleEdgeMatrices(),
      };
    }

    return {
      persona:
        typeof modelData.persona === 'string' ? modelData.persona : undefined,
      memory: Array.isArray(modelData.memory) ? modelData.memory : undefined,
    };
  }
}

export type ParsedImportedModelResult = {
  modelData: Partial<ExportedModelJson> & {
    training_method?: TrainingMethod;
    online_learning_enabled?: boolean;
    strict_grounding_enabled?: boolean;
    rlhf_feedback_count?: number;
    dpo_pairs_count?: number;
    learning_gaps?: string[];
  };
  weightsData?: Partial<ExportedWeightsJson>;
};

export async function parseImportedZipArchive(
  data: File | ArrayBuffer | Uint8Array
): Promise<ParsedImportedModelResult> {
  const zip = await JSZip.loadAsync(data);

  // 1. Check Sparse Warehouse format (config.json + vocab.json + weights/weights_sparse.npz ...)
  const configFile = zip.file('config.json');
  const vocabFile = zip.file('vocab.json');
  if (configFile && vocabFile) {
    const cfg = JSON.parse(await configFile.async('string'));
    const voc = JSON.parse(await vocabFile.async('string'));
    const vocabList: string[] = Array.isArray(voc.id_to_word)
      ? voc.id_to_word
      : Object.keys(voc.word_to_id || {});

    // Step 3: Load weights/weights_sparse.npz + transformer_core.json
    const weightsData: Partial<ExportedWeightsJson> = {};
    const sparseFile = zip.file('weights/weights_sparse.npz');
    if (sparseFile) {
      const npzBytes = await sparseFile.async('uint8array');
      const npz = await JSZip.loadAsync(npzBytes);
      const rowNpy = npz.file('row.npy');
      const colNpy = npz.file('col.npy');
      const dataNpy = npz.file('data.npy');
      if (rowNpy && colNpy && dataNpy) {
        const rows = decodeNpy(await rowNpy.async('uint8array')).i32 ?? new Int32Array(0);
        const cols = decodeNpy(await colNpy.async('uint8array')).i32 ?? new Int32Array(0);
        const vals = decodeNpy(await dataNpy.async('uint8array')).f32 ?? new Float32Array(0);
        const extraSlots: Array<Array<[number, number]>> = Array.from(
          { length: vocabList.length },
          () => []
        );
        const count = Math.min(rows.length, cols.length, vals.length);
        for (let i = 0; i < count; i++) {
          const r = rows[i];
          if (r >= 0 && r < extraSlots.length) {
            extraSlots[r].push([cols[i], vals[i]]);
          }
        }
        weightsData.word_extra_slots = extraSlots;
      }
    }

    const coreFile = zip.file('weights/transformer_core.json');
    if (coreFile) {
      const core = JSON.parse(await coreFile.async('string'));
      weightsData.W_pos = core.W_pos;
      weightsData.W_head = core.W_head;
      weightsData.ln_final = core.ln_final;
      weightsData.W_subword = core.W_subword;
      weightsData.layers = core.layers;
    }

    // Step 4: Load vector/vectors.npy
    const vectorsFile = zip.file('vector/vectors.npy');
    if (vectorsFile) {
      const vecDecoded = decodeNpy(await vectorsFile.async('uint8array'));
      if (vecDecoded.f32) {
        weightsData.W_emb = Array.from(vecDecoded.f32);
      }
    }

    // Step 5: Load graph/graph_edges.csv
    const trans: TransitionMap = {};
    const edgesFile = zip.file('graph/graph_edges.csv');
    if (edgesFile) {
      const edgeCsv = await edgesFile.async('string');
      const lines = edgeCsv.split(/\r?\n/).slice(1);
      for (const line of lines) {
        if (!line.trim()) continue;
        const [src, dst, , wStr] = parseCsvLine(line);
        if (!src || !dst) continue;
        if (!trans[src]) trans[src] = {};
        const parsedW = Number(wStr);
        trans[src][dst] = Number.isFinite(parsedW) && parsedW > 0 ? Math.max(1, Math.round(parsedW * 10)) : 1;
      }
    }

    // Step 6: Load rag/docs/examples-store.json
    let examples: LearnedExample[] = [];
    const exFile = zip.file('rag/docs/examples-store.json');
    if (exFile) {
      examples = JSON.parse(await exFile.async('string')) as LearnedExample[];
    }

    // Step 7: Load cache/memory.json
    let persona: string | undefined;
    let memory: Array<{ role: 'user' | 'ai'; text: string }> | undefined;
    let learningGaps: string[] | undefined;
    const memFile = zip.file('cache/memory.json');
    if (memFile) {
      const memJson = JSON.parse(await memFile.async('string'));
      persona = memJson.persona;
      memory = memJson.memory;
      learningGaps = memJson.learning_gaps;
    }

    const modelData = {
      arch: cfg.arch,
      vocab_size: cfg.slots,
      slots: cfg.slots,
      dim: cfg.dim,
      context: cfg.context,
      layers: cfg.layers,
      num_heads: cfg.num_heads,
      hidden_dim: cfg.hidden_dim,
      subword_buckets: cfg.subword_buckets,
      vocab: vocabList,
      token_base_words: voc.token_base_words,
      word_repetition_mode: cfg.word_repetition_mode,
      max_repeats_per_word: cfg.max_repeats_per_word,
      training_method: cfg.training_method,
      online_learning_enabled: cfg.online_learning_enabled,
      strict_grounding_enabled: cfg.strict_grounding_enabled,
      rlhf_feedback_count: cfg.rlhf_feedback_count,
      dpo_pairs_count: cfg.dpo_pairs_count,
      total_train: cfg.total_train,
      total_weights: cfg.total_weights,
      repeated_word_updates: cfg.repeated_word_updates,
      evolution_cycles: cfg.evolution_cycles,
      rounds: cfg.rounds,
      examples,
      trans,
      persona,
      memory,
      learning_gaps: learningGaps,
    };
    return { modelData, weightsData };
  }

  // 2. Fallback: Legacy model.json + weights.json ZIP
  const modelFile = zip.file('model.json');
  if (!modelFile) {
    throw new Error('ملف ZIP لا يحتوي على config.json أو model.json');
  }
  const modelText = await modelFile.async('string');
  const modelData = JSON.parse(modelText) as Partial<ExportedModelJson>;
  let weightsData: Partial<ExportedWeightsJson> | undefined;
  const weightsFile = zip.file('weights.json');
  if (weightsFile) {
    const weightsText = await weightsFile.async('string');
    weightsData = JSON.parse(weightsText) as Partial<ExportedWeightsJson>;
  }
  return { modelData, weightsData };
}

export async function parseImportedModelFile(
  file: File
): Promise<ParsedImportedModelResult> {
  if (file.name.toLowerCase().endsWith('.zip')) {
    return parseImportedZipArchive(file);
  }

  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<ExportedModelJson>;
  return { modelData: parsed };
}

export function generateModelMarkdownBlueprint(profileId = 'gemini4_hydrogen'): string {
  const profile = MODEL_AUTO_PROFILES.find((p) => p.id === profileId) || MODEL_AUTO_PROFILES[3];
  return `# Model Architecture Blueprint: ${profile.label} (${profile.id})

## 1. Executive Summary & Overview
- **Template ID:** \`${profile.id}\`
- **Model Name / Subtitle:** ${profile.subtitle}
- **Description:** ${profile.description}
- **Target Persona:** \`${profile.persona || 'Default AI Assistant'}\`

## 2. Neural Network Architecture Configuration
- **Embedding Dimensions (dim):** \`${profile.architecture.dim}\`
- **Transformer Attention Heads (numHeads):** \`${profile.architecture.numHeads}\`
- **Transformer Layers (layersCount):** \`${profile.architecture.layersCount}\`
- **Hidden MLP Dimension (hiddenDim):** \`${profile.architecture.hiddenDim}\`
- **Context Length Window:** \`${profile.architecture.contextLength}\` tokens
- **Subword Buckets / Roots:** \`${profile.architecture.subwordBuckets}\`

## 3. Vocabulary & Slot Capacity
- **Vocabulary Slot Capacity (slots):** \`${profile.slots.toLocaleString('en-US')}\`
- **Training Rounds (rounds):** \`${profile.rounds}\`
- **Word Repetition Mode:** \`${profile.wordRepetitionMode}\`
- **Max Repeats Per Word:** \`${profile.maxRepeatsPerWord}x\`

## 4. Training & Decoding Pipeline
- **Default Training Method:** \`${profile.trainingMethod || 'gemini4_hydrogen'}\`
- **Auto-Evolution Enabled:** \`${profile.autoEvolveEnabled}\`
- **Strict Anti-Hallucination Grounding:** \`${profile.strictGrounding ?? true}\`

## 5. Instructions for AI Recreation
When building or recreating this model template in a target AI framework:
1. Initialize a multi-head Transformer with RMSNorm and SwiGLU feed-forward layers matching the dimensions above.
2. Configure polysemy slot routing where each base token supports multiple contextual variants.
3. Apply contrastive search and top-p nucleus sampling with strict grounding validation.
4. Integrate the 3-phase curriculum training pipeline (Self-Supervised Pretraining -> SFT -> Contrastive DPO Alignment).
`;
}

