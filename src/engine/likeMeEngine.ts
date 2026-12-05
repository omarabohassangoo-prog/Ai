import JSZip from 'jszip';
import type {
  ArchitectureScaleAssessment,
  AutoSlotUpdateSample,
  ExportedModelJson,
  ExportedWeightsJson,
  GenerationMode,
  GenerationResult,
  LearnedExample,
  ModelAutoProfile,
  ModelAutoProfileId,
  ModelSnapshot,
  NetworkArchitectureConfig,
  NetworkTelemetry,
  ReplyCapacityProfile,
  ReplyStrategy,
  ScaleTierCategory,
  SelfEvolutionReport,
  SerializedEngineState,
  TokenPrediction,
  TopWeightedWord,
  TransformerLayer,
  TransitionMap,
  WordRepetitionMode,
} from '../types/model';

export const DEFAULT_PERSONA =
  'انت مساعد ذكي، ترد بهدوء وباللهجة اليمنية، تشرح خطوة خطوة، اذا ما تعرف قل لا اعرف، لا تكذب، لا تتسرع، فكر اولا ثم رد.';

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

export type ArchitecturePresetId =
  | 'compact'
  | 'balanced'
  | 'pro'
  | 'ultra'
  | 'workstation'
  | 'browser_max'
  | 'custom';

export interface ArchitecturePreset {
  id: Exclude<ArchitecturePresetId, 'custom'>;
  label: string;
  summary: string;
  config: NetworkArchitectureConfig;
}

export interface MacroScalePreset {
  id: 'server_1_5b' | 'market_70b' | 'frontier_1t' | 'human_brain';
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
];

export function detectMatchingAutoProfile(params: {
  architecture: NetworkArchitectureConfig;
  slots: number;
  rounds: number;
  wordRepetitionMode: WordRepetitionMode;
  maxRepeatsPerWord: number;
  generationMode: GenerationMode;
}): ModelAutoProfileId {
  for (const profile of MODEL_AUTO_PROFILES) {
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
  public wordExtraSlots: Array<Map<number, number>> = [];
  public wordHits: number[] = [];
  public autoEvolveEnabled = true;
  public evolutionCycles = 0;
  public learningGaps: string[] = [];
  public lastSelfAction =
    'النموذج فارغ (0 وزن) — يبدأ التعرّف الذاتي والتطوير بعد أول تدريب';
  public lastAutoUpdatedSlots: AutoSlotUpdateSample[] = [];
  public lastTelemetry: NetworkTelemetry = this.createEmptyTelemetry();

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

  public getSelfReport(): SelfEvolutionReport {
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
      };
    }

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

    const baseAgg = new Map<string, { hits: number; activeSlots: number }>();
    this.vocab.forEach((word, idx) => {
      const base = this.tokenBaseWords[idx] || word;
      const cur = baseAgg.get(base) ?? { hits: 0, activeSlots: 0 };
      cur.hits += this.wordHits[idx] ?? 1;
      cur.activeSlots +=
        Math.min(this.dim, this.slots) + (this.wordExtraSlots[idx]?.size ?? 0);
      baseAgg.set(base, cur);
    });
    const scoredWords: TopWeightedWord[] = Array.from(baseAgg.entries()).map(
      ([word, stats]) => ({
        word,
        hits: stats.hits,
        activeSlots: stats.activeSlots,
      })
    );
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
    const uniqueCount = this.getUniqueBaseWordsCount();
    const repeatCount = this.getRepeatedVariantsCount();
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

    const activeSlots = this.getActiveWordSlotsCount();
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

  public getSnapshot(memoryCount: number): ModelSnapshot {
    const lastLoss =
      this.lossHistory.length > 0
        ? this.lossHistory[this.lossHistory.length - 1]
        : null;
    const totalWordSlotCapacity = this.vocab.length * this.slots;
    const sharedTransformerWeights = this.getSharedTransformerWeights();
    const capacityProfile = this.getReplyCapacityProfile();
    return {
      vocabCount: this.vocab.length,
      slots: this.slots,
      perWordSlots: this.slots,
      totalWordSlotCapacity,
      activeWordSlotsCount: this.getActiveWordSlotsCount(),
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
      transitionsCount: this.getTransitionsCount(),
      dim: this.dim,
      contextLength: this.contextLength,
      hiddenDim: this.hiddenDim,
      layersCount: this.layersCount,
      numHeads: this.numHeads,
      subwordBuckets: this.subwordBuckets,
      wordRepetitionMode: this.wordRepetitionMode,
      maxRepeatsPerWord: this.maxRepeatsPerWord,
      uniqueBaseWordsCount: this.getUniqueBaseWordsCount(),
      repeatedVariantsCount: this.getRepeatedVariantsCount(),
      replyCapacityTier: capacityProfile.tierLabel,
      replyIntelligencePercent: Math.min(
        100,
        Math.round(capacityProfile.intelligenceScale * 95)
      ),
      selfReport: this.getSelfReport(),
    };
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
    const existing = this.examples.find(
      (e) => e.qText === qText && e.aText === aText
    );
    if (existing) {
      existing.weight += 1;
      return;
    }
    this.examples.push({ qText, aText, qWords, aWords, weight: 1 });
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

      for (let t = 0; t < n; t++) {
        const tOff = t * dim;
        for (let d = 0; d < dim; d++) {
          let sq = 0;
          let sk = 0;
          let sv = 0;
          for (let j = 0; j < dim; j++) {
            const xVal = xNorm1[tOff + j];
            const wIdx = j * dim + d;
            sq += xVal * safeVal(L.Wq, wIdx);
            sk += xVal * safeVal(L.Wk, wIdx);
            sv += xVal * safeVal(L.Wv, wIdx);
          }
          Q[tOff + d] = sq;
          K[tOff + d] = sk;
          V[tOff + d] = sv;
        }
      }

      const attnProbs = new Float32Array(numHeads * n * n);
      const ctx = new Float32Array(n * dim);
      const layerAvgAttn = new Float32Array(n * n);

      for (let h = 0; h < numHeads; h++) {
        const hOff = h * headDim;
        const probBase = h * n * n;

        for (let t = 0; t < n; t++) {
          let maxScore = -1e9;
          for (let s = 0; s <= t; s++) {
            let sc = 0;
            for (let d = 0; d < headDim; d++) {
              sc += Q[t * dim + hOff + d] * K[s * dim + hOff + d];
            }
            sc *= attnScale;
            attnProbs[probBase + t * n + s] = sc;
            if (sc > maxScore) maxScore = sc;
          }

          let sumExp = 0;
          for (let s = 0; s <= t; s++) {
            const val = Math.exp(attnProbs[probBase + t * n + s] - maxScore);
            attnProbs[probBase + t * n + s] = val;
            sumExp += val;
          }
          const invSum = sumExp > 0 ? 1 / sumExp : 1;
          for (let s = 0; s <= t; s++) {
            const p = attnProbs[probBase + t * n + s] * invSum;
            attnProbs[probBase + t * n + s] = p;
            layerAvgAttn[t * n + s] += p / numHeads;
          }

          for (let d = 0; d < headDim; d++) {
            let sum = 0;
            for (let s = 0; s <= t; s++) {
              sum +=
                attnProbs[probBase + t * n + s] * V[s * dim + hOff + d];
            }
            ctx[t * dim + hOff + d] = sum;
          }
        }
      }
      avgAttn = layerAvgAttn;

      // Output projection Wo + residual
      const xMid = new Float32Array(n * dim);
      for (let t = 0; t < n; t++) {
        const tOff = t * dim;
        for (let d = 0; d < dim; d++) {
          let sum = 0;
          for (let j = 0; j < dim; j++) {
            sum += ctx[tOff + j] * safeVal(L.Wo, j * dim + d);
          }
          xMid[tOff + d] = sum + xIn[tOff + d];
        }
      }

      const { out: xNorm2, invRms: invRms2 } = this.rmsNormForward(
        xMid,
        L.ln2,
        n
      );

      // FFN with SiLU activation
      const ffnPre = new Float32Array(n * hiddenDim);
      const ffnSig = new Float32Array(n * hiddenDim);
      const ffnHidden = new Float32Array(n * hiddenDim);
      for (let t = 0; t < n; t++) {
        const tDimOff = t * dim;
        const tHidOff = t * hiddenDim;
        for (let h = 0; h < hiddenDim; h++) {
          let sum = 0;
          for (let d = 0; d < dim; d++) {
            sum += xNorm2[tDimOff + d] * safeVal(L.m1, d * hiddenDim + h);
          }
          const sig = 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, sum))));
          ffnPre[tHidOff + h] = sum;
          ffnSig[tHidOff + h] = sig;
          ffnHidden[tHidOff + h] = sum * sig;
        }
      }

      const xOut = new Float32Array(n * dim);
      for (let t = 0; t < n; t++) {
        const tDimOff = t * dim;
        const tHidOff = t * hiddenDim;
        for (let d = 0; d < dim; d++) {
          let sum = 0;
          for (let h = 0; h < hiddenDim; h++) {
            sum += ffnHidden[tHidOff + h] * safeVal(L.m2, h * dim + d);
          }
          xOut[tDimOff + d] = sum + xMid[tDimOff + d];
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
    for (let t = 0; t < n; t++) {
      const tOff = t * dim;
      const lOff = t * vocabCount;
      for (let v = 0; v < vocabCount; v++) {
        let sum = 0;
        for (let d = 0; d < dim; d++) {
          sum +=
            xFinalNorm[tOff + d] *
            safeVal(this.W_head, d * this.vocabCapacity + v);
        }
        logits[lOff + v] = sum;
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
    for (let i = 0; i < param.length; i++) {
      const g = clampGrad(grad[i], 2.0) + decay * param[i];
      const nextM = ADAM_BETA1 * m[i] + (1 - ADAM_BETA1) * g;
      const nextV = ADAM_BETA2 * v[i] + (1 - ADAM_BETA2) * g * g;
      m[i] = nextM;
      v[i] = nextV;
      const mHat = nextM / bc1;
      const vHat = nextV / bc2;
      const step = (lr * mHat) / (Math.sqrt(vHat) + ADAM_EPS);
      param[i] -= clampGrad(step, 0.03);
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

  public trainStep(ids: number[], tokenLabels?: string[]): number {
    if (ids.length < 2 || this.vocab.length === 0) return 0;

    const dim = this.dim;
    const hiddenDim = this.hiddenDim;
    const numHeads = this.numHeads;
    const headDim = this.headDim;

    const cache = this.forwardInternal(ids, tokenLabels, true);
    const { n, layerCaches, xPreFinalNorm, invRmsFinal, xFinalNorm, logits } =
      cache;
    if (n < 2) return 0;

    const vocabCount = this.vocab.length;
    const numSteps = n - 1;
    let totalLoss = 0;

    // 1. Cross-Entropy Loss & dLogits + dW_head + dXFinalNorm
    const dXFinalNorm = new Float32Array(n * dim);
    const dWHead = new Float32Array(this.W_head.length);

    for (let t = 0; t < numSteps; t++) {
      const target = ids[t + 1];
      const offset = t * vocabCount;

      let maxLogit = -1e9;
      for (let v = 0; v < vocabCount; v++) {
        if (logits[offset + v] > maxLogit) maxLogit = logits[offset + v];
      }

      let sumExp = 0;
      for (let v = 0; v < vocabCount; v++) {
        sumExp += Math.exp(logits[offset + v] - maxLogit);
      }
      const denom = Math.max(1e-9, sumExp);
      const targetProb = Math.exp(logits[offset + target] - maxLogit) / denom;
      totalLoss += -Math.log(Math.max(1e-9, targetProb));

      const xOff = t * dim;
      for (let v = 0; v < vocabCount; v++) {
        const pv = Math.exp(logits[offset + v] - maxLogit) / denom;
        const smoothTarget = v === target ? 0.97 : 0.03 / Math.max(1, vocabCount - 1);
        const dLogit = (pv - smoothTarget) / numSteps;

        for (let d = 0; d < dim; d++) {
          const wIdx = d * this.vocabCapacity + v;
          dWHead[wIdx] += dLogit * xFinalNorm[xOff + d];
          dXFinalNorm[xOff + d] += dLogit * safeVal(this.W_head, wIdx);
        }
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

      // FFN Backward: xOut = xMid + ffnHidden * m2
      for (let t = 0; t < n; t++) {
        const tDimOff = t * dim;
        const tHidOff = t * hiddenDim;
        for (let h = 0; h < hiddenDim; h++) {
          let dh = 0;
          const hidVal = lc.ffnHidden[tHidOff + h];
          for (let d = 0; d < dim; d++) {
            const dy = dX[tDimOff + d];
            dM2[h * dim + d] += hidVal * dy;
            dh += dy * safeVal(L.m2, h * dim + d);
          }
          const pre = lc.ffnPre[tHidOff + h];
          const sig = lc.ffnSig[tHidOff + h];
          const dSiLU = sig * (1 + pre * (1 - sig));
          dHidden[tHidOff + h] = dh * dSiLU;
        }
        for (let d = 0; d < dim; d++) {
          let dxn2 = 0;
          const xn2 = lc.xNorm2[tDimOff + d];
          for (let h = 0; h < hiddenDim; h++) {
            const dPre = dHidden[tHidOff + h];
            dM1[d * hiddenDim + h] += xn2 * dPre;
            dxn2 += dPre * safeVal(L.m1, d * hiddenDim + h);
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
      for (let t = 0; t < n; t++) {
        const tOff = t * dim;
        for (let j = 0; j < dim; j++) {
          let dc = 0;
          const cVal = lc.ctx[tOff + j];
          for (let d = 0; d < dim; d++) {
            const dm = dXMid[tOff + d];
            dWo[j * dim + d] += cVal * dm;
            dc += dm * safeVal(L.Wo, j * dim + d);
          }
          dCtx[tOff + j] = dc;
        }
      }

      // Multi-Head Attention Backward
      const dQ = new Float32Array(n * dim);
      const dK = new Float32Array(n * dim);
      const dV = new Float32Array(n * dim);

      for (let h = 0; h < numHeads; h++) {
        const hOff = h * headDim;
        const probBase = h * n * n;

        for (let t = 0; t < n; t++) {
          const dProbsRow = new Float32Array(t + 1);
          let dotP = 0;

          for (let s = 0; s <= t; s++) {
            const p = lc.attnProbs[probBase + t * n + s];
            let dp = 0;
            for (let d = 0; d < headDim; d++) {
              const dc = dCtx[t * dim + hOff + d];
              dp += dc * lc.V[s * dim + hOff + d];
              dV[s * dim + hOff + d] += p * dc;
            }
            dProbsRow[s] = dp;
            dotP += p * dp;
          }

          for (let s = 0; s <= t; s++) {
            const p = lc.attnProbs[probBase + t * n + s];
            const dScore = p * (dProbsRow[s] - dotP) * attnScale;
            for (let d = 0; d < headDim; d++) {
              dQ[t * dim + hOff + d] +=
                dScore * lc.K[s * dim + hOff + d];
              dK[s * dim + hOff + d] +=
                dScore * lc.Q[t * dim + hOff + d];
            }
          }
        }
      }

      // Q/K/V Linear Backward
      const dWq = new Float32Array(L.Wq.length);
      const dWk = new Float32Array(L.Wk.length);
      const dWv = new Float32Array(L.Wv.length);
      const dXNorm1 = new Float32Array(n * dim);

      for (let t = 0; t < n; t++) {
        const tOff = t * dim;
        for (let j = 0; j < dim; j++) {
          const xVal = lc.xNorm1[tOff + j];
          let dxn1 = 0;
          for (let d = 0; d < dim; d++) {
            const wIdx = j * dim + d;
            const dq = dQ[tOff + d];
            const dk = dK[tOff + d];
            const dv = dV[tOff + d];
            dWq[wIdx] += xVal * dq;
            dWk[wIdx] += xVal * dk;
            dWv[wIdx] += xVal * dv;
            dxn1 +=
              dq * safeVal(L.Wq, wIdx) +
              dk * safeVal(L.Wk, wIdx) +
              dv * safeVal(L.Wv, wIdx);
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
          const preserveFactor = 1 / (1 + Math.abs(prevW) * 1.5);
          const roleScale = roleIdx === 0 ? 1 : roleIdx === 1 ? 0.75 : 0.5;
          slotMap.set(
            slotIdx,
            prevW + LEARNING_RATE * 2.5 * roleScale * preserveFactor
          );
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

    const avgLoss = totalLoss / Math.max(1, numSteps);
    this.lossHistory.push(avgLoss);
    if (this.lossHistory.length > 500) {
      this.lossHistory = this.lossHistory.slice(-500);
    }
    this.totalTrain += 1;
    return avgLoss;
  }

  public trainLine(line: string): number {
    this.ensureWeightsInitialized();
    let qText = '';
    let aText = line;
    if (line.includes('؟') || line.includes('?')) {
      const parts = line.split(/[؟?]/);
      qText = parts[0].trim();
      aText = parts.slice(1).join(' ').trim() || qText;
    }

    const qW = tokenize(qText);
    const aW = tokenize(aText);
    const fullW = [...qW, ...aW];

    for (let i = 0; i < fullW.length - 1; i++) {
      this.addTrans(fullW[i], fullW[i + 1]);
    }
    this.addExample(qText, aText, qW, aW);

    const lineTokens = tokenize(line).slice(0, this.contextLength);
    const ids = lineTokens.map((w, idx) => {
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

    const loss = this.trainStep(ids, lineTokens);
    this.lastSelfAction =
      this.wordRepetitionMode === 'unique'
        ? `تدريب عميق (${this.layersCount} طبقات × ${this.numHeads} رؤوس · بُعد ${this.dim}) لـ ${lineTokens.length} كلمة بدون تكرار — Loss: ${loss.toFixed(3)}`
        : `تدريب عميق متعدد المعاني (حتى ${this.maxRepeatsPerWord} نسخ/كلمة · ${this.layersCount}×${this.dim}) لـ ${lineTokens.length} كلمة — Loss: ${loss.toFixed(3)}`;
    return loss;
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

  private buildNeuralThinkingSteps(
    query: string,
    historyCount: number,
    contextLabels: string[],
    attnMatrix: Float32Array | null,
    topHeadPredictions: TokenPrediction[],
    strategy: ReplyStrategy,
    confidence: number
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
      `تكييف الرد: ${profile.tierLabel} · ${this.layersCount}×${this.dim} و${this.slots.toLocaleString('en-US')} خانة/كلمة · ${profile.repetitionBoostLabel}`
    );

    const modeLabel =
      strategy === 'self_awareness'
        ? 'تعرّف ذاتي حي'
        : strategy === 'neural_generative'
          ? 'توليد عصبي تلقائي كلمة بكلمة'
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

  private decodeAutoregressive(
    contextIds: number[],
    contextLabels: string[],
    queryIds: number[],
    maxNewTokensOverride?: number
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

    const seqIds = [...contextIds].slice(-(Math.max(4, this.contextLength - 4)));
    const seqLabels = [...contextLabels].slice(-(Math.max(4, this.contextLength - 4)));
    if (seqIds.length === 0) {
      seqIds.push(0);
      seqLabels.push(this.tokenBaseWords[0] || this.vocab[0]);
    }

    const generated: string[] = [];
    const generatedIds: number[] = [];
    const generatedBigrams = new Set<string>();
    const generatedBaseBigrams = new Set<string>();
    let probSum = 0;
    const temperature = profile.temperature;
    const topK = Math.min(profile.topK, vocabCount);
    const extraRange = Math.max(1, this.slots - this.dim);
    const slotLogitScale = 0.65 + profile.slotScale * 1.35;
    const neuralLogitScale = 0.75 + profile.networkScale * 0.55;
    const ctxSlotWeight = this.wordRepetitionMode === 'unique' ? 0.92 : 0.65;
    const minClauseLen = Math.max(4, Math.round(4 + profile.intelligenceScale * 7));

    for (let step = 0; step < maxNewTokens; step++) {
      const cache = this.forwardInternal(seqIds, seqLabels, step === 0);
      const offset = (cache.n - 1) * vocabCount;
      const lastId = seqIds[seqIds.length - 1];
      const prevSeqId = seqIds.length >= 2 ? seqIds[seqIds.length - 2] : -1;
      const prevGenId =
        generatedIds.length > 0 ? generatedIds[generatedIds.length - 1] : -1;
      const prevGenBase =
        generated.length > 0 ? generated[generated.length - 1] : '';

      const adjusted = new Float32Array(vocabCount);
      for (let v = 0; v < vocabCount; v++) {
        let logit = cache.logits[offset + v] * neuralLogitScale;
        const candBase = this.tokenBaseWords[v] || this.vocab[v];

        // Condition logit directly on word weight slots (associative + contextual)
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

        // Boost verified transition continuity gently using clean base words
        const lastTok = seqLabels[seqLabels.length - 1];
        if (lastTok && this.trans[lastTok]?.[candBase]) {
          logit += Math.min(1.8, Math.log1p(this.trans[lastTok][candBase]) * 0.85);
        }

        // Apply unigram and bigram repetition penalties on both variant ID and surface base word
        if (prevGenId === v || (prevGenBase && prevGenBase === candBase)) {
          logit -= 4.2;
        } else if (
          (prevGenId >= 0 && generatedBigrams.has(`${prevGenId}:${v}`)) ||
          (prevGenBase && generatedBaseBigrams.has(`${prevGenBase}:${candBase}`))
        ) {
          logit -= this.wordRepetitionMode === 'unique' ? 6.0 : 5.2;
        } else if (generatedIds.includes(v) || generated.includes(candBase)) {
          logit -= this.wordRepetitionMode === 'unique' ? 2.1 : 1.4;
        }

        adjusted[v] = logit / temperature;
      }

      // Top-K + Softmax sampling
      const candidates: Array<{ v: number; l: number }> = [];
      for (let v = 0; v < vocabCount; v++) {
        candidates.push({ v, l: adjusted[v] });
      }
      candidates.sort((a, b) => b.l - a.l);
      const sliced = candidates.slice(0, topK);

      const maxL = sliced[0].l;
      let sumE = 0;
      const probs = sliced.map((c) => {
        const p = Math.exp(c.l - maxL);
        sumE += p;
        return { v: c.v, p };
      });
      const invSum = 1 / Math.max(1e-9, sumE);

      const greediness = Math.max(0.55, 0.92 - profile.intelligenceScale * 0.25);
      let r = Math.random() * greediness;
      let chosen = sliced[0].v;
      let chosenProb = probs[0].p * invSum;

      for (const item of probs) {
        const normP = item.p * invSum;
        r -= normP;
        if (r <= 0) {
          chosen = item.v;
          chosenProb = normP;
          break;
        }
      }

      const word = this.tokenBaseWords[chosen] || this.vocab[chosen];
      if (!word) break;

      // Stop naturally if the decoder enters a previously emitted bigram loop after a full clause
      if (
        generated.length >= minClauseLen &&
        ((prevGenId >= 0 && generatedBigrams.has(`${prevGenId}:${chosen}`)) ||
          (prevGenBase && generatedBaseBigrams.has(`${prevGenBase}:${word}`)))
      ) {
        break;
      }

      const lastTokForEnd = seqLabels[seqLabels.length - 1];
      const hasTransition = Boolean(lastTokForEnd && this.trans[lastTokForEnd]?.[word]);
      if (generated.length >= minClauseLen && !hasTransition && chosenProb < 0.3) {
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

      if (generated.length >= minClauseLen + 4 && chosenProb < 0.08) {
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

    let text = `${report.selfIdentitySummary} مستوى نضج الرد الحالي: ${profile.tierLabel} (مدى ${profile.maxNewTokens} كلمة و${profile.historyTurns} رسائل سياق). أقوى مفرداتي حالياً: ${topWordsStr}. أتممت ${report.evolutionCycles} دورة تطوير ذاتي ومعدل الخسارة الحالي ${lastLoss}.`;

    if (query.includes('كيف') || query.includes('ترد') || query.includes('تتدرب')) {
      const policyText =
        this.wordRepetitionMode === 'unique'
          ? 'ولا أكرر الكلمة في القاموس بل أحدد خانات وزنها تلقائياً مع حفظ الأوزان السابقة'
          : `وأسمح بتكرار حتى ${this.maxRepeatsPerWord} نسخ سياقية لكل كلمة لتمييز معانيها بدقة عند الرد`;
      text +=
        ` أتدرب بالانتشار الخلفي الكامل عبر ${this.layersCount} طبقات × ${this.numHeads} رؤوس (بُعد ${this.dim}×${this.hiddenDim}) مع AdamW وRMSNorm، ${policyText}، ويتطور عمق ردي تلقائياً كلما زادت أبعاد الشبكة أو خانات الوزن.`;
    } else if (report.learningGaps.length > 0) {
      text += ` لدي حالياً ${report.learningGaps.length} فجوات تعلم مرصودة أعمل على تقويتها.`;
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
    generationMode: GenerationMode = 'adaptive'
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

    // Pure Autoregressive Neural Generation Mode scaled by capacity profile
    if (generationMode === 'generative') {
      const decoded = this.decodeAutoregressive(
        contextIds,
        contextLabels,
        qIds.length > 0 ? qIds : combinedKnownIds,
        profile.maxNewTokens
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
        confidence: conf,
        thinkingSteps: this.buildNeuralThinkingSteps(
          query,
          recentTurns.length,
          contextLabels,
          attnMatrix,
          topPreds,
          'neural_generative',
          conf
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
        profile.maxNewTokens
      );
      if (decoded.text) {
        const conf = Math.max(0.25, decoded.confidence);
        return {
          text: decoded.text,
          example: top.example,
          score: top.score,
          mode: 'neural_generative',
          confidence: conf,
          thinkingSteps: this.buildNeuralThinkingSteps(
            query,
            recentTurns.length,
            contextLabels,
            attnMatrix,
            topPreds,
            'neural_generative',
            conf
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
          Math.max(6, Math.round(6 + profile.intelligenceScale * 8))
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
      confidence,
      thinkingSteps: this.buildNeuralThinkingSteps(
        query,
        recentTurns.length,
        contextLabels,
        attnMatrix,
        topPreds,
        mode,
        confidence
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
    this.learningGaps = [];
    this.lastSelfAction =
      'النموذج فارغ (0 وزن) — يبدأ التعرّف الذاتي والتطوير بعد أول تدريب';
    this.trans = {};
    this.examples = [];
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

    if (state.layers.length > 0 || state.vocab.length > 0) {
      this.ensureWeightsInitialized();
      if (state.vocabCapacity > this.vocabCapacity) {
        this.ensureCapacity(state.vocabCapacity - 1);
      }
      if (state.W_emb.length > 0) {
        this.W_emb.set(state.W_emb.slice(0, this.W_emb.length));
      }
      if (state.W_pos.length > 0) {
        this.W_pos.set(state.W_pos.slice(0, this.W_pos.length));
      }
      if (state.W_head.length > 0) {
        this.W_head.set(state.W_head.slice(0, this.W_head.length));
      }
      if (state.lnFinal.length > 0) {
        this.lnFinal.set(state.lnFinal.slice(0, this.lnFinal.length));
      }
      if (state.W_subword.length > 0) {
        this.W_subword.set(state.W_subword.slice(0, this.W_subword.length));
      }
      state.layers.forEach((sl, idx) => {
        const target = this.layers[idx];
        if (!target) return;
        target.Wq.set(sl.Wq.slice(0, target.Wq.length));
        target.Wk.set(sl.Wk.slice(0, target.Wk.length));
        target.Wv.set(sl.Wv.slice(0, target.Wv.length));
        target.Wo.set(sl.Wo.slice(0, target.Wo.length));
        target.m1.set(sl.m1.slice(0, target.m1.length));
        target.m2.set(sl.m2.slice(0, target.m2.length));
        target.ln1.set(sl.ln1.slice(0, target.ln1.length));
        target.ln2.set(sl.ln2.slice(0, target.ln2.length));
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

  public async exportZipBlob(
    persona: string,
    memory: Array<{ role: 'user' | 'ai'; text: string }>
  ): Promise<Blob> {
    const zip = new JSZip();
    const cleanArray = (arr: Float32Array): number[] =>
      Array.from(arr, (v) => (Number.isNaN(v) ? 0 : Number(v.toFixed(5))));

    const modelPayload: ExportedModelJson = {
      arch: 'like-me-neural-v2',
      vocab_size: this.slots,
      dim: this.dim,
      context: this.contextLength,
      layers: this.layersCount,
      num_heads: this.numHeads,
      hidden_dim: this.hiddenDim,
      subword_buckets: this.subwordBuckets,
      vocab: this.vocab,
      memory,
      persona,
      total_train: this.totalTrain,
      total_weights: this.getTotalWeights(),
      repeated_word_updates: this.repeatedWordUpdates,
      evolution_cycles: this.evolutionCycles,
      word_repetition_mode: this.wordRepetitionMode,
      max_repeats_per_word: this.maxRepeatsPerWord,
      token_base_words: this.tokenBaseWords,
      examples: this.examples,
      trans: this.trans,
      slots: this.slots,
      rounds: this.rounds,
    };

    const weightsPayload: ExportedWeightsJson = {
      W_emb: cleanArray(this.W_emb),
      W_pos: cleanArray(this.W_pos),
      W_head: cleanArray(this.W_head),
      ln_final: cleanArray(this.lnFinal),
      W_subword: cleanArray(this.W_subword),
      word_extra_slots: this.wordExtraSlots.map((slotMap) =>
        Array.from(slotMap.entries()).map(([slotIdx, val]) => [
          slotIdx,
          Number(val.toFixed(5)),
        ])
      ),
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

    zip.file('model.json', JSON.stringify(modelPayload, null, 2));
    zip.file('weights.json', JSON.stringify(weightsPayload));

    return zip.generateAsync({ type: 'blob' });
  }

  public applyImportedModel(
    modelData: Partial<ExportedModelJson>,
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

export async function parseImportedModelFile(file: File): Promise<{
  modelData: Partial<ExportedModelJson>;
  weightsData?: Partial<ExportedWeightsJson>;
}> {
  if (file.name.toLowerCase().endsWith('.zip')) {
    const zip = await JSZip.loadAsync(file);
    const modelFile = zip.file('model.json');
    if (!modelFile) {
      throw new Error('ملف ZIP لا يحتوي على model.json');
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

  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<ExportedModelJson>;
  return { modelData: parsed };
}
