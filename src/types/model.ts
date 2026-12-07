export interface TransformerLayer {
  Wq: Float32Array;
  Wk: Float32Array;
  Wv: Float32Array;
  Wo: Float32Array;
  m1: Float32Array;
  m2: Float32Array;
  ln1: Float32Array;
  ln2: Float32Array;
}

export interface LearnedExample {
  qText: string;
  aText: string;
  qWords: string[];
  aWords: string[];
  weight: number;
}

export type TransitionMap = Record<string, Record<string, number>>;

export interface NetworkArchitectureConfig {
  dim: number;
  numHeads: number;
  layersCount: number;
  hiddenDim: number;
  contextLength: number;
  subwordBuckets: number;
}

export type ScaleTierCategory =
  | 'browser_executable'
  | 'server_cluster'
  | 'frontier_cluster'
  | 'human_brain_equivalent';

export interface ArchitectureScaleAssessment {
  config: NetworkArchitectureConfig;
  sharedParams: number;
  adamWBytes: number;
  bf16Bytes: number;
  requiredH100Gpus: number;
  humanBrainSynapseRatio: number;
  browserExecutable: boolean;
  tierCategory: ScaleTierCategory;
  tierLabel: string;
  blockingReasons: string[];
}

export interface ReplyCapacityProfile {
  networkScale: number;
  slotScale: number;
  maturityScale: number;
  intelligenceScale: number;
  activeEmbDimsPerWord: number;
  extraSlotsPerToken: number;
  historyTurns: number;
  tokensPerTurn: number;
  maxNewTokens: number;
  temperature: number;
  topK: number;
  maxBridgeChains: number;
  maxChainLength: number;
  neuralScoreWeight: number;
  slotScoreWeight: number;
  canNeuralExpandBriefMatch: boolean;
  wordRepetitionMode: WordRepetitionMode;
  maxRepeatsPerWord: number;
  repetitionBoostLabel: string;
  tierLabel: string;
}

export type WordRepetitionMode = 'unique' | 'allow_repeat';

export type ModelAutoProfileId =
  | 'small'
  | 'market'
  | 'human'
  | 'gemini4_hydrogen'
  | 'custom';

export interface Gemini4HydrogenTemplateOptions {
  reasoningTier: 'balanced' | 'deep_step_by_step' | 'max_precision';
  decodingProfile: 'conversational_top_p' | 'code_math_greedy' | 'zero_repeat_contrastive';
  trainingPipeline: 'gemini4_curriculum' | 'dual_self_online' | 'sft_structured' | 'dpo_aligned';
  strictGrounding: boolean;
}

export interface ModelAutoProfile {
  id: Exclude<ModelAutoProfileId, 'custom'>;
  label: string;
  subtitle: string;
  description: string;
  architecture: NetworkArchitectureConfig;
  slots: number;
  rounds: number;
  wordRepetitionMode: WordRepetitionMode;
  maxRepeatsPerWord: number;
  generationMode: GenerationMode;
  autoEvolveEnabled: boolean;
  decodingOptions?: DecodingOptions;
  trainingMethod?: TrainingMethod;
  onlineLearningEnabled?: boolean;
  strictGrounding?: boolean;
  persona?: string;
  macroReferenceId?: 'market_70b' | 'human_brain' | 'gemini4_frontier';
}

export type GenerationMode =
  | 'gemini4_hydrogen'
  | 'adaptive'
  | 'generative'
  | 'weight_only';

export type TrainingMethod =
  | 'self_supervised'
  | 'supervised'
  | 'rlhf'
  | 'dpo'
  | 'online'
  | 'gemini4_hydrogen';

export type DecodingMethod =
  | 'greedy'
  | 'beam_search'
  | 'random_sampling'
  | 'top_k'
  | 'top_p'
  | 'contrastive_search';

export interface DecodingOptions {
  method: DecodingMethod;
  temperature: number;
  topK: number;
  topP: number;
  beamWidth: number;
  contrastiveAlpha: number;
}

export type ReplyStrategy =
  | 'trained_match'
  | 'neural_evolved'
  | 'neural_generative'
  | 'gemini4_reasoning'
  | 'self_awareness';

export interface MemoryMessage {
  id: string;
  role: 'user' | 'ai';
  text: string;
  queryContext?: string;
  thinkingSteps?: string[];
  matchedExample?: {
    qText: string;
    aText: string;
    weight: number;
  };
  replyStrategy?: ReplyStrategy;
  decodingMethod?: DecodingMethod;
  feedbackVote?: 'up' | 'down';
  dpoPair?: {
    altText: string;
    chosen: 'primary' | 'alternative' | null;
  };
  confidence?: number;
  timestamp: string;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  message: string;
  level: 'info' | 'success' | 'warn' | 'error';
}

export interface TopWeightedWord {
  word: string;
  hits: number;
  activeSlots: number;
}

export type CognitiveMetricId =
  | 'ego'
  | 'consciousness'
  | 'perception'
  | 'thinking'
  | 'analysis'
  | 'reasoning'
  | 'deduction'
  | 'selfCorrection';

export interface CognitiveMetricItem {
  id: CognitiveMetricId;
  score: number;
  driverSummary: string;
}

export type ModelCapabilityId =
  | 'transformer_backprop'
  | 'polysemy_slots'
  | 'multi_decoding'
  | 'curriculum_training'
  | 'strict_grounding'
  | 'sparse_warehouse'
  | 'self_evolution'
  | 'bilingual_context';

export interface ModelCapabilityItem {
  id: ModelCapabilityId;
  active: boolean;
  metricValue: string;
}

export type ModelSkillId =
  | 'reasoning_analysis'
  | 'software_engineering'
  | 'anti_hallucination'
  | 'science_causality'
  | 'math_logic'
  | 'dialogue_expression';

export interface ModelSkillItem {
  id: ModelSkillId;
  score: number;
  matchedExamples: number;
  avgWeight: number;
}

export interface LearnedLanguageItem {
  code: string;
  name: string;
  nativeName: string;
  wordCount: number;
  proficiency: number;
}

export interface ModelCognitiveReport {
  overallIndex: number;
  cognitiveTier: 'dormant' | 'awakening' | 'operational' | 'advanced' | 'frontier';
  metrics: CognitiveMetricItem[];
  capabilities: ModelCapabilityItem[];
  skills: ModelSkillItem[];
  learnedLanguages: LearnedLanguageItem[];
  languageDialogueLevel: number;
  translationLevel: number;
  queryComprehensionLevel: number;
  strengthsSummary: string;
  limitsSummary: string;
}

export interface SelfEvolutionReport {
  selfRecognized: boolean;
  autoEvolveEnabled: boolean;
  evolutionCycles: number;
  skillLevel: number;
  weakExamplesCount: number;
  topWords: TopWeightedWord[];
  learningGaps: string[];
  lastSelfAction: string;
  selfIdentitySummary: string;
  cognitiveReport: ModelCognitiveReport;
}

export interface ModelSnapshot {
  vocabCount: number;
  slots: number;
  perWordSlots: number;
  totalWordSlotCapacity: number;
  activeWordSlotsCount: number;
  sharedTransformerWeights: number;
  rounds: number;
  totalWeights: number;
  totalTrain: number;
  repeatedWordUpdates: number;
  lastLoss: number | null;
  lossHistory: number[];
  memoryCount: number;
  examplesCount: number;
  transitionsCount: number;
  dim: number;
  contextLength: number;
  hiddenDim: number;
  layersCount: number;
  numHeads: number;
  subwordBuckets: number;
  wordRepetitionMode: WordRepetitionMode;
  maxRepeatsPerWord: number;
  uniqueBaseWordsCount: number;
  repeatedVariantsCount: number;
  replyCapacityTier: string;
  replyIntelligencePercent: number;
  activeTrainingMethod: TrainingMethod;
  onlineLearningEnabled: boolean;
  rlhfFeedbackCount: number;
  dpoPairsCount: number;
  warehouseStats: SparseWarehouseStats;
  selfReport: SelfEvolutionReport;
}

export type WarehouseFormatId = 'standard' | 'gemini4_hydrogen';

export interface SparseWarehouseStats {
  storedSparseWeights: number;
  prunedWeakWeights: number;
  pruneThreshold: number;
  denseEquivalentCount: number;
  estimatedSparseBytes: number;
  estimatedDenseBytes: number;
  graphNodesCount: number;
  graphEdgesCount: number;
  ragDocsCount: number;
  curriculumShardsCount: number;
  replayBufferCount: number;
  alignmentPairsCount: number;
}

export interface TrainingProgress {
  active: boolean;
  percent: number;
  done: number;
  total: number;
  currentRound: number;
  totalRounds: number;
  slots: number;
  currentLoss: number | null;
  trainingMethod?: TrainingMethod;
}

export interface GenerationResult {
  text: string;
  example: LearnedExample;
  score: number;
  mode: ReplyStrategy;
  decodingMethod?: DecodingMethod;
  confidence: number;
  thinkingSteps: string[];
}

export interface ExportedModelJson {
  arch: string;
  vocab_size: number;
  dim: number;
  context: number;
  layers: number;
  num_heads?: number;
  hidden_dim?: number;
  subword_buckets?: number;
  vocab: string[];
  memory: Array<{ role: 'user' | 'ai'; text: string }>;
  persona: string;
  total_train: number;
  total_weights: number;
  repeated_word_updates?: number;
  evolution_cycles?: number;
  word_repetition_mode?: WordRepetitionMode;
  max_repeats_per_word?: number;
  token_base_words?: string[];
  examples: LearnedExample[];
  trans: TransitionMap;
  slots: number;
  rounds: number;
}

export interface ExportedWeightsJson {
  W_emb: number[];
  W_pos: number[];
  W_head: number[];
  ln_final?: number[];
  W_subword?: number[];
  word_extra_slots?: Array<Array<[number, number]>>;
  layers: Array<{
    Wq: number[];
    Wk: number[];
    Wv: number[];
    Wo?: number[];
    m1: number[];
    m2: number[];
    ln1?: number[];
    ln2?: number[];
  }>;
}

export interface SerializedEngineState {
  slots: number;
  rounds: number;
  dim: number;
  numHeads: number;
  layersCount: number;
  hiddenDim: number;
  contextLength: number;
  subwordBuckets: number;
  vocabCapacity: number;
  vocab: string[];
  wordRepetitionMode: WordRepetitionMode;
  maxRepeatsPerWord: number;
  tokenBaseWords: string[];
  variantContextSigs: number[];
  lossHistory: number[];
  totalTrain: number;
  repeatedWordUpdates: number;
  evolutionCycles: number;
  autoEvolveEnabled: boolean;
  trainingMethod?: TrainingMethod;
  onlineLearningEnabled?: boolean;
  rlhfFeedbackCount?: number;
  dpoPairsCount?: number;
  strictGroundingEnabled?: boolean;
  learningGaps: string[];
  lastSelfAction: string;
  wordHits: number[];
  trans: TransitionMap;
  examples: LearnedExample[];
  wordExtraSlots: Array<Array<[number, number]>>;
  W_emb: Float32Array | number[];
  W_pos: Float32Array | number[];
  W_head: Float32Array | number[];
  lnFinal: Float32Array | number[];
  W_subword: Float32Array | number[];
  layers: Array<{
    Wq: Float32Array | number[];
    Wk: Float32Array | number[];
    Wv: Float32Array | number[];
    Wo: Float32Array | number[];
    m1: Float32Array | number[];
    m2: Float32Array | number[];
    ln1: Float32Array | number[];
    ln2: Float32Array | number[];
  }>;
}

export type NetworkPhase = 'idle' | 'training' | 'thinking' | 'answering';

export interface TokenPrediction {
  word: string;
  prob: number;
}

export interface AutoSlotUpdateSample {
  word: string;
  wordId: number;
  selectedSlots: number[];
  preservedSlotsCount: number;
}

export interface NetworkTelemetry {
  initialized: boolean;
  stepId: number;
  activeTokens: string[];
  layerEnergies: number[];
  edgeMatrices: number[][][];
  attentionTokens: string[];
  attentionMatrix: number[][];
  topPredictions: TokenPrediction[];
  autoUpdatedSlots: AutoSlotUpdateSample[];
}

export interface DiskWarehouseFileEntry {
  path: string;
  sizeBytes: number;
  updatedAt: string;
}

export interface TrainingDiskConfig {
  slots: number;
  rounds: number;
  wordRepetitionMode: WordRepetitionMode;
  maxRepeatsPerWord: number;
  trainingMethod: TrainingMethod;
  onlineLearningEnabled: boolean;
  savedAt: string;
}

export interface AppWorkspaceSettings {
  lang: string;
  persona: string;
  generationMode: GenerationMode;
  decodingOptions: DecodingOptions;
  architecture: NetworkArchitectureConfig;
  autoEvolveEnabled: boolean;
  strictGroundingEnabled: boolean;
  slots: number;
  rounds: number;
  wordRepetitionMode: WordRepetitionMode;
  maxRepeatsPerWord: number;
  trainingMethod: TrainingMethod;
  onlineLearningEnabled: boolean;
  updatedAt: string;
}

export interface DiskWarehouseStatus {
  diskAvailable: boolean;
  exists: boolean;
  folderPath: string;
  warehouseFormat: WarehouseFormatId;
  filesCount: number;
  totalDiskBytes: number;
  savedAt: string | null;
  vocabCount: number;
  examplesCount: number;
  files: DiskWarehouseFileEntry[];
  zipFolderPath: string;
  zipFiles: DiskWarehouseFileEntry[];
  trainingFolderPath: string;
  trainingFiles: DiskWarehouseFileEntry[];
  appStateFolderPath: string;
  appStateFiles: DiskWarehouseFileEntry[];
  reportsFolderPath: string;
  reportsFiles: DiskWarehouseFileEntry[];
}

