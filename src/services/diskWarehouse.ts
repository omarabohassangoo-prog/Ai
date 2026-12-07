import {
  parseImportedZipArchive,
  type LikeMeEngine,
  type ParsedImportedModelResult,
} from '../engine/likeMeEngine';
import type { AppLanguage } from '../types/i18n';
import type {
  AppWorkspaceSettings,
  ArchitectureScaleAssessment,
  DecodingOptions,
  DiskWarehouseStatus,
  GenerationMode,
  LearnedExample,
  LogEntry,
  MemoryMessage,
  ModelSnapshot,
  NetworkArchitectureConfig,
  NetworkTelemetry,
  SerializedEngineState,
  TrainingDiskConfig,
  TrainingMethod,
  TrainingProgress,
  WarehouseFormatId,
  WordRepetitionMode,
} from '../types/model';

export interface DiskWarehouseLoadResult {
  diskAvailable: boolean;
  exists: boolean;
  warehouseFormat?: WarehouseFormatId;
  persona?: string;
  memory?: Array<{ role: 'user' | 'ai'; text: string }>;
  state?: SerializedEngineState;
  status?: DiskWarehouseStatus;
}

export interface DiskWarehouseSaveResult {
  ok: boolean;
  diskAvailable: boolean;
  durationMs?: number;
  status?: DiskWarehouseStatus;
  error?: string;
}

export interface DiskZipSaveResult {
  ok: boolean;
  diskAvailable: boolean;
  filename?: string;
  sizeBytes?: number;
  status?: DiskWarehouseStatus;
  error?: string;
}

function uint8ToBase64Chunked(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize);
    parts.push(String.fromCharCode.apply(null, sub as unknown as number[]));
  }
  return btoa(parts.join(''));
}

export function getDefaultZipFilename(
  warehouseFormat: WarehouseFormatId = 'gemini4_hydrogen'
): string {
  return warehouseFormat === 'gemini4_hydrogen'
    ? 'gemini4-hydrogen-warehouse.zip'
    : 'مشروع-50000.zip';
}

export function getZipDownloadUrl(filename: string): string {
  return `/api/warehouse/zips/download?file=${encodeURIComponent(filename)}`;
}

export async function getDiskWarehouseStatus(): Promise<DiskWarehouseStatus> {
  try {
    const res = await fetch('/api/warehouse/status', { method: 'GET' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      throw new Error('Non-JSON response');
    }
    return (await res.json()) as DiskWarehouseStatus;
  } catch {
    return {
      diskAvailable: false,
      exists: false,
      folderPath: 'src/warehouse',
      warehouseFormat: 'gemini4_hydrogen',
      filesCount: 0,
      totalDiskBytes: 0,
      savedAt: null,
      vocabCount: 0,
      examplesCount: 0,
      files: [],
      zipFolderPath: 'src/warehouse-zips',
      zipFiles: [],
      trainingFolderPath: 'src/training',
      trainingFiles: [],
      appStateFolderPath: 'src/app-state',
      appStateFiles: [],
      reportsFolderPath: 'src/reports',
      reportsFiles: [],
    };
  }
}

export async function loadFromDiskWarehouse(): Promise<DiskWarehouseLoadResult> {
  try {
    const res = await fetch('/api/warehouse/load', { method: 'GET' });
    if (!res.ok) {
      return { diskAvailable: false, exists: false };
    }
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return { diskAvailable: false, exists: false };
    }
    const data = (await res.json()) as {
      exists: boolean;
      warehouseFormat?: WarehouseFormatId;
      persona?: string;
      memory?: Array<{ role: 'user' | 'ai'; text: string }>;
      state?: SerializedEngineState;
      status?: DiskWarehouseStatus;
    };
    return {
      diskAvailable: true,
      exists: Boolean(data.exists),
      warehouseFormat: data.warehouseFormat,
      persona: data.persona,
      memory: data.memory,
      state: data.state,
      status: data.status,
    };
  } catch {
    return { diskAvailable: false, exists: false };
  }
}

export async function syncEngineToDiskWarehouse(
  engine: LikeMeEngine,
  persona: string,
  messages: MemoryMessage[],
  warehouseFormat: WarehouseFormatId = 'gemini4_hydrogen'
): Promise<DiskWarehouseSaveResult> {
  try {
    const simplifiedMemory = messages.slice(-100).map((m) => ({
      role: m.role,
      text: m.text,
    }));
    const payload = engine.buildDiskWarehouseFiles(
      persona,
      simplifiedMemory,
      warehouseFormat
    );

    const res = await fetch('/api/warehouse/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      return {
        ok: false,
        diskAvailable: res.status !== 404,
        error: `HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as {
      ok: boolean;
      durationMs?: number;
      status?: DiskWarehouseStatus;
    };

    return {
      ok: Boolean(data.ok),
      diskAvailable: true,
      durationMs: data.durationMs,
      status: data.status,
    };
  } catch (err) {
    return {
      ok: false,
      diskAvailable: false,
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}

export async function saveZipBlobToProjectFolder(
  blob: Blob,
  filename: string
): Promise<DiskZipSaveResult> {
  try {
    const buf = new Uint8Array(await blob.arrayBuffer());
    const zipBase64 = uint8ToBase64Chunked(buf);
    const res = await fetch('/api/warehouse/zips/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename, zipBase64 }),
    });
    if (!res.ok) {
      return {
        ok: false,
        diskAvailable: res.status !== 404,
        error: `HTTP ${res.status}`,
      };
    }
    const data = (await res.json()) as {
      ok: boolean;
      filename?: string;
      sizeBytes?: number;
      status?: DiskWarehouseStatus;
    };
    return {
      ok: Boolean(data.ok),
      diskAvailable: true,
      filename: data.filename,
      sizeBytes: data.sizeBytes,
      status: data.status,
    };
  } catch (err) {
    return {
      ok: false,
      diskAvailable: false,
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}

export async function saveZipArchiveToProjectFolder(
  engine: LikeMeEngine,
  persona: string,
  messages: MemoryMessage[],
  warehouseFormat: WarehouseFormatId = 'gemini4_hydrogen',
  customFilename?: string
): Promise<DiskZipSaveResult> {
  const simplifiedMemory = messages.slice(-100).map((m) => ({
    role: m.role,
    text: m.text,
  }));
  const blob = await engine.exportZipBlob(
    persona,
    simplifiedMemory,
    warehouseFormat
  );
  const filename = customFilename || getDefaultZipFilename(warehouseFormat);
  return saveZipBlobToProjectFolder(blob, filename);
}

export async function loadZipArchiveFromProjectFolder(
  filename: string
): Promise<ParsedImportedModelResult> {
  const res = await fetch(getZipDownloadUrl(filename), { method: 'GET' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const buf = await res.arrayBuffer();
  return parseImportedZipArchive(buf);
}

export async function deleteZipArchiveFromProjectFolder(
  filename?: string
): Promise<{
  ok: boolean;
  diskAvailable: boolean;
  status?: DiskWarehouseStatus;
}> {
  try {
    const query = filename
      ? `?file=${encodeURIComponent(filename)}`
      : '?all=1';
    const res = await fetch(`/api/warehouse/zips/delete${query}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      return { ok: false, diskAvailable: res.status !== 404 };
    }
    const data = (await res.json()) as {
      ok: boolean;
      status?: DiskWarehouseStatus;
    };
    return {
      ok: Boolean(data.ok),
      diskAvailable: true,
      status: data.status,
    };
  } catch {
    return { ok: false, diskAvailable: false };
  }
}

export async function previewDiskWarehouseFile(relPath: string): Promise<string> {
  try {
    const res = await fetch(
      `/api/warehouse/file?path=${encodeURIComponent(relPath)}`,
      { method: 'GET' }
    );
    if (!res.ok) {
      return `Unable to read file (${res.status})`;
    }
    const data = (await res.json()) as { preview?: string };
    return data.preview ?? '';
  } catch {
    return 'Disk warehouse backend is offline in this environment.';
  }
}

export async function clearDiskWarehouse(): Promise<{
  ok: boolean;
  diskAvailable: boolean;
  status?: DiskWarehouseStatus;
}> {
  try {
    const res = await fetch('/api/warehouse/clear', { method: 'DELETE' });
    if (!res.ok) {
      return { ok: false, diskAvailable: res.status !== 404 };
    }
    const data = (await res.json()) as { ok: boolean; status?: DiskWarehouseStatus };
    return {
      ok: Boolean(data.ok),
      diskAvailable: true,
      status: data.status,
    };
  } catch {
    return { ok: false, diskAvailable: false };
  }
}

export interface TrainingDiskLoadResult {
  diskAvailable: boolean;
  exists: boolean;
  corpusText: string | null;
  config: Partial<TrainingDiskConfig> | null;
  status?: DiskWarehouseStatus;
}

export async function saveTrainingToDiskFolder(
  engine: LikeMeEngine,
  trainText: string,
  config: TrainingDiskConfig
): Promise<{
  ok: boolean;
  diskAvailable: boolean;
  durationMs?: number;
  status?: DiskWarehouseStatus;
}> {
  try {
    const files = engine.buildDiskTrainingFiles(trainText, config);
    const res = await fetch('/api/training/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ files }),
    });
    if (!res.ok) {
      return { ok: false, diskAvailable: res.status !== 404 };
    }
    const data = (await res.json()) as {
      ok: boolean;
      durationMs?: number;
      status?: DiskWarehouseStatus;
    };
    return {
      ok: Boolean(data.ok),
      diskAvailable: true,
      durationMs: data.durationMs,
      status: data.status,
    };
  } catch {
    return { ok: false, diskAvailable: false };
  }
}

export async function loadTrainingFromDiskFolder(): Promise<TrainingDiskLoadResult> {
  try {
    const res = await fetch('/api/training/load', { method: 'GET' });
    if (!res.ok) {
      return {
        diskAvailable: false,
        exists: false,
        corpusText: null,
        config: null,
      };
    }
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return {
        diskAvailable: false,
        exists: false,
        corpusText: null,
        config: null,
      };
    }
    const data = (await res.json()) as {
      exists?: boolean;
      corpusText?: string | null;
      config?: Partial<TrainingDiskConfig> | null;
      status?: DiskWarehouseStatus;
    };
    return {
      diskAvailable: true,
      exists: Boolean(data.exists),
      corpusText: data.corpusText ?? null,
      config: data.config ?? null,
      status: data.status,
    };
  } catch {
    return {
      diskAvailable: false,
      exists: false,
      corpusText: null,
      config: null,
    };
  }
}

export async function previewTrainingDiskFile(relPath: string): Promise<string> {
  try {
    const res = await fetch(
      `/api/training/file?path=${encodeURIComponent(relPath)}`,
      { method: 'GET' }
    );
    if (!res.ok) {
      return `Unable to read training file (${res.status})`;
    }
    const data = (await res.json()) as { preview?: string };
    return data.preview ?? '';
  } catch {
    return 'Disk training backend is offline in this environment.';
  }
}

export async function clearTrainingDiskFolder(): Promise<{
  ok: boolean;
  diskAvailable: boolean;
  status?: DiskWarehouseStatus;
}> {
  try {
    const res = await fetch('/api/training/clear', { method: 'DELETE' });
    if (!res.ok) {
      return { ok: false, diskAvailable: res.status !== 404 };
    }
    const data = (await res.json()) as { ok: boolean; status?: DiskWarehouseStatus };
    return {
      ok: Boolean(data.ok),
      diskAvailable: true,
      status: data.status,
    };
  } catch {
    return { ok: false, diskAvailable: false };
  }
}

export interface AppStateDiskLoadResult {
  diskAvailable: boolean;
  exists: boolean;
  settings: Partial<AppWorkspaceSettings> | null;
  messages: MemoryMessage[] | null;
  logs: LogEntry[] | null;
  status?: DiskWarehouseStatus;
}

export async function saveAppStateToDiskFolder(payload: {
  settings?: AppWorkspaceSettings;
  messages?: MemoryMessage[];
  logs?: LogEntry[];
}): Promise<{
  ok: boolean;
  diskAvailable: boolean;
  durationMs?: number;
  status?: DiskWarehouseStatus;
}> {
  try {
    const res = await fetch('/api/app-state/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return { ok: false, diskAvailable: res.status !== 404 };
    }
    const data = (await res.json()) as {
      ok: boolean;
      durationMs?: number;
      status?: DiskWarehouseStatus;
    };
    return {
      ok: Boolean(data.ok),
      diskAvailable: true,
      durationMs: data.durationMs,
      status: data.status,
    };
  } catch {
    return { ok: false, diskAvailable: false };
  }
}

export async function loadAppStateFromDiskFolder(): Promise<AppStateDiskLoadResult> {
  try {
    const res = await fetch('/api/app-state/load', { method: 'GET' });
    if (!res.ok) {
      return {
        diskAvailable: false,
        exists: false,
        settings: null,
        messages: null,
        logs: null,
      };
    }
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return {
        diskAvailable: false,
        exists: false,
        settings: null,
        messages: null,
        logs: null,
      };
    }
    const data = (await res.json()) as {
      exists?: boolean;
      settings?: Partial<AppWorkspaceSettings> | null;
      messages?: MemoryMessage[] | null;
      logs?: LogEntry[] | null;
      status?: DiskWarehouseStatus;
    };
    return {
      diskAvailable: true,
      exists: Boolean(data.exists),
      settings: data.settings ?? null,
      messages: Array.isArray(data.messages) ? data.messages : null,
      logs: Array.isArray(data.logs) ? data.logs : null,
      status: data.status,
    };
  } catch {
    return {
      diskAvailable: false,
      exists: false,
      settings: null,
      messages: null,
      logs: null,
    };
  }
}

export async function previewAppStateDiskFile(relPath: string): Promise<string> {
  try {
    const res = await fetch(
      `/api/app-state/file?path=${encodeURIComponent(relPath)}`,
      { method: 'GET' }
    );
    if (!res.ok) {
      return `Unable to read app-state file (${res.status})`;
    }
    const data = (await res.json()) as { preview?: string };
    return data.preview ?? '';
  } catch {
    return 'Disk app-state backend is offline in this environment.';
  }
}

export async function clearAppStateDiskFolder(
  target: 'all' | 'logs' | 'chat' = 'all'
): Promise<{
  ok: boolean;
  diskAvailable: boolean;
  status?: DiskWarehouseStatus;
}> {
  try {
    const res = await fetch(
      `/api/app-state/clear?target=${encodeURIComponent(target)}`,
      { method: 'DELETE' }
    );
    if (!res.ok) {
      return { ok: false, diskAvailable: res.status !== 404 };
    }
    const data = (await res.json()) as { ok: boolean; status?: DiskWarehouseStatus };
    return {
      ok: Boolean(data.ok),
      diskAvailable: true,
      status: data.status,
    };
  } catch {
    return { ok: false, diskAvailable: false };
  }
}

export async function saveReportToDiskFolder(
  filename: string,
  content: string
): Promise<{
  ok: boolean;
  diskAvailable: boolean;
  filename?: string;
  sizeBytes?: number;
  status?: DiskWarehouseStatus;
}> {
  try {
    const res = await fetch('/api/reports/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename, content }),
    });
    if (!res.ok) {
      return { ok: false, diskAvailable: res.status !== 404 };
    }
    const data = (await res.json()) as {
      ok: boolean;
      filename?: string;
      sizeBytes?: number;
      status?: DiskWarehouseStatus;
    };
    return {
      ok: Boolean(data.ok),
      diskAvailable: true,
      filename: data.filename,
      sizeBytes: data.sizeBytes,
      status: data.status,
    };
  } catch {
    return { ok: false, diskAvailable: false };
  }
}

export async function previewReportDiskFile(relPath: string): Promise<string> {
  try {
    const res = await fetch(
      `/api/reports/file?path=${encodeURIComponent(relPath)}`,
      { method: 'GET' }
    );
    if (!res.ok) {
      return `Unable to read report file (${res.status})`;
    }
    const data = (await res.json()) as { preview?: string };
    return data.preview ?? '';
  } catch {
    return 'Disk reports backend is offline in this environment.';
  }
}

export async function clearReportsDiskFolder(filename?: string): Promise<{
  ok: boolean;
  diskAvailable: boolean;
  status?: DiskWarehouseStatus;
}> {
  try {
    const query = filename ? `?file=${encodeURIComponent(filename)}` : '';
    const res = await fetch(`/api/reports/clear${query}`, { method: 'DELETE' });
    if (!res.ok) {
      return { ok: false, diskAvailable: res.status !== 404 };
    }
    const data = (await res.json()) as { ok: boolean; status?: DiskWarehouseStatus };
    return {
      ok: Boolean(data.ok),
      diskAvailable: true,
      status: data.status,
    };
  } catch {
    return { ok: false, diskAvailable: false };
  }
}

export interface ServerBootstrapPayload {
  snapshot: ModelSnapshot;
  telemetry: NetworkTelemetry;
  examples: LearnedExample[];
  status: DiskWarehouseStatus;
  lang: AppLanguage;
  persona: string;
  generationMode: GenerationMode;
  decodingOptions: DecodingOptions;
  trainText: string;
  slots: number;
  rounds: number;
  wordRepetitionMode: WordRepetitionMode;
  maxRepeatsPerWord: number;
  trainingMethod: TrainingMethod;
  onlineLearningEnabled: boolean;
  messages: MemoryMessage[];
  logs: LogEntry[];
  progress: TrainingProgress;
}

export interface ServerTrainingStatusPayload {
  progress: TrainingProgress;
  snapshot: ModelSnapshot;
  telemetry: NetworkTelemetry;
  examples?: LearnedExample[];
  logs: LogEntry[];
  status: DiskWarehouseStatus;
}

export interface ServerChatResponse {
  userMsg: MemoryMessage;
  aiMsg: MemoryMessage;
  messages: MemoryMessage[];
  snapshot: ModelSnapshot;
  telemetry: NetworkTelemetry;
  examples: LearnedExample[];
  logs: LogEntry[];
  status: DiskWarehouseStatus;
}

export interface ServerEngineMutationResponse {
  ok?: boolean;
  ran?: boolean;
  summary?: string;
  resetWeights?: boolean;
  snapshot: ModelSnapshot;
  telemetry: NetworkTelemetry;
  examples: LearnedExample[];
  messages?: MemoryMessage[];
  persona?: string;
  slots?: number;
  rounds?: number;
  wordRepetitionMode?: WordRepetitionMode;
  maxRepeatsPerWord?: number;
  trainingMethod?: TrainingMethod;
  onlineLearningEnabled?: boolean;
  trainText?: string;
  logs: LogEntry[];
  status: DiskWarehouseStatus;
}

export async function bootstrapServerEngine(): Promise<ServerBootstrapPayload> {
  const res = await fetch('/api/engine/bootstrap', { method: 'GET' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as ServerBootstrapPayload;
}

export async function startServerTraining(params: {
  trainText: string;
  slots: number;
  rounds: number;
  wordRepetitionMode: WordRepetitionMode;
  maxRepeatsPerWord: number;
  trainingMethod: TrainingMethod;
  onlineLearningEnabled: boolean;
}): Promise<{ ok: boolean; progress: TrainingProgress; logs: LogEntry[] }> {
  const res = await fetch('/api/engine/train/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return (await res.json()) as {
    ok: boolean;
    progress: TrainingProgress;
    logs: LogEntry[];
  };
}

export async function stopServerTraining(): Promise<void> {
  await fetch('/api/engine/train/stop', { method: 'POST' });
}

export async function getServerTrainingStatus(): Promise<ServerTrainingStatusPayload> {
  const res = await fetch('/api/engine/train/status', { method: 'GET' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as ServerTrainingStatusPayload;
}

export async function sendServerChat(params: {
  query: string;
  generationMode: GenerationMode;
  decodingOptions: DecodingOptions;
  onlineLearningEnabled: boolean;
  persona: string;
}): Promise<ServerChatResponse> {
  const res = await fetch('/api/engine/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as ServerChatResponse;
}

export async function sendServerRlhf(
  msgId: string,
  positive: boolean
): Promise<ServerEngineMutationResponse> {
  const res = await fetch('/api/engine/rlhf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ msgId, positive }),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as ServerEngineMutationResponse;
}

export async function requestServerDpoCandidate(
  msgId: string,
  generationMode: GenerationMode
): Promise<{ messages: MemoryMessage[] }> {
  const res = await fetch('/api/engine/dpo/candidate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ msgId, generationMode }),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as { messages: MemoryMessage[] };
}

export async function selectServerDpoWinner(
  msgId: string,
  winner: 'primary' | 'alternative'
): Promise<ServerEngineMutationResponse> {
  const res = await fetch('/api/engine/dpo/select', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ msgId, winner }),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as ServerEngineMutationResponse;
}

export async function runServerEvolution(): Promise<ServerEngineMutationResponse> {
  const res = await fetch('/api/engine/evolve', { method: 'POST' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as ServerEngineMutationResponse;
}

export async function triggerServerPulse(): Promise<{ telemetry: NetworkTelemetry }> {
  const res = await fetch('/api/engine/pulse', { method: 'POST' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as { telemetry: NetworkTelemetry };
}

export async function updateServerConfig(params: {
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
}): Promise<ServerEngineMutationResponse> {
  const res = await fetch('/api/engine/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as ServerEngineMutationResponse;
}

export async function stageServerReplaySamples(): Promise<{
  samples: string[];
  trainText: string;
  trainingMethod: TrainingMethod;
  snapshot: ModelSnapshot;
  logs: LogEntry[];
  status: DiskWarehouseStatus;
}> {
  const res = await fetch('/api/engine/replay-samples', { method: 'POST' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as {
    samples: string[];
    trainText: string;
    trainingMethod: TrainingMethod;
    snapshot: ModelSnapshot;
    logs: LogEntry[];
    status: DiskWarehouseStatus;
  };
}

export async function importModelToServer(
  file: File
): Promise<ServerEngineMutationResponse> {
  const isZip = file.name.toLowerCase().endsWith('.zip');
  let body: { filename: string; fileBase64?: string; jsonText?: string };
  if (isZip) {
    const buf = new Uint8Array(await file.arrayBuffer());
    body = { filename: file.name, fileBase64: uint8ToBase64Chunked(buf) };
  } else {
    body = { filename: file.name, jsonText: await file.text() };
  }
  const res = await fetch('/api/engine/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as ServerEngineMutationResponse;
}

export async function resetServerEngine(): Promise<ServerEngineMutationResponse> {
  const res = await fetch('/api/engine/reset', { method: 'POST' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as ServerEngineMutationResponse;
}

export async function clearServerChat(): Promise<{
  messages: MemoryMessage[];
  snapshot: ModelSnapshot;
  logs: LogEntry[];
  status: DiskWarehouseStatus;
}> {
  const res = await fetch('/api/engine/chat/clear', { method: 'POST' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as {
    messages: MemoryMessage[];
    snapshot: ModelSnapshot;
    logs: LogEntry[];
    status: DiskWarehouseStatus;
  };
}

export async function clearServerLogs(): Promise<{
  logs: LogEntry[];
  status: DiskWarehouseStatus;
}> {
  const res = await fetch('/api/engine/logs/clear', { method: 'POST' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as {
    logs: LogEntry[];
    status: DiskWarehouseStatus;
  };
}

export async function appendServerLogRemote(
  message: string,
  level: LogEntry['level'] = 'info'
): Promise<{ logs: LogEntry[] }> {
  const res = await fetch('/api/engine/log', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, level }),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as { logs: LogEntry[] };
}

export async function saveBlueprintOnServer(
  config: NetworkArchitectureConfig,
  assessment: ArchitectureScaleAssessment
): Promise<{
  ok: boolean;
  filename: string;
  sizeBytes: number;
  status: DiskWarehouseStatus;
  logs: LogEntry[];
}> {
  const res = await fetch('/api/engine/blueprint', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ config, assessment }),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as {
    ok: boolean;
    filename: string;
    sizeBytes: number;
    status: DiskWarehouseStatus;
    logs: LogEntry[];
  };
}

export async function saveWarehouseNowOnServer(
  format?: WarehouseFormatId,
  includeZip = false
): Promise<{
  ok: boolean;
  durationMs: number;
  status: DiskWarehouseStatus;
  logs: LogEntry[];
}> {
  const res = await fetch('/api/warehouse/save-now', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ format, includeZip }),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as {
    ok: boolean;
    durationMs: number;
    status: DiskWarehouseStatus;
    logs: LogEntry[];
  };
}

export async function reloadWarehouseNowOnServer(): Promise<ServerBootstrapPayload> {
  const res = await fetch('/api/warehouse/reload-now', { method: 'POST' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as ServerBootstrapPayload;
}

export async function saveZipNowOnServer(
  format: WarehouseFormatId,
  filename?: string
): Promise<{
  ok: boolean;
  filename: string;
  sizeBytes: number;
  status: DiskWarehouseStatus;
  logs: LogEntry[];
}> {
  const res = await fetch('/api/warehouse/zips/save-now', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ format, filename }),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as {
    ok: boolean;
    filename: string;
    sizeBytes: number;
    status: DiskWarehouseStatus;
    logs: LogEntry[];
  };
}

export async function restoreZipOnServer(
  filename: string
): Promise<ServerEngineMutationResponse> {
  const res = await fetch('/api/warehouse/zips/restore', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename }),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as ServerEngineMutationResponse;
}

