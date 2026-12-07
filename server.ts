import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildThinkingSteps,
  clampMaxRepeats,
  clampRounds,
  clampSlots,
  DEFAULT_DECODING_OPTIONS,
  DEFAULT_PERSONA,
  formatBytesCompact,
  formatCompactCountAr,
  LikeMeEngine,
  parseImportedZipArchive,
} from './src/engine/likeMeEngine.ts';
import type {
  AppWorkspaceSettings,
  ArchitectureScaleAssessment,
  DecodingOptions,
  DiskWarehouseFileEntry,
  DiskWarehouseStatus,
  ExportedModelJson,
  GenerationMode,
  LogEntry,
  MemoryMessage,
  NetworkArchitectureConfig,
  SerializedEngineState,
  TrainingMethod,
  TrainingProgress,
  WarehouseFormatId,
  WordRepetitionMode,
} from './src/types/model.ts';
import { DICTIONARIES, type AppLanguage } from './src/types/i18n.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WAREHOUSE_DIR = path.resolve(__dirname, 'src', 'warehouse');
const WAREHOUSE_ZIP_DIR = path.resolve(__dirname, 'src', 'warehouse-zips');
const TRAINING_DIR = path.resolve(__dirname, 'src', 'training');
const APP_STATE_DIR = path.resolve(__dirname, 'src', 'app-state');
const REPORTS_DIR = path.resolve(__dirname, 'src', 'reports');
const DIST_DIR = path.resolve(__dirname, 'dist');
const PORT = Number(process.env.PORT) || 3000;

function resolveSafeInDir(baseDir: string, relPath: string): string | null {
  if (!relPath || typeof relPath !== 'string') return null;
  const cleaned = relPath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!cleaned || cleaned.includes('..')) return null;
  const resolved = path.resolve(baseDir, cleaned);
  if (!resolved.startsWith(baseDir + path.sep) && resolved !== baseDir) {
    return null;
  }
  return resolved;
}

function resolveSafeWarehousePath(relPath: string): string | null {
  return resolveSafeInDir(WAREHOUSE_DIR, relPath);
}

function resolveSafeTrainingPath(relPath: string): string | null {
  return resolveSafeInDir(TRAINING_DIR, relPath);
}

function resolveSafeAppStatePath(relPath: string): string | null {
  return resolveSafeInDir(APP_STATE_DIR, relPath);
}

function resolveSafeReportPath(filename: string): string | null {
  if (!filename || typeof filename !== 'string') return null;
  const cleaned = path.basename(filename.trim());
  if (
    !cleaned ||
    cleaned === '.' ||
    cleaned === '..' ||
    cleaned.includes('..') ||
    cleaned.includes('/') ||
    cleaned.includes('\\')
  ) {
    return null;
  }
  const lower = cleaned.toLowerCase();
  if (!lower.endsWith('.json') && !lower.endsWith('.md') && !lower.endsWith('.txt')) {
    return null;
  }
  const resolved = path.resolve(REPORTS_DIR, cleaned);
  if (!resolved.startsWith(REPORTS_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

function resolveSafeZipPath(filename: string): string | null {
  if (!filename || typeof filename !== 'string') return null;
  const cleaned = path.basename(filename.trim());
  if (
    !cleaned ||
    cleaned === '.' ||
    cleaned === '..' ||
    cleaned.includes('..') ||
    cleaned.includes('/') ||
    cleaned.includes('\\') ||
    !cleaned.toLowerCase().endsWith('.zip')
  ) {
    return null;
  }
  const resolved = path.resolve(WAREHOUSE_ZIP_DIR, cleaned);
  if (!resolved.startsWith(WAREHOUSE_ZIP_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

async function ensureWarehouseDir(): Promise<void> {
  await Promise.all([
    fs.mkdir(WAREHOUSE_DIR, { recursive: true }),
    fs.mkdir(WAREHOUSE_ZIP_DIR, { recursive: true }),
    fs.mkdir(TRAINING_DIR, { recursive: true }),
    fs.mkdir(APP_STATE_DIR, { recursive: true }),
    fs.mkdir(REPORTS_DIR, { recursive: true }),
  ]);
}

async function collectWarehouseFiles(
  dir: string,
  baseDir = dir
): Promise<DiskWarehouseFileEntry[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const results: DiskWarehouseFileEntry[] = [];

  for (const entry of entries) {
    if (entry.name === '.gitkeep') continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const nested = await collectWarehouseFiles(fullPath, baseDir);
      results.push(...nested);
    } else if (entry.isFile()) {
      const stat = await fs.stat(fullPath);
      const rel = path.relative(baseDir, fullPath).replace(/\\/g, '/');
      results.push({
        path: rel,
        sizeBytes: stat.size,
        updatedAt: stat.mtime.toISOString(),
      });
    }
  }
  return results;
}

async function readJsonSafe<T>(filePath: string): Promise<T | null> {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

let cachedStatus: DiskWarehouseStatus | null = null;
function invalidateStatusCache(): void {
  cachedStatus = null;
}

async function getWarehouseStatus(forceRefresh = false): Promise<DiskWarehouseStatus> {
  if (!forceRefresh && cachedStatus) {
    return cachedStatus;
  }
  await ensureWarehouseDir();
  const [files, zipEntries, trainingEntries, appStateEntries, reportsEntries] =
    await Promise.all([
      collectWarehouseFiles(WAREHOUSE_DIR),
      collectWarehouseFiles(WAREHOUSE_ZIP_DIR),
      collectWarehouseFiles(TRAINING_DIR),
      collectWarehouseFiles(APP_STATE_DIR),
      collectWarehouseFiles(REPORTS_DIR),
    ]);
  files.sort((a, b) => a.path.localeCompare(b.path));
  trainingEntries.sort((a, b) => a.path.localeCompare(b.path));
  appStateEntries.sort((a, b) => a.path.localeCompare(b.path));
  reportsEntries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const zipFiles = zipEntries
    .filter((f) => f.path.toLowerCase().endsWith('.zip'))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const totalDiskBytes = files.reduce((acc, f) => acc + f.sizeBytes, 0);

  const cfg = await readJsonSafe<{
    warehouse_format?: WarehouseFormatId;
    vocab_size?: number;
    saved_at?: string;
  }>(path.join(WAREHOUSE_DIR, 'config.json'));

  const mem = await readJsonSafe<{ saved_at?: string }>(
    path.join(WAREHOUSE_DIR, 'cache', 'memory.json')
  );

  const ex = await readJsonSafe<unknown[]>(
    path.join(WAREHOUSE_DIR, 'rag', 'docs', 'examples-store.json')
  );

  const exists = Boolean(cfg);
  const latestFileTime =
    files.length > 0
      ? files.reduce(
          (max, f) => (f.updatedAt > max ? f.updatedAt : max),
          files[0].updatedAt
        )
      : null;

  const status: DiskWarehouseStatus = {
    diskAvailable: true,
    exists,
    folderPath: 'src/warehouse',
    warehouseFormat: cfg?.warehouse_format === 'standard' ? 'standard' : 'gemini4_hydrogen',
    filesCount: files.length,
    totalDiskBytes,
    savedAt: mem?.saved_at || cfg?.saved_at || latestFileTime,
    vocabCount: cfg?.vocab_size ?? 0,
    examplesCount: Array.isArray(ex) ? ex.length : 0,
    files,
    zipFolderPath: 'src/warehouse-zips',
    zipFiles,
    trainingFolderPath: 'src/training',
    trainingFiles: trainingEntries,
    appStateFolderPath: 'src/app-state',
    appStateFiles: appStateEntries,
    reportsFolderPath: 'src/reports',
    reportsFiles: reportsEntries,
  };
  cachedStatus = status;
  return status;
}

function parseCsvLineSimple(line: string): string[] {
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

interface TensorSliceMeta {
  key: string;
  offsetBytes: number;
  length: number;
}

function formatNowServer(): string {
  return new Date().toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getDefaultZipFilenameServer(
  warehouseFormat: WarehouseFormatId = 'gemini4_hydrogen'
): string {
  return warehouseFormat === 'gemini4_hydrogen'
    ? 'gemini4-hydrogen-warehouse.zip'
    : 'مشروع-50000.zip';
}

const serverEngine = new LikeMeEngine();
let serverHydrated = false;
let serverLang: AppLanguage = 'ar';
let serverPersona: string = DEFAULT_PERSONA;
let serverGenerationMode: GenerationMode = 'adaptive';
let serverDecodingOptions: DecodingOptions = { ...DEFAULT_DECODING_OPTIONS };
let serverTrainText = '';
let serverWarehouseFormat: WarehouseFormatId = 'gemini4_hydrogen';
let serverMessages: MemoryMessage[] = [];
let serverLogs: LogEntry[] = [
  {
    id: 'init',
    timestamp: formatNowServer(),
    message:
      'منصة الذكاء الاصطناعي الفائق جاهزة — الخلفية تعمل على السيرفر والمخزن محلي بالكامل.',
    level: 'info',
  },
];

let serverTrainingShouldStop = false;
let serverTrainingProgress: TrainingProgress = {
  active: false,
  percent: 0,
  done: 0,
  total: 0,
  currentRound: 0,
  totalRounds: 1,
  slots: 50000,
  currentLoss: null,
};

function appendServerLog(
  message: string,
  level: LogEntry['level'] = 'info'
): void {
  serverLogs = [
    ...serverLogs,
    {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: formatNowServer(),
      message,
      level,
    },
  ].slice(-150);
}

async function loadWarehouseRawFromDisk(): Promise<{
  exists: boolean;
  warehouseFormat?: WarehouseFormatId;
  persona?: string;
  memory?: Array<{ role: 'user' | 'ai'; text: string }>;
  state?: SerializedEngineState;
}> {
  const cfg = await readJsonSafe<Record<string, unknown>>(
    path.join(WAREHOUSE_DIR, 'config.json')
  );
  if (!cfg) {
    return { exists: false };
  }

  const [vocabJson, sparseJson, manifestJson, examplesJson, memoryJson, checkpointJson] =
    await Promise.all([
      readJsonSafe<{
        id_to_word?: string[];
        token_base_words?: string[];
        variant_context_sigs?: number[];
        word_hits?: number[];
      }>(path.join(WAREHOUSE_DIR, 'vocab.json')),
      readJsonSafe<{
        entries?: Array<Array<[number, number]>>;
        vocab_capacity?: number;
        adam_step_count?: number;
      }>(path.join(WAREHOUSE_DIR, 'weights', 'weights_sparse.json')),
      readJsonSafe<{
        slices?: TensorSliceMeta[];
        layersCount?: number;
      }>(path.join(WAREHOUSE_DIR, 'weights', 'tensors_manifest.json')),
      readJsonSafe<unknown[]>(
        path.join(WAREHOUSE_DIR, 'rag', 'docs', 'examples-store.json')
      ),
      readJsonSafe<{
        persona?: string;
        memory?: Array<{ role: 'user' | 'ai'; text: string }>;
        learning_gaps?: string[];
        last_self_action?: string;
        online_learning_enabled?: boolean;
        rlhf_feedback_count?: number;
        dpo_pairs_count?: number;
      }>(path.join(WAREHOUSE_DIR, 'cache', 'memory.json')),
      readJsonSafe<{
        loss_history?: number[];
        auto_evolve_enabled?: boolean;
      }>(path.join(WAREHOUSE_DIR, 'training', 'checkpoint_manifest.json')),
    ]);

  let trans: Record<string, Record<string, number>> = {};
  const transitionsJson = await readJsonSafe<Record<string, Record<string, number>>>(
    path.join(WAREHOUSE_DIR, 'graph', 'transitions.json')
  );
  if (transitionsJson && typeof transitionsJson === 'object') {
    trans = transitionsJson;
  } else {
    try {
      const edgeCsv = await fs.readFile(
        path.join(WAREHOUSE_DIR, 'graph', 'graph_edges.csv'),
        'utf8'
      );
      const lines = edgeCsv.split(/\r?\n/).slice(1);
      for (const line of lines) {
        if (!line.trim()) continue;
        const [src, dst, , wStr] = parseCsvLineSimple(line);
        if (!src || !dst) continue;
        if (!trans[src]) trans[src] = {};
        const parsed = Number(wStr);
        trans[src][dst] =
          Number.isFinite(parsed) && parsed > 0
            ? Math.max(1, Math.round(parsed * 10))
            : 1;
      }
    } catch {
      // Ignore missing graph_edges.csv
    }
  }

  const sliceMap = new Map<string, number[]>();
  try {
    const binBuf = await fs.readFile(
      path.join(WAREHOUSE_DIR, 'weights', 'tensors.bin')
    );
    const slices = manifestJson?.slices ?? [];
    for (const s of slices) {
      const byteLen = s.length * 4;
      if (s.offsetBytes + byteLen <= binBuf.byteLength) {
        const view = new Float32Array(
          binBuf.buffer,
          binBuf.byteOffset + s.offsetBytes,
          s.length
        );
        sliceMap.set(s.key, Array.from(view));
      }
    }
  } catch {
    // Ignore if empty model had no tensors.bin
  }

  const layersCount = Number(cfg.layers ?? manifestJson?.layersCount ?? 4);
  const layers: SerializedEngineState['layers'] = [];
  for (let i = 0; i < layersCount; i++) {
    const Wq = sliceMap.get(`layer.${i}.Wq`);
    if (!Wq) break;
    layers.push({
      Wq,
      Wk: sliceMap.get(`layer.${i}.Wk`) ?? [],
      Wv: sliceMap.get(`layer.${i}.Wv`) ?? [],
      Wo: sliceMap.get(`layer.${i}.Wo`) ?? [],
      m1: sliceMap.get(`layer.${i}.m1`) ?? [],
      m2: sliceMap.get(`layer.${i}.m2`) ?? [],
      ln1: sliceMap.get(`layer.${i}.ln1`) ?? [],
      ln2: sliceMap.get(`layer.${i}.ln2`) ?? [],
    });
  }

  const vocabList = vocabJson?.id_to_word ?? [];
  const state: SerializedEngineState = {
    slots: Number(cfg.slots ?? 50000),
    rounds: Number(cfg.rounds ?? 1),
    dim: Number(cfg.dim ?? 64),
    numHeads: Number(cfg.num_heads ?? 4),
    layersCount: Number(cfg.layers ?? 4),
    hiddenDim: Number(cfg.hidden_dim ?? 256),
    contextLength: Number(cfg.context ?? 64),
    subwordBuckets: Number(cfg.subword_buckets ?? 256),
    vocabCapacity: Number(sparseJson?.vocab_capacity ?? vocabList.length),
    vocab: vocabList,
    wordRepetitionMode:
      cfg.word_repetition_mode === 'allow_repeat' ? 'allow_repeat' : 'unique',
    maxRepeatsPerWord: Number(cfg.max_repeats_per_word ?? 3),
    tokenBaseWords: vocabJson?.token_base_words ?? [],
    variantContextSigs: vocabJson?.variant_context_sigs ?? [],
    lossHistory: checkpointJson?.loss_history ?? [],
    totalTrain: Number(cfg.total_train ?? 0),
    repeatedWordUpdates: Number(cfg.repeated_word_updates ?? 0),
    evolutionCycles: Number(cfg.evolution_cycles ?? 0),
    autoEvolveEnabled: checkpointJson?.auto_evolve_enabled ?? true,
    trainingMethod: (cfg.training_method as TrainingMethod) ?? 'self_supervised',
    onlineLearningEnabled:
      (cfg.online_learning_enabled as boolean | undefined) ??
      memoryJson?.online_learning_enabled ??
      true,
    rlhfFeedbackCount: Number(
      cfg.rlhf_feedback_count ?? memoryJson?.rlhf_feedback_count ?? 0
    ),
    dpoPairsCount: Number(
      cfg.dpo_pairs_count ?? memoryJson?.dpo_pairs_count ?? 0
    ),
    strictGroundingEnabled: Boolean(cfg.strict_grounding_enabled ?? false),
    learningGaps: memoryJson?.learning_gaps ?? [],
    lastSelfAction:
      memoryJson?.last_self_action ??
      'تم تحميل النموذج والأوزان من مجلد المخزن المحلي src/warehouse/',
    wordHits: vocabJson?.word_hits ?? [],
    trans,
    examples: Array.isArray(examplesJson)
      ? (examplesJson as SerializedEngineState['examples'])
      : [],
    wordExtraSlots: sparseJson?.entries ?? [],
    W_emb: sliceMap.get('W_emb') ?? [],
    W_pos: sliceMap.get('W_pos') ?? [],
    W_head: sliceMap.get('W_head') ?? [],
    lnFinal: sliceMap.get('lnFinal') ?? [],
    W_subword: sliceMap.get('W_subword') ?? [],
    layers,
  };

  return {
    exists: true,
    warehouseFormat:
      cfg.warehouse_format === 'standard' ? 'standard' : 'gemini4_hydrogen',
    persona: memoryJson?.persona,
    memory: memoryJson?.memory ?? [],
    state,
  };
}

async function writeWarehouseFromEngine(
  formatOverride?: WarehouseFormatId
): Promise<{ ok: boolean; durationMs: number }> {
  const startedAt = Date.now();
  if (serverEngine.vocab.length === 0 && serverEngine.examples.length === 0) {
    return { ok: true, durationMs: 0 };
  }
  const targetFormat = formatOverride ?? serverWarehouseFormat;
  serverWarehouseFormat = targetFormat;
  const simplifiedMemory = serverMessages.slice(-100).map((m) => ({
    role: m.role,
    text: m.text,
  }));
  const payload = serverEngine.buildDiskWarehouseFiles(
    serverPersona,
    simplifiedMemory,
    targetFormat
  );
  await ensureWarehouseDir();
  const writes: Array<Promise<void>> = [];
  for (const [relPath, content] of Object.entries(payload.textFiles)) {
    const target = resolveSafeWarehousePath(relPath);
    if (!target) continue;
    writes.push(
      (async () => {
        await fs.mkdir(path.dirname(target), { recursive: true });
        await fs.writeFile(target, content, 'utf8');
      })()
    );
  }
  for (const [relPath, b64] of Object.entries(payload.binaryFilesBase64)) {
    const target = resolveSafeWarehousePath(relPath);
    if (!target) continue;
    writes.push(
      (async () => {
        await fs.mkdir(path.dirname(target), { recursive: true });
        await fs.writeFile(target, Buffer.from(b64, 'base64'));
      })()
    );
  }
  await Promise.all(writes);
  invalidateStatusCache();
  return { ok: true, durationMs: Date.now() - startedAt };
}

async function writeTrainingFromEngine(): Promise<void> {
  await ensureWarehouseDir();
  const files = serverEngine.buildDiskTrainingFiles(serverTrainText, {
    slots: clampSlots(serverEngine.slots),
    rounds: clampRounds(serverEngine.rounds),
    wordRepetitionMode: serverEngine.wordRepetitionMode,
    maxRepeatsPerWord: clampMaxRepeats(serverEngine.maxRepeatsPerWord),
    trainingMethod: serverEngine.trainingMethod,
    onlineLearningEnabled: serverEngine.onlineLearningEnabled,
    savedAt: new Date().toISOString(),
  });
  await Promise.all(
    Object.entries(files).map(async ([relPath, content]) => {
      const target = resolveSafeTrainingPath(relPath);
      if (!target) return;
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, content, 'utf8');
    })
  );
  invalidateStatusCache();
}

async function writeAppStateFromServer(): Promise<void> {
  await ensureWarehouseDir();
  const settings: AppWorkspaceSettings = {
    lang: serverLang,
    persona: serverPersona,
    generationMode: serverGenerationMode,
    decodingOptions: serverDecodingOptions,
    architecture: serverEngine.getArchitectureConfig(),
    autoEvolveEnabled: serverEngine.autoEvolveEnabled,
    strictGroundingEnabled: serverEngine.strictGroundingEnabled,
    slots: clampSlots(serverEngine.slots),
    rounds: clampRounds(serverEngine.rounds),
    wordRepetitionMode: serverEngine.wordRepetitionMode,
    maxRepeatsPerWord: clampMaxRepeats(serverEngine.maxRepeatsPerWord),
    trainingMethod: serverEngine.trainingMethod,
    onlineLearningEnabled: serverEngine.onlineLearningEnabled,
    updatedAt: new Date().toISOString(),
  };
  await Promise.all([
    fs.writeFile(
      path.join(APP_STATE_DIR, 'workspace_settings.json'),
      JSON.stringify(settings, null, 2),
      'utf8'
    ),
    fs.writeFile(
      path.join(APP_STATE_DIR, 'chat_history.json'),
      JSON.stringify(serverMessages, null, 2),
      'utf8'
    ),
    fs.writeFile(
      path.join(APP_STATE_DIR, 'operation_logs.json'),
      JSON.stringify(serverLogs, null, 2),
      'utf8'
    ),
  ]);
  invalidateStatusCache();
}

let bgTimer: ReturnType<typeof setTimeout> | null = null;
let bgPending = { warehouse: false, training: false, appState: false };
let bgChain: Promise<void> = Promise.resolve();

function scheduleServerDiskSave(opts: {
  warehouse?: boolean;
  training?: boolean;
  appState?: boolean;
}): void {
  if (opts.warehouse) bgPending.warehouse = true;
  if (opts.training) bgPending.training = true;
  if (opts.appState) bgPending.appState = true;
  if (bgTimer) clearTimeout(bgTimer);
  bgTimer = setTimeout(() => {
    bgTimer = null;
    const todo = { ...bgPending };
    bgPending = { warehouse: false, training: false, appState: false };
    bgChain = bgChain
      .then(async () => {
        if (todo.warehouse) await writeWarehouseFromEngine();
        if (todo.training) await writeTrainingFromEngine();
        if (todo.appState) await writeAppStateFromServer();
      })
      .catch((err) => {
        console.error('Background disk sync error:', err);
      });
  }, 120);
}

async function hydrateServerFromDisk(): Promise<void> {
  await ensureWarehouseDir();
  let corpusText: string | null = null;
  try {
    corpusText = await fs.readFile(path.join(TRAINING_DIR, 'corpus.txt'), 'utf8');
  } catch {
    corpusText = null;
  }

  const [whLoaded, trainCfg, appSettings, appMessages, appLogs] =
    await Promise.all([
      loadWarehouseRawFromDisk(),
      readJsonSafe<Record<string, unknown>>(
        path.join(TRAINING_DIR, 'training_config.json')
      ),
      readJsonSafe<Partial<AppWorkspaceSettings>>(
        path.join(APP_STATE_DIR, 'workspace_settings.json')
      ),
      readJsonSafe<MemoryMessage[]>(path.join(APP_STATE_DIR, 'chat_history.json')),
      readJsonSafe<LogEntry[]>(path.join(APP_STATE_DIR, 'operation_logs.json')),
    ]);

  serverEngine.reset();
  serverTrainText = '';
  serverMessages = [];

  if (appSettings) {
    if (typeof appSettings.lang === 'string' && appSettings.lang in DICTIONARIES) {
      serverLang = appSettings.lang as AppLanguage;
    }
    if (
      appSettings.generationMode === 'gemini4_hydrogen' ||
      appSettings.generationMode === 'adaptive' ||
      appSettings.generationMode === 'generative' ||
      appSettings.generationMode === 'weight_only'
    ) {
      serverGenerationMode = appSettings.generationMode;
    }
    if (appSettings.decodingOptions && typeof appSettings.decodingOptions === 'object') {
      serverDecodingOptions = {
        ...DEFAULT_DECODING_OPTIONS,
        ...appSettings.decodingOptions,
      };
    }
    if (typeof appSettings.persona === 'string' && appSettings.persona.trim()) {
      serverPersona = appSettings.persona;
    }
    if (typeof appSettings.autoEvolveEnabled === 'boolean') {
      serverEngine.autoEvolveEnabled = appSettings.autoEvolveEnabled;
    }
    if (typeof appSettings.strictGroundingEnabled === 'boolean') {
      serverEngine.strictGroundingEnabled = appSettings.strictGroundingEnabled;
    }
  }

  if (typeof corpusText === 'string') {
    serverTrainText = corpusText;
  }

  if (whLoaded.exists && whLoaded.state) {
    serverEngine.hydrateState(whLoaded.state);
    if (whLoaded.warehouseFormat) {
      serverWarehouseFormat = whLoaded.warehouseFormat;
    }
    if (whLoaded.persona) {
      serverPersona = whLoaded.persona;
    }
    if (Array.isArray(appMessages)) {
      serverMessages = appMessages;
    } else if (Array.isArray(whLoaded.memory)) {
      serverMessages = whLoaded.memory.map((item, idx) => ({
        id: `disk-${Date.now()}-${idx}`,
        role: item.role === 'user' ? 'user' : 'ai',
        text: item.text,
        timestamp: formatNowServer(),
      }));
    }
  } else {
    if (appSettings?.architecture && typeof appSettings.architecture === 'object') {
      serverEngine.setArchitectureConfig(appSettings.architecture);
    }
    const cfg = (trainCfg ?? appSettings) as Partial<AppWorkspaceSettings> | null;
    if (cfg) {
      if (typeof cfg.slots === 'number') {
        serverEngine.setSlotsPerWord(clampSlots(cfg.slots));
      }
      if (typeof cfg.rounds === 'number') {
        serverEngine.rounds = clampRounds(cfg.rounds);
      }
      if (
        cfg.wordRepetitionMode === 'unique' ||
        cfg.wordRepetitionMode === 'allow_repeat'
      ) {
        serverEngine.wordRepetitionMode = cfg.wordRepetitionMode;
      }
      if (typeof cfg.maxRepeatsPerWord === 'number') {
        serverEngine.maxRepeatsPerWord = clampMaxRepeats(cfg.maxRepeatsPerWord);
      }
      if (cfg.trainingMethod) {
        serverEngine.trainingMethod = cfg.trainingMethod;
      }
      if (typeof cfg.onlineLearningEnabled === 'boolean') {
        serverEngine.onlineLearningEnabled = cfg.onlineLearningEnabled;
      }
    }
    if (Array.isArray(appMessages)) {
      serverMessages = appMessages;
    }
  }

  if (Array.isArray(appLogs) && appLogs.length > 0) {
    serverLogs = appLogs.slice(-150);
  } else {
    if (whLoaded.exists && whLoaded.state) {
      appendServerLog(
        `تم تحميل النموذج والأوزان تلقائياً في خلفية السيرفر من src/warehouse/ (${serverEngine.vocab.length} كلمة · ${serverEngine.examples.length} مثال).`,
        'success'
      );
    }
    if (typeof corpusText === 'string' && corpusText.trim().length > 0) {
      appendServerLog(
        'تم استعادة نصوص وإعدادات التدريب تلقائياً من src/training/.',
        'info'
      );
    }
  }

  serverHydrated = true;
}

async function buildBootstrapPayload() {
  if (!serverHydrated) {
    await hydrateServerFromDisk();
  }
  const status = await getWarehouseStatus();
  return {
    snapshot: serverEngine.getSnapshot(serverMessages.length),
    telemetry: serverEngine.lastTelemetry,
    examples: serverEngine.examples,
    status,
    lang: serverLang,
    persona: serverPersona,
    generationMode: serverGenerationMode,
    decodingOptions: serverDecodingOptions,
    trainText: serverTrainText,
    slots: serverEngine.slots,
    rounds: serverEngine.rounds,
    wordRepetitionMode: serverEngine.wordRepetitionMode,
    maxRepeatsPerWord: serverEngine.maxRepeatsPerWord,
    trainingMethod: serverEngine.trainingMethod,
    onlineLearningEnabled: serverEngine.onlineLearningEnabled,
    messages: serverMessages,
    logs: serverLogs,
    progress: serverTrainingProgress,
  };
}

async function runServerBackgroundTraining(
  lines: string[],
  activeSlots: number,
  activeRounds: number,
  method: TrainingMethod
): Promise<void> {
  const total = lines.length * activeRounds;
  let done = 0;
  let latestLoss =
    serverEngine.lossHistory[serverEngine.lossHistory.length - 1] ?? 0;

  try {
    for (let r = 0; r < activeRounds; r++) {
      for (let i = 0; i < lines.length; i++) {
        if (serverTrainingShouldStop) break;
        latestLoss = serverEngine.trainLineWithMethod(lines[i], method);
        done += 1;
        if (done % 4 === 0 || done === total) {
          serverTrainingProgress = {
            active: true,
            percent: Math.round((done / total) * 100),
            done,
            total,
            currentRound: r + 1,
            totalRounds: activeRounds,
            slots: activeSlots,
            currentLoss: latestLoss,
            trainingMethod: method,
          };
          await new Promise<void>((resolve) => setImmediate(resolve));
        }
      }
      if (serverTrainingShouldStop) break;
    }

    if (serverTrainingShouldStop) {
      appendServerLog(
        `تم إيقاف التدريب في السيرفر عند الخطوة ${done} من ${total}.`,
        'warn'
      );
    } else {
      appendServerLog(
        `اكتمل التدريب في خلفية السيرفر — ${done} خطوة · ${activeRounds} جولة · ${activeSlots.toLocaleString('en-US')} خانة/كلمة · كلمات: ${serverEngine.vocab.length} · Loss: ${latestLoss.toFixed(3)}`,
        'success'
      );
      if (serverEngine.autoEvolveEnabled && serverEngine.vocab.length >= 2) {
        const evo = serverEngine.runSelfEvolutionCycle();
        if (evo.ran) {
          appendServerLog(evo.summary, 'info');
        }
      }
    }

    await Promise.all([
      writeWarehouseFromEngine(),
      writeTrainingFromEngine(),
      writeAppStateFromServer(),
    ]);
    await getWarehouseStatus(true);
  } catch (err) {
    appendServerLog(
      `حدث خطأ أثناء التدريب في السيرفر: ${err instanceof Error ? err.message : 'Unknown error'}`,
      'error'
    );
  } finally {
    serverTrainingProgress = {
      ...serverTrainingProgress,
      active: false,
      done,
      total,
      percent: serverTrainingShouldStop
        ? Math.round((done / Math.max(1, total)) * 100)
        : 100,
      currentLoss: latestLoss,
    };
  }
}

async function startServer() {
  await ensureWarehouseDir();
  await hydrateServerFromDisk();

  const app = express();
  app.use(express.json({ limit: '150mb' }));

  app.get('/api/warehouse/status', async (_req, res) => {
    try {
      const status = await getWarehouseStatus(true);
      res.json(status);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to inspect warehouse folder',
      });
    }
  });

  app.get('/api/engine/bootstrap', async (_req, res) => {
    try {
      const payload = await buildBootstrapPayload();
      res.json(payload);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to bootstrap engine',
      });
    }
  });

  app.post('/api/engine/train/start', async (req, res) => {
    try {
      if (serverTrainingProgress.active) {
        res.status(409).json({ error: 'Training is already running in server background' });
        return;
      }
      const body = req.body as {
        trainText?: string;
        slots?: number;
        rounds?: number;
        wordRepetitionMode?: WordRepetitionMode;
        maxRepeatsPerWord?: number;
        trainingMethod?: TrainingMethod;
        onlineLearningEnabled?: boolean;
      };
      if (typeof body?.trainText === 'string') {
        serverTrainText = body.trainText;
      }
      const trimmed = serverTrainText.trim();
      const lines = trimmed
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length > 2);

      if (lines.length === 0) {
        res.status(400).json({ error: 'No valid training lines (> 2 chars)' });
        return;
      }

      const activeSlots = clampSlots(body?.slots ?? serverEngine.slots);
      const activeRounds = clampRounds(body?.rounds ?? serverEngine.rounds);
      const activeMaxRepeats = clampMaxRepeats(
        body?.maxRepeatsPerWord ?? serverEngine.maxRepeatsPerWord
      );
      const activeMethod = body?.trainingMethod ?? serverEngine.trainingMethod;

      serverEngine.setSlotsPerWord(activeSlots);
      serverEngine.rounds = activeRounds;
      serverEngine.trainingMethod = activeMethod;
      if (typeof body?.onlineLearningEnabled === 'boolean') {
        serverEngine.onlineLearningEnabled = body.onlineLearningEnabled;
      }
      serverEngine.setWordRepetitionPolicy(
        body?.wordRepetitionMode ?? serverEngine.wordRepetitionMode,
        activeMaxRepeats
      );

      serverTrainingShouldStop = false;
      serverTrainingProgress = {
        active: true,
        percent: 0,
        done: 0,
        total: lines.length * activeRounds,
        currentRound: 1,
        totalRounds: activeRounds,
        slots: activeSlots,
        currentLoss: null,
        trainingMethod: activeMethod,
      };

      scheduleServerDiskSave({ training: true, appState: true });
      void runServerBackgroundTraining(lines, activeSlots, activeRounds, activeMethod);

      res.json({
        ok: true,
        progress: serverTrainingProgress,
        logs: serverLogs,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to start server training',
      });
    }
  });

  app.post('/api/engine/train/stop', (_req, res) => {
    serverTrainingShouldStop = true;
    res.json({ ok: true });
  });

  app.get('/api/engine/train/status', async (_req, res) => {
    try {
      const status = await getWarehouseStatus(false);
      res.json({
        progress: serverTrainingProgress,
        snapshot: serverEngine.getSnapshot(serverMessages.length),
        telemetry: serverEngine.lastTelemetry,
        examples: serverTrainingProgress.active ? undefined : serverEngine.examples,
        logs: serverLogs,
        status,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to read training status',
      });
    }
  });

  app.post('/api/engine/chat', async (req, res) => {
    try {
      const body = req.body as {
        query?: string;
        generationMode?: GenerationMode;
        decodingOptions?: DecodingOptions;
        onlineLearningEnabled?: boolean;
        persona?: string;
      };
      const query = typeof body?.query === 'string' ? body.query.trim() : '';
      if (!query) {
        res.status(400).json({ error: 'Missing query' });
        return;
      }

      if (body.generationMode) serverGenerationMode = body.generationMode;
      if (body.decodingOptions) serverDecodingOptions = body.decodingOptions;
      if (typeof body.onlineLearningEnabled === 'boolean') {
        serverEngine.onlineLearningEnabled = body.onlineLearningEnabled;
      }
      if (typeof body.persona === 'string') {
        serverPersona = body.persona;
      }

      const userMsg: MemoryMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: query,
        timestamp: formatNowServer(),
      };
      const withUser = [...serverMessages, userMsg].slice(-100);

      let replyText = '';
      let matchedInfo: MemoryMessage['matchedExample'];
      let steps: string[] = buildThinkingSteps(
        query,
        withUser.length,
        serverEngine.contextLength,
        serverEngine.layersCount,
        serverEngine.numHeads
      );
      let replyStrategy: MemoryMessage['replyStrategy'];
      let decodingMethod: MemoryMessage['decodingMethod'];
      let confidence: number | undefined;
      let shouldSaveWarehouse = false;

      if (serverEngine.vocab.length < 5) {
        replyText =
          'أنا فارغ الآن، ما تدربت بعد. درّبني بنص من عندك في استوديو التدريب، وبعدين اسألني، وبرد عليك من اللي علمتني إياه.';
      } else {
        const historyForContext = serverMessages.slice(-6).map((m) => ({
          role: m.role,
          text: m.text,
        }));
        if (serverEngine.onlineLearningEnabled) {
          const onlineRes = serverEngine.learnOnlineFromChatTurn(query);
          if (onlineRes.trained) {
            appendServerLog(onlineRes.summary, 'info');
            shouldSaveWarehouse = true;
          }
        }
        const gen = serverEngine.generateReply(
          query,
          historyForContext,
          serverGenerationMode,
          serverDecodingOptions
        );
        if (gen && gen.thinkingSteps.length > 0) {
          steps = gen.thinkingSteps;
        }
        if (gen && gen.text) {
          replyText = gen.text;
          replyStrategy = gen.mode;
          decodingMethod = gen.decodingMethod;
          confidence = gen.confidence;
          matchedInfo = {
            qText: gen.example.qText,
            aText: gen.example.aText,
            weight: gen.example.weight,
          };
          serverEngine.inspectText(replyText);
        } else {
          replyText =
            'فهمت سؤالك، بس ما عندي جواب واضح بعد، درّبني أكثر على هذا الموضوع وبرد عليك أحسن.';
        }
        const evoAction = serverEngine.evolveFromChat(query, gen);
        if (evoAction) {
          appendServerLog(evoAction, 'info');
          shouldSaveWarehouse = true;
        }
      }

      const aiMsg: MemoryMessage = {
        id: `a-${Date.now() + 1}`,
        role: 'ai',
        text: replyText,
        queryContext: query,
        thinkingSteps: steps,
        matchedExample: matchedInfo,
        replyStrategy,
        decodingMethod,
        confidence,
        timestamp: formatNowServer(),
      };

      serverMessages = [...withUser, aiMsg].slice(-100);
      appendServerLog(`سألت: "${query}" — رد بعد تفكير: "${replyText}"`, 'info');
      scheduleServerDiskSave({
        warehouse: shouldSaveWarehouse || serverEngine.vocab.length > 0,
        appState: true,
      });

      const status = await getWarehouseStatus(false);
      res.json({
        userMsg,
        aiMsg,
        messages: serverMessages,
        snapshot: serverEngine.getSnapshot(serverMessages.length),
        telemetry: serverEngine.lastTelemetry,
        examples: serverEngine.examples,
        logs: serverLogs,
        status,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Chat inference failed',
      });
    }
  });

  app.post('/api/engine/rlhf', async (req, res) => {
    try {
      const body = req.body as { msgId?: string; positive?: boolean };
      const target = serverMessages.find((m) => m.id === body?.msgId);
      if (!target || target.role !== 'ai') {
        res.status(404).json({ error: 'Target AI message not found' });
        return;
      }
      const positive = Boolean(body?.positive);
      const fb = serverEngine.applyRlhfFeedback(
        target.queryContext || '',
        target.text,
        positive
      );
      serverMessages = serverMessages.map((m) =>
        m.id === body.msgId ? { ...m, feedbackVote: positive ? 'up' : 'down' } : m
      );
      appendServerLog(fb.summary, positive ? 'success' : 'warn');
      scheduleServerDiskSave({ warehouse: true, training: true, appState: true });
      const status = await getWarehouseStatus(false);
      res.json({
        messages: serverMessages,
        snapshot: serverEngine.getSnapshot(serverMessages.length),
        telemetry: serverEngine.lastTelemetry,
        examples: serverEngine.examples,
        logs: serverLogs,
        status,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'RLHF feedback failed',
      });
    }
  });

  app.post('/api/engine/dpo/candidate', (req, res) => {
    try {
      const body = req.body as { msgId?: string; generationMode?: GenerationMode };
      const idx = serverMessages.findIndex((m) => m.id === body?.msgId);
      if (idx < 0 || serverMessages[idx].role !== 'ai') {
        res.status(404).json({ error: 'Target AI message not found' });
        return;
      }
      const target = serverMessages[idx];
      const history = serverMessages
        .slice(Math.max(0, idx - 6), idx)
        .map((m) => ({ role: m.role, text: m.text }));
      const altText = serverEngine.generateDpoCandidate(
        target.queryContext || '',
        target.text,
        history,
        body?.generationMode ?? serverGenerationMode
      );
      serverMessages = serverMessages.map((m) =>
        m.id === body.msgId ? { ...m, dpoPair: { altText, chosen: null } } : m
      );
      scheduleServerDiskSave({ appState: true });
      res.json({ messages: serverMessages });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'DPO candidate generation failed',
      });
    }
  });

  app.post('/api/engine/dpo/select', async (req, res) => {
    try {
      const body = req.body as { msgId?: string; winner?: 'primary' | 'alternative' };
      const target = serverMessages.find((m) => m.id === body?.msgId);
      const winner = body?.winner;
      if (!target || !target.dpoPair || !winner) {
        res.status(404).json({ error: 'Target DPO pair not found' });
        return;
      }
      const chosen =
        winner === 'primary' ? target.text : target.dpoPair.altText;
      const rejected =
        winner === 'primary' ? target.dpoPair.altText : target.text;
      const resDpo = serverEngine.applyDpoPreference(
        target.queryContext || '',
        chosen,
        rejected
      );
      serverMessages = serverMessages.map((m) =>
        m.id === body.msgId && m.dpoPair
          ? { ...m, dpoPair: { ...m.dpoPair, chosen: winner } }
          : m
      );
      appendServerLog(resDpo.summary, 'success');
      scheduleServerDiskSave({ warehouse: true, training: true, appState: true });
      const status = await getWarehouseStatus(false);
      res.json({
        messages: serverMessages,
        snapshot: serverEngine.getSnapshot(serverMessages.length),
        telemetry: serverEngine.lastTelemetry,
        examples: serverEngine.examples,
        logs: serverLogs,
        status,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'DPO preference failed',
      });
    }
  });

  app.post('/api/engine/evolve', async (_req, res) => {
    try {
      const evo = serverEngine.runSelfEvolutionCycle();
      appendServerLog(evo.summary, evo.ran ? 'success' : 'warn');
      if (evo.ran) {
        scheduleServerDiskSave({ warehouse: true, training: true, appState: true });
      } else {
        scheduleServerDiskSave({ appState: true });
      }
      const status = await getWarehouseStatus(false);
      res.json({
        ran: evo.ran,
        summary: evo.summary,
        snapshot: serverEngine.getSnapshot(serverMessages.length),
        telemetry: serverEngine.lastTelemetry,
        examples: serverEngine.examples,
        logs: serverLogs,
        status,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Evolution cycle failed',
      });
    }
  });

  app.post('/api/engine/pulse', (_req, res) => {
    if (serverEngine.layers.length === 0 || serverEngine.vocab.length === 0) {
      res.json({ telemetry: serverEngine.lastTelemetry });
      return;
    }
    const sampleText =
      serverEngine.lastTelemetry.activeTokens.length > 0
        ? serverEngine.lastTelemetry.activeTokens.join(' ')
        : serverEngine.vocab
            .slice(0, 6)
            .map((w, i) => serverEngine.tokenBaseWords[i] || w)
            .join(' ');
    const telemetry = serverEngine.inspectText(sampleText);
    res.json({ telemetry });
  });

  app.post('/api/engine/config', async (req, res) => {
    try {
      const body = req.body as {
        lang?: AppLanguage;
        persona?: string;
        generationMode?: GenerationMode;
        decodingOptions?: DecodingOptions;
        slots?: number;
        rounds?: number;
        wordRepetitionMode?: WordRepetitionMode;
        maxRepeatsPerWord?: number;
        trainingMethod?: TrainingMethod;
        onlineLearningEnabled?: boolean;
        autoEvolveEnabled?: boolean;
        strictGroundingEnabled?: boolean;
        architecture?: Partial<NetworkArchitectureConfig>;
        trainText?: string;
        clearChatOnArchReset?: boolean;
        logMessage?: string;
        logLevel?: LogEntry['level'];
        saveTraining?: boolean;
      };

      if (typeof body.lang === 'string' && body.lang in DICTIONARIES) {
        serverLang = body.lang;
      }
      if (typeof body.persona === 'string') {
        serverPersona = body.persona;
      }
      if (body.generationMode) {
        serverGenerationMode = body.generationMode;
      }
      if (body.decodingOptions) {
        serverDecodingOptions = body.decodingOptions;
      }
      let archReset = false;
      if (body.architecture) {
        const archRes = serverEngine.setArchitectureConfig(body.architecture);
        archReset = archRes.resetWeights;
        if (archReset && body.clearChatOnArchReset !== false) {
          serverMessages = [];
        }
      }
      if (typeof body.slots === 'number' && !Number.isNaN(body.slots)) {
        serverEngine.setSlotsPerWord(clampSlots(body.slots));
      }
      if (typeof body.rounds === 'number' && !Number.isNaN(body.rounds)) {
        serverEngine.rounds = clampRounds(body.rounds);
      }
      if (
        body.wordRepetitionMode ||
        typeof body.maxRepeatsPerWord === 'number'
      ) {
        serverEngine.setWordRepetitionPolicy(
          body.wordRepetitionMode ?? serverEngine.wordRepetitionMode,
          clampMaxRepeats(body.maxRepeatsPerWord ?? serverEngine.maxRepeatsPerWord)
        );
      }
      if (body.trainingMethod) {
        serverEngine.trainingMethod = body.trainingMethod;
      }
      if (typeof body.onlineLearningEnabled === 'boolean') {
        serverEngine.onlineLearningEnabled = body.onlineLearningEnabled;
      }
      if (typeof body.autoEvolveEnabled === 'boolean') {
        serverEngine.autoEvolveEnabled = body.autoEvolveEnabled;
      }
      if (typeof body.strictGroundingEnabled === 'boolean') {
        serverEngine.strictGroundingEnabled = body.strictGroundingEnabled;
      }
      if (typeof body.trainText === 'string') {
        serverTrainText = body.trainText;
      }
      if (body.logMessage) {
        appendServerLog(body.logMessage, body.logLevel ?? 'info');
      }

      const touchTraining =
        body.saveTraining ||
        typeof body.trainText === 'string' ||
        typeof body.slots === 'number' ||
        typeof body.rounds === 'number' ||
        Boolean(body.wordRepetitionMode) ||
        typeof body.maxRepeatsPerWord === 'number' ||
        Boolean(body.trainingMethod) ||
        typeof body.onlineLearningEnabled === 'boolean';

      scheduleServerDiskSave({
        training: touchTraining,
        appState: true,
      });

      const status = await getWarehouseStatus(false);
      res.json({
        resetWeights: archReset,
        snapshot: serverEngine.getSnapshot(serverMessages.length),
        telemetry: serverEngine.lastTelemetry,
        examples: serverEngine.examples,
        messages: serverMessages,
        logs: serverLogs,
        status,
        lang: serverLang,
        persona: serverPersona,
        generationMode: serverGenerationMode,
        decodingOptions: serverDecodingOptions,
        trainText: serverTrainText,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Config update failed',
      });
    }
  });

  app.post('/api/engine/replay-samples', async (_req, res) => {
    try {
      const samples = serverEngine.getGemini4ReplaySamples(25);
      if (samples.length > 0) {
        serverTrainText = samples.join('\n');
        serverEngine.trainingMethod = 'gemini4_hydrogen';
        appendServerLog(
          `تم تجهيز ${samples.length} عينة من مخزن Gemini 4 Hydrogen (Replay Buffer + فجوات التعلم) وتفعيل طريقة التدريب المنهجية #6.`,
          'success'
        );
        scheduleServerDiskSave({ training: true, appState: true });
      } else {
        appendServerLog(
          'مخزن الإعادة فارغ حالياً — درّب دفعة من النصوص أو استورد مشروعاً لتعبئة شرائح المناهج ودفعات الإعادة.',
          'warn'
        );
        scheduleServerDiskSave({ appState: true });
      }
      const status = await getWarehouseStatus(false);
      res.json({
        samples,
        trainText: serverTrainText,
        trainingMethod: serverEngine.trainingMethod,
        snapshot: serverEngine.getSnapshot(serverMessages.length),
        logs: serverLogs,
        status,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Replay staging failed',
      });
    }
  });

  app.post('/api/engine/import', async (req, res) => {
    try {
      const body = req.body as { filename?: string; fileBase64?: string; jsonText?: string };
      let parsed: {
        modelData: Partial<ExportedModelJson>;
        weightsData?: Parameters<LikeMeEngine['applyImportedModel']>[1];
      };
      if (body?.filename?.toLowerCase().endsWith('.zip') && typeof body.fileBase64 === 'string') {
        const bytes = new Uint8Array(Buffer.from(body.fileBase64, 'base64'));
        parsed = await parseImportedZipArchive(bytes);
      } else if (typeof body?.jsonText === 'string') {
        parsed = { modelData: JSON.parse(body.jsonText) as Partial<ExportedModelJson> };
      } else if (typeof body?.fileBase64 === 'string') {
        const text = Buffer.from(body.fileBase64, 'base64').toString('utf8');
        parsed = { modelData: JSON.parse(text) as Partial<ExportedModelJson> };
      } else {
        res.status(400).json({ error: 'Invalid import payload' });
        return;
      }

      const importedMeta = serverEngine.applyImportedModel(
        parsed.modelData,
        parsed.weightsData
      );
      if (importedMeta.persona) {
        serverPersona = importedMeta.persona;
      }
      if (importedMeta.memory) {
        serverMessages = importedMeta.memory.map((item, idx) => ({
          id: `imp-${Date.now()}-${idx}`,
          role: item.role === 'user' ? 'user' : 'ai',
          text: item.text,
          timestamp: formatNowServer(),
        }));
      }
      appendServerLog(
        `تم استيراد النموذج إلى خلفية السيرفر بنجاح — المفردات: ${serverEngine.vocab.length} · الأمثلة: ${serverEngine.examples.length}`,
        'success'
      );
      await Promise.all([
        writeWarehouseFromEngine(),
        writeTrainingFromEngine(),
        writeAppStateFromServer(),
      ]);
      const zipBytes = await serverEngine.exportZipUint8Array(
        serverPersona,
        serverMessages.slice(-100).map((m) => ({ role: m.role, text: m.text })),
        serverWarehouseFormat
      );
      const zipName = getDefaultZipFilenameServer(serverWarehouseFormat);
      const zipTarget = resolveSafeZipPath(zipName);
      if (zipTarget) {
        await fs.writeFile(zipTarget, zipBytes);
      }
      const status = await getWarehouseStatus(true);
      res.json({
        ok: true,
        snapshot: serverEngine.getSnapshot(serverMessages.length),
        telemetry: serverEngine.lastTelemetry,
        examples: serverEngine.examples,
        persona: serverPersona,
        messages: serverMessages,
        slots: serverEngine.slots,
        rounds: serverEngine.rounds,
        wordRepetitionMode: serverEngine.wordRepetitionMode,
        maxRepeatsPerWord: serverEngine.maxRepeatsPerWord,
        trainingMethod: serverEngine.trainingMethod,
        onlineLearningEnabled: serverEngine.onlineLearningEnabled,
        logs: serverLogs,
        status,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to import model',
      });
    }
  });

  app.post('/api/engine/reset', async (_req, res) => {
    try {
      serverTrainingShouldStop = true;
      serverTrainingProgress = { ...serverTrainingProgress, active: false };
      serverEngine.reset();
      serverMessages = [];
      const entries = await fs.readdir(WAREHOUSE_DIR, { withFileTypes: true });
      await Promise.all([
        ...entries
          .filter((e) => e.name !== '.gitkeep')
          .map((e) =>
            fs.rm(path.join(WAREHOUSE_DIR, e.name), { recursive: true, force: true })
          ),
        fs.rm(path.join(APP_STATE_DIR, 'chat_history.json'), { force: true }),
      ]);
      appendServerLog('تم تصفير النموذج والأوزان والذاكرة بالكامل في السيرفر والمجلدات.', 'warn');
      await writeAppStateFromServer();
      const status = await getWarehouseStatus(true);
      res.json({
        snapshot: serverEngine.getSnapshot(0),
        telemetry: serverEngine.lastTelemetry,
        examples: serverEngine.examples,
        messages: serverMessages,
        logs: serverLogs,
        status,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Reset failed',
      });
    }
  });

  app.post('/api/engine/chat/clear', async (_req, res) => {
    serverMessages = [];
    await fs.rm(path.join(APP_STATE_DIR, 'chat_history.json'), { force: true });
    appendServerLog('تم مسح ذاكرة المحادثة وتحديث مجلد src/app-state/.', 'info');
    invalidateStatusCache();
    scheduleServerDiskSave({ appState: true });
    const status = await getWarehouseStatus(true);
    res.json({
      messages: serverMessages,
      snapshot: serverEngine.getSnapshot(0),
      logs: serverLogs,
      status,
    });
  });

  app.post('/api/engine/logs/clear', async (_req, res) => {
    serverLogs = [];
    await fs.rm(path.join(APP_STATE_DIR, 'operation_logs.json'), { force: true });
    invalidateStatusCache();
    const status = await getWarehouseStatus(true);
    res.json({ logs: serverLogs, status });
  });

  app.post('/api/engine/log', (req, res) => {
    const body = req.body as { message?: string; level?: LogEntry['level'] };
    if (body?.message) {
      appendServerLog(body.message, body.level ?? 'info');
      scheduleServerDiskSave({ appState: true });
    }
    res.json({ logs: serverLogs });
  });

  app.post('/api/warehouse/save-now', async (req, res) => {
    try {
      const body = req.body as { format?: WarehouseFormatId; includeZip?: boolean };
      const targetFormat = body?.format ?? serverWarehouseFormat;
      serverWarehouseFormat = targetFormat;
      const whRes = await writeWarehouseFromEngine(targetFormat);
      await writeTrainingFromEngine();
      if (body?.includeZip && (serverEngine.vocab.length > 0 || serverEngine.examples.length > 0)) {
        const zipBytes = await serverEngine.exportZipUint8Array(
          serverPersona,
          serverMessages.slice(-100).map((m) => ({ role: m.role, text: m.text })),
          targetFormat
        );
        const zipTarget = resolveSafeZipPath(getDefaultZipFilenameServer(targetFormat));
        if (zipTarget) {
          await fs.writeFile(zipTarget, zipBytes);
        }
      }
      const status = await getWarehouseStatus(true);
      appendServerLog(
        `تم حفظ المخزن في src/warehouse/ والتدريب في src/training/ (${status.filesCount} ملف · ${formatBytesCompact(status.totalDiskBytes)} · ${whRes.durationMs}ms).`,
        'success'
      );
      scheduleServerDiskSave({ appState: true });
      res.json({ ok: true, durationMs: whRes.durationMs, status, logs: serverLogs });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to save warehouse from server engine',
      });
    }
  });

  app.post('/api/warehouse/reload-now', async (_req, res) => {
    try {
      if (serverTrainingProgress.active) {
        res.status(409).json({ error: 'Cannot reload while training is active' });
        return;
      }
      await hydrateServerFromDisk();
      await getWarehouseStatus(true);
      const payload = await buildBootstrapPayload();
      res.json(payload);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to reload from disk',
      });
    }
  });

  app.post('/api/warehouse/zips/save-now', async (req, res) => {
    try {
      const body = req.body as { format?: WarehouseFormatId; filename?: string };
      const fmt = body?.format ?? serverWarehouseFormat;
      const filename = body?.filename || getDefaultZipFilenameServer(fmt);
      const target = resolveSafeZipPath(filename);
      if (!target) {
        res.status(400).json({ error: 'Invalid ZIP filename' });
        return;
      }
      await ensureWarehouseDir();
      const bytes = await serverEngine.exportZipUint8Array(
        serverPersona,
        serverMessages.slice(-100).map((m) => ({ role: m.role, text: m.text })),
        fmt
      );
      await fs.writeFile(target, bytes);
      const stat = await fs.stat(target);
      appendServerLog(
        `تم تجهيز وحفظ مخزن ZIP في خلفية السيرفر: src/warehouse-zips/${path.basename(target)} (${formatBytesCompact(stat.size)}).`,
        'success'
      );
      scheduleServerDiskSave({ appState: true });
      const status = await getWarehouseStatus(true);
      res.json({
        ok: true,
        filename: path.basename(target),
        sizeBytes: stat.size,
        status,
        logs: serverLogs,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to save ZIP from server engine',
      });
    }
  });

  app.post('/api/warehouse/zips/restore', async (req, res) => {
    try {
      const body = req.body as { filename?: string };
      const target = resolveSafeZipPath(body?.filename ?? '');
      if (!target) {
        res.status(400).json({ error: 'Invalid ZIP filename' });
        return;
      }
      const buf = await fs.readFile(target);
      const parsed = await parseImportedZipArchive(new Uint8Array(buf));
      const importedMeta = serverEngine.applyImportedModel(
        parsed.modelData,
        parsed.weightsData
      );
      if (importedMeta.persona) {
        serverPersona = importedMeta.persona;
      }
      if (importedMeta.memory) {
        serverMessages = importedMeta.memory.map((item, idx) => ({
          id: `zip-${Date.now()}-${idx}`,
          role: item.role === 'user' ? 'user' : 'ai',
          text: item.text,
          timestamp: formatNowServer(),
        }));
      }
      appendServerLog(
        `تمت استعادة النموذج من src/warehouse-zips/${path.basename(target)} — المفردات: ${serverEngine.vocab.length} · الأمثلة: ${serverEngine.examples.length}`,
        'success'
      );
      await Promise.all([
        writeWarehouseFromEngine(),
        writeTrainingFromEngine(),
        writeAppStateFromServer(),
      ]);
      const status = await getWarehouseStatus(true);
      res.json({
        ok: true,
        snapshot: serverEngine.getSnapshot(serverMessages.length),
        telemetry: serverEngine.lastTelemetry,
        examples: serverEngine.examples,
        persona: serverPersona,
        messages: serverMessages,
        slots: serverEngine.slots,
        rounds: serverEngine.rounds,
        wordRepetitionMode: serverEngine.wordRepetitionMode,
        maxRepeatsPerWord: serverEngine.maxRepeatsPerWord,
        trainingMethod: serverEngine.trainingMethod,
        onlineLearningEnabled: serverEngine.onlineLearningEnabled,
        logs: serverLogs,
        status,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to restore ZIP from server',
      });
    }
  });

  app.post('/api/engine/blueprint', async (req, res) => {
    try {
      const body = req.body as {
        config?: NetworkArchitectureConfig;
        assessment?: ArchitectureScaleAssessment;
      };
      if (!body?.config || !body?.assessment) {
        res.status(400).json({ error: 'Missing blueprint config or assessment' });
        return;
      }
      const { config, assessment } = body;
      const blueprint = {
        name: 'like-me-scale-blueprint',
        tier: assessment.tierCategory,
        tier_label: assessment.tierLabel,
        architecture: {
          dim: config.dim,
          layers: config.layersCount,
          num_heads: config.numHeads,
          head_dim: Math.floor(config.dim / config.numHeads),
          hidden_dim: config.hiddenDim,
          context_length: config.contextLength,
          subword_buckets: config.subwordBuckets,
          per_word_slots: serverEngine.slots,
        },
        estimates: {
          shared_parameters: assessment.sharedParams,
          training_ram_adamw_fp32: formatBytesCompact(assessment.adamWBytes),
          inference_ram_bf16: formatBytesCompact(assessment.bf16Bytes),
          required_h100_80gb_gpus: assessment.requiredH100Gpus,
          human_brain_synapse_ratio: Number(
            assessment.humanBrainSynapseRatio.toFixed(6)
          ),
        },
        local_corpus_snapshot: {
          trained_vocab: serverEngine.vocab.length,
          trained_examples: serverEngine.examples.length,
          total_train_steps: serverEngine.totalTrain,
        },
      };
      const filename = `like-me-blueprint-${config.layersCount}x${config.dim}.json`;
      const target = resolveSafeReportPath(filename);
      if (!target) {
        res.status(400).json({ error: 'Invalid blueprint filename' });
        return;
      }
      await ensureWarehouseDir();
      await fs.writeFile(target, JSON.stringify(blueprint, null, 2), 'utf8');
      const stat = await fs.stat(target);
      appendServerLog(
        `تم حفظ مخطط البنية في src/reports/${filename} (${config.layersCount}×${config.dim} · ~${formatCompactCountAr(assessment.sharedParams)} معامِل · ${formatBytesCompact(assessment.adamWBytes)} RAM).`,
        'success'
      );
      scheduleServerDiskSave({ appState: true });
      const status = await getWarehouseStatus(true);
      res.json({
        ok: true,
        filename,
        sizeBytes: stat.size,
        status,
        logs: serverLogs,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to save blueprint',
      });
    }
  });

  app.post('/api/warehouse/save', async (req, res) => {
    const startedAt = Date.now();
    try {
      const body = req.body as {
        textFiles?: Record<string, string>;
        binaryFilesBase64?: Record<string, string>;
      };

      if (!body || (!body.textFiles && !body.binaryFilesBase64)) {
        res.status(400).json({ error: 'Missing warehouse payload' });
        return;
      }

      await ensureWarehouseDir();

      const writes: Array<Promise<void>> = [];

      if (body.textFiles && typeof body.textFiles === 'object') {
        for (const [relPath, content] of Object.entries(body.textFiles)) {
          const target = resolveSafeWarehousePath(relPath);
          if (!target || typeof content !== 'string') continue;
          writes.push(
            (async () => {
              await fs.mkdir(path.dirname(target), { recursive: true });
              await fs.writeFile(target, content, 'utf8');
            })()
          );
        }
      }

      if (body.binaryFilesBase64 && typeof body.binaryFilesBase64 === 'object') {
        for (const [relPath, b64] of Object.entries(body.binaryFilesBase64)) {
          const target = resolveSafeWarehousePath(relPath);
          if (!target || typeof b64 !== 'string') continue;
          writes.push(
            (async () => {
              await fs.mkdir(path.dirname(target), { recursive: true });
              const buf = Buffer.from(b64, 'base64');
              await fs.writeFile(target, buf);
            })()
          );
        }
      }

      await Promise.all(writes);
      const status = await getWarehouseStatus(true);
      res.json({
        ok: true,
        durationMs: Date.now() - startedAt,
        status,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to save warehouse files',
      });
    }
  });

  app.get('/api/warehouse/load', async (_req, res) => {
    try {
      const cfg = await readJsonSafe<Record<string, unknown>>(
        path.join(WAREHOUSE_DIR, 'config.json')
      );
      if (!cfg) {
        const status = await getWarehouseStatus();
        res.json({ exists: false, status });
        return;
      }

      const [vocabJson, sparseJson, manifestJson, examplesJson, memoryJson, checkpointJson] =
        await Promise.all([
          readJsonSafe<{
            id_to_word?: string[];
            token_base_words?: string[];
            variant_context_sigs?: number[];
            word_hits?: number[];
          }>(path.join(WAREHOUSE_DIR, 'vocab.json')),
          readJsonSafe<{
            entries?: Array<Array<[number, number]>>;
            vocab_capacity?: number;
            adam_step_count?: number;
          }>(path.join(WAREHOUSE_DIR, 'weights', 'weights_sparse.json')),
          readJsonSafe<{
            slices?: TensorSliceMeta[];
            layersCount?: number;
          }>(path.join(WAREHOUSE_DIR, 'weights', 'tensors_manifest.json')),
          readJsonSafe<unknown[]>(
            path.join(WAREHOUSE_DIR, 'rag', 'docs', 'examples-store.json')
          ),
          readJsonSafe<{
            persona?: string;
            memory?: Array<{ role: 'user' | 'ai'; text: string }>;
            learning_gaps?: string[];
            last_self_action?: string;
            online_learning_enabled?: boolean;
            rlhf_feedback_count?: number;
            dpo_pairs_count?: number;
          }>(path.join(WAREHOUSE_DIR, 'cache', 'memory.json')),
          readJsonSafe<{
            loss_history?: number[];
            auto_evolve_enabled?: boolean;
          }>(path.join(WAREHOUSE_DIR, 'training', 'checkpoint_manifest.json')),
        ]);

      // Reconstruct transitions losslessly from graph/transitions.json if available, else graph/graph_edges.csv
      let trans: Record<string, Record<string, number>> = {};
      const transitionsJson = await readJsonSafe<Record<string, Record<string, number>>>(
        path.join(WAREHOUSE_DIR, 'graph', 'transitions.json')
      );
      if (transitionsJson && typeof transitionsJson === 'object') {
        trans = transitionsJson;
      } else {
        try {
          const edgeCsv = await fs.readFile(
            path.join(WAREHOUSE_DIR, 'graph', 'graph_edges.csv'),
            'utf8'
          );
          const lines = edgeCsv.split(/\r?\n/).slice(1);
          for (const line of lines) {
            if (!line.trim()) continue;
            const [src, dst, , wStr] = parseCsvLineSimple(line);
            if (!src || !dst) continue;
            if (!trans[src]) trans[src] = {};
            const parsed = Number(wStr);
            trans[src][dst] =
              Number.isFinite(parsed) && parsed > 0
                ? Math.max(1, Math.round(parsed * 10))
                : 1;
          }
        } catch {
          // Ignore missing graph_edges.csv
        }
      }

      // Read binary tensors buffer
      const sliceMap = new Map<string, number[]>();
      try {
        const binBuf = await fs.readFile(
          path.join(WAREHOUSE_DIR, 'weights', 'tensors.bin')
        );
        const slices = manifestJson?.slices ?? [];
        for (const s of slices) {
          const byteLen = s.length * 4;
          if (s.offsetBytes + byteLen <= binBuf.byteLength) {
            const view = new Float32Array(
              binBuf.buffer,
              binBuf.byteOffset + s.offsetBytes,
              s.length
            );
            sliceMap.set(s.key, Array.from(view));
          }
        }
      } catch {
        // Ignore if empty model had no tensors.bin
      }

      const layersCount = Number(cfg.layers ?? manifestJson?.layersCount ?? 4);
      const layers: Array<Record<string, number[]>> = [];
      for (let i = 0; i < layersCount; i++) {
        const Wq = sliceMap.get(`layer.${i}.Wq`);
        if (!Wq) break;
        layers.push({
          Wq,
          Wk: sliceMap.get(`layer.${i}.Wk`) ?? [],
          Wv: sliceMap.get(`layer.${i}.Wv`) ?? [],
          Wo: sliceMap.get(`layer.${i}.Wo`) ?? [],
          m1: sliceMap.get(`layer.${i}.m1`) ?? [],
          m2: sliceMap.get(`layer.${i}.m2`) ?? [],
          ln1: sliceMap.get(`layer.${i}.ln1`) ?? [],
          ln2: sliceMap.get(`layer.${i}.ln2`) ?? [],
        });
      }

      const vocabList = vocabJson?.id_to_word ?? [];
      const state = {
        slots: Number(cfg.slots ?? 50000),
        rounds: Number(cfg.rounds ?? 1),
        dim: Number(cfg.dim ?? 64),
        numHeads: Number(cfg.num_heads ?? 4),
        layersCount: Number(cfg.layers ?? 4),
        hiddenDim: Number(cfg.hidden_dim ?? 256),
        contextLength: Number(cfg.context ?? 64),
        subwordBuckets: Number(cfg.subword_buckets ?? 256),
        vocabCapacity: Number(sparseJson?.vocab_capacity ?? vocabList.length),
        vocab: vocabList,
        wordRepetitionMode:
          cfg.word_repetition_mode === 'allow_repeat' ? 'allow_repeat' : 'unique',
        maxRepeatsPerWord: Number(cfg.max_repeats_per_word ?? 3),
        tokenBaseWords: vocabJson?.token_base_words ?? [],
        variantContextSigs: vocabJson?.variant_context_sigs ?? [],
        lossHistory: checkpointJson?.loss_history ?? [],
        totalTrain: Number(cfg.total_train ?? 0),
        repeatedWordUpdates: Number(cfg.repeated_word_updates ?? 0),
        evolutionCycles: Number(cfg.evolution_cycles ?? 0),
        autoEvolveEnabled: checkpointJson?.auto_evolve_enabled ?? true,
        trainingMethod: cfg.training_method ?? 'self_supervised',
        onlineLearningEnabled:
          cfg.online_learning_enabled ?? memoryJson?.online_learning_enabled ?? true,
        rlhfFeedbackCount:
          Number(cfg.rlhf_feedback_count ?? memoryJson?.rlhf_feedback_count ?? 0),
        dpoPairsCount:
          Number(cfg.dpo_pairs_count ?? memoryJson?.dpo_pairs_count ?? 0),
        strictGroundingEnabled: Boolean(cfg.strict_grounding_enabled ?? false),
        learningGaps: memoryJson?.learning_gaps ?? [],
        lastSelfAction:
          memoryJson?.last_self_action ??
          'تم تحميل النموذج والأوزان من مجلد المخزن المحلي src/warehouse/',
        wordHits: vocabJson?.word_hits ?? [],
        trans,
        examples: Array.isArray(examplesJson) ? examplesJson : [],
        wordExtraSlots: sparseJson?.entries ?? [],
        W_emb: sliceMap.get('W_emb') ?? [],
        W_pos: sliceMap.get('W_pos') ?? [],
        W_head: sliceMap.get('W_head') ?? [],
        lnFinal: sliceMap.get('lnFinal') ?? [],
        W_subword: sliceMap.get('W_subword') ?? [],
        layers,
      };

      const status = await getWarehouseStatus();
      res.json({
        exists: true,
        warehouseFormat:
          cfg.warehouse_format === 'standard' ? 'standard' : 'gemini4_hydrogen',
        persona: memoryJson?.persona,
        memory: memoryJson?.memory ?? [],
        state,
        status,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load warehouse from disk',
      });
    }
  });

  app.get('/api/warehouse/file', async (req, res) => {
    try {
      const rel = typeof req.query.path === 'string' ? req.query.path : '';
      const target = resolveSafeWarehousePath(rel);
      if (!target) {
        res.status(400).json({ error: 'Invalid warehouse file path' });
        return;
      }
      const stat = await fs.stat(target);
      if (!stat.isFile()) {
        res.status(404).json({ error: 'File not found' });
        return;
      }
      const lower = rel.toLowerCase();
      if (lower.endsWith('.bin') || lower.endsWith('.npy') || lower.endsWith('.faiss')) {
        res.json({
          path: rel,
          binary: true,
          sizeBytes: stat.size,
          preview: `[Binary tensor/index file · ${stat.size.toLocaleString('en-US')} bytes]`,
        });
        return;
      }
      const content = await fs.readFile(target, 'utf8');
      const truncated = content.length > 16000;
      res.json({
        path: rel,
        binary: false,
        sizeBytes: stat.size,
        truncated,
        preview: truncated ? `${content.slice(0, 16000)}\n... (truncated)` : content,
      });
    } catch {
      res.status(404).json({ error: 'File not found' });
    }
  });

  app.delete('/api/warehouse/clear', async (_req, res) => {
    try {
      const entries = await fs.readdir(WAREHOUSE_DIR, { withFileTypes: true });
      await Promise.all(
        entries
          .filter((e) => e.name !== '.gitkeep')
          .map((e) =>
            fs.rm(path.join(WAREHOUSE_DIR, e.name), { recursive: true, force: true })
          )
      );
      const status = await getWarehouseStatus(true);
      res.json({ ok: true, status });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to clear warehouse folder',
      });
    }
  });

  app.post('/api/warehouse/zips/save', async (req, res) => {
    try {
      const body = req.body as { filename?: string; zipBase64?: string };
      if (!body || typeof body.filename !== 'string' || typeof body.zipBase64 !== 'string') {
        res.status(400).json({ error: 'Missing filename or zipBase64' });
        return;
      }
      const target = resolveSafeZipPath(body.filename);
      if (!target) {
        res.status(400).json({ error: 'Invalid ZIP filename' });
        return;
      }
      await ensureWarehouseDir();
      const buf = Buffer.from(body.zipBase64, 'base64');
      await fs.writeFile(target, buf);
      const stat = await fs.stat(target);
      const status = await getWarehouseStatus(true);
      res.json({
        ok: true,
        filename: path.basename(target),
        sizeBytes: stat.size,
        status,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to save ZIP warehouse',
      });
    }
  });

  app.get('/api/warehouse/zips/download', async (req, res) => {
    try {
      const fileParam = typeof req.query.file === 'string' ? req.query.file : '';
      const target = resolveSafeZipPath(fileParam);
      if (!target) {
        res.status(400).json({ error: 'Invalid ZIP filename' });
        return;
      }
      const buf = await fs.readFile(target);
      const base = path.basename(target);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename*=UTF-8''${encodeURIComponent(base)}`
      );
      res.send(buf);
    } catch {
      res.status(404).json({ error: 'ZIP file not found' });
    }
  });

  app.delete('/api/warehouse/zips/delete', async (req, res) => {
    try {
      const fileParam = typeof req.query.file === 'string' ? req.query.file : '';
      if (req.query.all === '1') {
        const entries = await fs.readdir(WAREHOUSE_ZIP_DIR, { withFileTypes: true });
        await Promise.all(
          entries
            .filter((e) => e.name !== '.gitkeep')
            .map((e) =>
              fs.rm(path.join(WAREHOUSE_ZIP_DIR, e.name), { recursive: true, force: true })
            )
        );
      } else {
        const target = resolveSafeZipPath(fileParam);
        if (!target) {
          res.status(400).json({ error: 'Invalid ZIP filename' });
          return;
        }
        await fs.rm(target, { force: true });
      }
      const status = await getWarehouseStatus(true);
      res.json({ ok: true, status });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to delete ZIP warehouse',
      });
    }
  });

  app.post('/api/training/save', async (req, res) => {
    const startedAt = Date.now();
    try {
      const body = req.body as { files?: Record<string, string> };
      if (!body || !body.files || typeof body.files !== 'object') {
        res.status(400).json({ error: 'Missing training files payload' });
        return;
      }
      await ensureWarehouseDir();
      const writes: Array<Promise<void>> = [];
      for (const [relPath, content] of Object.entries(body.files)) {
        const target = resolveSafeTrainingPath(relPath);
        if (!target || typeof content !== 'string') continue;
        writes.push(
          (async () => {
            await fs.mkdir(path.dirname(target), { recursive: true });
            await fs.writeFile(target, content, 'utf8');
          })()
        );
      }
      await Promise.all(writes);
      const status = await getWarehouseStatus(true);
      res.json({
        ok: true,
        durationMs: Date.now() - startedAt,
        status,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to save training folder',
      });
    }
  });

  app.get('/api/training/load', async (_req, res) => {
    try {
      await ensureWarehouseDir();
      let corpusText: string | null = null;
      try {
        corpusText = await fs.readFile(path.join(TRAINING_DIR, 'corpus.txt'), 'utf8');
      } catch {
        corpusText = null;
      }
      const [config, history, status] = await Promise.all([
        readJsonSafe<Record<string, unknown>>(path.join(TRAINING_DIR, 'training_config.json')),
        readJsonSafe<Record<string, unknown>>(path.join(TRAINING_DIR, 'training_history.json')),
        getWarehouseStatus(),
      ]);
      const exists = corpusText !== null || Boolean(config) || Boolean(history);
      res.json({
        diskAvailable: true,
        exists,
        corpusText,
        config,
        history,
        status,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load training folder',
      });
    }
  });

  app.get('/api/training/file', async (req, res) => {
    try {
      const rel = typeof req.query.path === 'string' ? req.query.path : '';
      const target = resolveSafeTrainingPath(rel);
      if (!target) {
        res.status(400).json({ error: 'Invalid training file path' });
        return;
      }
      const stat = await fs.stat(target);
      if (!stat.isFile()) {
        res.status(404).json({ error: 'File not found' });
        return;
      }
      const content = await fs.readFile(target, 'utf8');
      const truncated = content.length > 16000;
      res.json({
        path: rel,
        sizeBytes: stat.size,
        truncated,
        preview: truncated ? `${content.slice(0, 16000)}\n... (truncated)` : content,
      });
    } catch {
      res.status(404).json({ error: 'Training file not found' });
    }
  });

  app.delete('/api/training/clear', async (_req, res) => {
    try {
      const entries = await fs.readdir(TRAINING_DIR, { withFileTypes: true });
      await Promise.all(
        entries
          .filter((e) => e.name !== '.gitkeep')
          .map((e) =>
            fs.rm(path.join(TRAINING_DIR, e.name), { recursive: true, force: true })
          )
      );
      serverTrainText = '';
      const status = await getWarehouseStatus(true);
      res.json({ ok: true, status });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to clear training folder',
      });
    }
  });

  app.post('/api/app-state/save', async (req, res) => {
    const startedAt = Date.now();
    try {
      const body = req.body as {
        settings?: unknown;
        messages?: unknown;
        logs?: unknown;
      };
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'Missing app-state payload' });
        return;
      }
      await ensureWarehouseDir();
      const writes: Array<Promise<void>> = [];
      if (body.settings !== undefined) {
        writes.push(
          fs.writeFile(
            path.join(APP_STATE_DIR, 'workspace_settings.json'),
            JSON.stringify(body.settings, null, 2),
            'utf8'
          )
        );
      }
      if (Array.isArray(body.messages)) {
        writes.push(
          fs.writeFile(
            path.join(APP_STATE_DIR, 'chat_history.json'),
            JSON.stringify(body.messages, null, 2),
            'utf8'
          )
        );
      }
      if (Array.isArray(body.logs)) {
        writes.push(
          fs.writeFile(
            path.join(APP_STATE_DIR, 'operation_logs.json'),
            JSON.stringify(body.logs, null, 2),
            'utf8'
          )
        );
      }
      await Promise.all(writes);
      const status = await getWarehouseStatus(true);
      res.json({ ok: true, durationMs: Date.now() - startedAt, status });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to save app state',
      });
    }
  });

  app.get('/api/app-state/load', async (_req, res) => {
    try {
      await ensureWarehouseDir();
      const [settings, messages, logs, status] = await Promise.all([
        readJsonSafe<Record<string, unknown>>(
          path.join(APP_STATE_DIR, 'workspace_settings.json')
        ),
        readJsonSafe<unknown[]>(path.join(APP_STATE_DIR, 'chat_history.json')),
        readJsonSafe<unknown[]>(path.join(APP_STATE_DIR, 'operation_logs.json')),
        getWarehouseStatus(),
      ]);
      const exists = Boolean(settings) || Array.isArray(messages) || Array.isArray(logs);
      res.json({
        diskAvailable: true,
        exists,
        settings,
        messages: Array.isArray(messages) ? messages : null,
        logs: Array.isArray(logs) ? logs : null,
        status,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load app state',
      });
    }
  });

  app.get('/api/app-state/file', async (req, res) => {
    try {
      const rel = typeof req.query.path === 'string' ? req.query.path : '';
      const target = resolveSafeAppStatePath(rel);
      if (!target) {
        res.status(400).json({ error: 'Invalid app-state file path' });
        return;
      }
      const stat = await fs.stat(target);
      if (!stat.isFile()) {
        res.status(404).json({ error: 'File not found' });
        return;
      }
      const content = await fs.readFile(target, 'utf8');
      const truncated = content.length > 16000;
      res.json({
        path: rel,
        sizeBytes: stat.size,
        truncated,
        preview: truncated ? `${content.slice(0, 16000)}\n... (truncated)` : content,
      });
    } catch {
      res.status(404).json({ error: 'App-state file not found' });
    }
  });

  app.delete('/api/app-state/clear', async (req, res) => {
    try {
      const target = typeof req.query.target === 'string' ? req.query.target : 'all';
      if (target === 'logs') {
        await fs.rm(path.join(APP_STATE_DIR, 'operation_logs.json'), { force: true });
      } else if (target === 'chat') {
        await fs.rm(path.join(APP_STATE_DIR, 'chat_history.json'), { force: true });
      } else {
        const entries = await fs.readdir(APP_STATE_DIR, { withFileTypes: true });
        await Promise.all(
          entries
            .filter((e) => e.name !== '.gitkeep')
            .map((e) =>
              fs.rm(path.join(APP_STATE_DIR, e.name), { recursive: true, force: true })
            )
        );
      }
      const status = await getWarehouseStatus(true);
      res.json({ ok: true, status });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to clear app-state folder',
      });
    }
  });

  app.post('/api/reports/save', async (req, res) => {
    try {
      const body = req.body as { filename?: string; content?: string };
      if (!body || typeof body.filename !== 'string' || typeof body.content !== 'string') {
        res.status(400).json({ error: 'Missing filename or content' });
        return;
      }
      const target = resolveSafeReportPath(body.filename);
      if (!target) {
        res.status(400).json({ error: 'Invalid report filename' });
        return;
      }
      await ensureWarehouseDir();
      await fs.writeFile(target, body.content, 'utf8');
      const stat = await fs.stat(target);
      const status = await getWarehouseStatus(true);
      res.json({
        ok: true,
        filename: path.basename(target),
        sizeBytes: stat.size,
        status,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to save report file',
      });
    }
  });

  app.get('/api/reports/file', async (req, res) => {
    try {
      const rel = typeof req.query.path === 'string' ? req.query.path : '';
      const target = resolveSafeReportPath(rel);
      if (!target) {
        res.status(400).json({ error: 'Invalid report file path' });
        return;
      }
      const stat = await fs.stat(target);
      if (!stat.isFile()) {
        res.status(404).json({ error: 'Report file not found' });
        return;
      }
      const content = await fs.readFile(target, 'utf8');
      const truncated = content.length > 16000;
      res.json({
        path: rel,
        sizeBytes: stat.size,
        truncated,
        preview: truncated ? `${content.slice(0, 16000)}\n... (truncated)` : content,
      });
    } catch {
      res.status(404).json({ error: 'Report file not found' });
    }
  });

  app.delete('/api/reports/clear', async (req, res) => {
    try {
      const fileParam = typeof req.query.file === 'string' ? req.query.file : '';
      if (fileParam) {
        const target = resolveSafeReportPath(fileParam);
        if (!target) {
          res.status(400).json({ error: 'Invalid report filename' });
          return;
        }
        await fs.rm(target, { force: true });
      } else {
        const entries = await fs.readdir(REPORTS_DIR, { withFileTypes: true });
        await Promise.all(
          entries
            .filter((e) => e.name !== '.gitkeep')
            .map((e) =>
              fs.rm(path.join(REPORTS_DIR, e.name), { recursive: true, force: true })
            )
        );
      }
      const status = await getWarehouseStatus(true);
      res.json({ ok: true, status });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to clear reports folder',
      });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Super AI Warehouse Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
