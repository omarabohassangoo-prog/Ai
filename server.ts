import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  DiskWarehouseFileEntry,
  DiskWarehouseStatus,
  WarehouseFormatId,
} from './src/types/model.ts';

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

async function getWarehouseStatus(): Promise<DiskWarehouseStatus> {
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

  return {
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

async function startServer() {
  await ensureWarehouseDir();

  const app = express();
  app.use(express.json({ limit: '150mb' }));

  app.get('/api/warehouse/status', async (_req, res) => {
    try {
      const status = await getWarehouseStatus();
      res.json(status);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to inspect warehouse folder',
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
      const status = await getWarehouseStatus();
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
      const status = await getWarehouseStatus();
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
      const status = await getWarehouseStatus();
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
      const status = await getWarehouseStatus();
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
      const status = await getWarehouseStatus();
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
      const status = await getWarehouseStatus();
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
      const status = await getWarehouseStatus();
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
      const status = await getWarehouseStatus();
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
      const status = await getWarehouseStatus();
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
      const status = await getWarehouseStatus();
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
