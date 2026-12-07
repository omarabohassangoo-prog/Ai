import { LikeMeEngine } from '../engine/likeMeEngine';
import type {
  LearnedExample,
  ModelSnapshot,
  NetworkTelemetry,
  SerializedEngineState,
  TrainingMethod,
} from '../types/model';

export interface WorkerStartMessage {
  type: 'start';
  state: SerializedEngineState;
  lines: string[];
  slots: number;
  rounds: number;
  memoryCount: number;
  trainingMethod?: TrainingMethod;
}

export interface WorkerStopMessage {
  type: 'stop';
}

export type WorkerIncomingMessage = WorkerStartMessage | WorkerStopMessage;

export type WorkerOutgoingMessage =
  | {
      type: 'progress';
      percent: number;
      done: number;
      total: number;
      currentRound: number;
      totalRounds: number;
      currentLoss: number;
      snapshot?: ModelSnapshot;
      telemetry?: NetworkTelemetry;
    }
  | {
      type: 'complete';
      stopped: boolean;
      done: number;
      total: number;
      latestLoss: number;
      evoSummary: string | null;
      state: SerializedEngineState;
      snapshot: ModelSnapshot;
      examples: LearnedExample[];
      telemetry: NetworkTelemetry;
    };

function collectStateTransferables(state: SerializedEngineState): Transferable[] {
  const seen = new Set<ArrayBuffer>();
  const addBuf = (arr: Float32Array | number[]) => {
    if (arr instanceof Float32Array && arr.buffer instanceof ArrayBuffer && !seen.has(arr.buffer)) {
      seen.add(arr.buffer);
    }
  };
  addBuf(state.W_emb);
  addBuf(state.W_pos);
  addBuf(state.W_head);
  addBuf(state.lnFinal);
  addBuf(state.W_subword);
  for (const l of state.layers) {
    addBuf(l.Wq);
    addBuf(l.Wk);
    addBuf(l.Wv);
    addBuf(l.Wo);
    addBuf(l.m1);
    addBuf(l.m2);
    addBuf(l.ln1);
    addBuf(l.ln2);
  }
  return Array.from(seen);
}

let stopped = false;

self.onmessage = (event: MessageEvent<WorkerIncomingMessage>) => {
  const msg = event.data;
  if (msg.type === 'stop') {
    stopped = true;
    return;
  }

  if (msg.type === 'start') {
    stopped = false;
    const engine = new LikeMeEngine();
    engine.hydrateState(msg.state);
    engine.setSlotsPerWord(msg.slots);
    engine.rounds = msg.rounds;
    const activeMethod = msg.trainingMethod ?? engine.trainingMethod;
    engine.trainingMethod = activeMethod;

    const total = msg.lines.length * msg.rounds;
    let done = 0;
    let latestLoss = engine.lossHistory[engine.lossHistory.length - 1] ?? 0;
    let lastEmit = performance.now();
    let lastSnapshotEmit = lastEmit;

    const stepNext = () => {
      const sliceStart = performance.now();
      while (done < total && !stopped) {
        const roundIdx = Math.floor(done / msg.lines.length);
        const lineIdx = done % msg.lines.length;
        const nowBefore = performance.now();
        const shouldRecordTelemetry =
          done === total - 1 || nowBefore - lastEmit >= 120;

        latestLoss = engine.trainLineWithMethod(
          msg.lines[lineIdx],
          activeMethod,
          shouldRecordTelemetry
        );
        done += 1;

        const now = performance.now();
        if (now - lastEmit >= 110 || done === total) {
          lastEmit = now;
          const includeHeavySnapshot =
            done === total || now - lastSnapshotEmit >= 280;
          if (includeHeavySnapshot) {
            lastSnapshotEmit = now;
          }
          const out: WorkerOutgoingMessage = {
            type: 'progress',
            percent: Math.round((done / total) * 100),
            done,
            total,
            currentRound: roundIdx + 1,
            totalRounds: msg.rounds,
            currentLoss: latestLoss,
            snapshot: includeHeavySnapshot
              ? engine.getSnapshot(msg.memoryCount)
              : undefined,
            telemetry: shouldRecordTelemetry ? engine.lastTelemetry : undefined,
          };
          self.postMessage(out);
        }

        // Yield control to Worker event loop every 24ms so 'stop' messages are processed immediately
        if (now - sliceStart >= 24 && done < total) {
          setTimeout(stepNext, 0);
          return;
        }
      }

      let evoSummary: string | null = null;
      if (!stopped && engine.autoEvolveEnabled && engine.vocab.length >= 2) {
        const evo = engine.runSelfEvolutionCycle();
        if (evo.ran) {
          evoSummary = evo.summary;
        }
      }

      const serialized = engine.serializeState();
      const finalMsg: WorkerOutgoingMessage = {
        type: 'complete',
        stopped,
        done,
        total,
        latestLoss,
        evoSummary,
        state: serialized,
        snapshot: engine.getSnapshot(msg.memoryCount),
        examples: engine.examples,
        telemetry: engine.lastTelemetry,
      };
      const transferables = collectStateTransferables(serialized);
      self.postMessage(finalMsg, { transfer: transferables });
    };

    stepNext();
  }
};
