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
      snapshot: ModelSnapshot;
      telemetry: NetworkTelemetry;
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

    const loop = () => {
      const chunkStart = performance.now();

      for (let r = 0; r < msg.rounds; r++) {
        for (const line of msg.lines) {
          if (stopped) break;
          // If resuming/running synchronously in chunked slices, we iterate linearly via flat index instead
          void r;
          void line;
          break;
        }
        break;
      }

      // Linear iteration across rounds * lines so we can yield cleanly between chunks to receive 'stop' messages
      const stepNext = () => {
        const sliceStart = performance.now();
        while (done < total && !stopped) {
          const roundIdx = Math.floor(done / msg.lines.length);
          const lineIdx = done % msg.lines.length;
          latestLoss = engine.trainLineWithMethod(msg.lines[lineIdx], activeMethod);
          done += 1;

          const now = performance.now();
          if (now - lastEmit >= 110 || done === total) {
            lastEmit = now;
            const out: WorkerOutgoingMessage = {
              type: 'progress',
              percent: Math.round((done / total) * 100),
              done,
              total,
              currentRound: roundIdx + 1,
              totalRounds: msg.rounds,
              currentLoss: latestLoss,
              snapshot: engine.getSnapshot(msg.memoryCount),
              telemetry: engine.lastTelemetry,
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

        const finalMsg: WorkerOutgoingMessage = {
          type: 'complete',
          stopped,
          done,
          total,
          latestLoss,
          evoSummary,
          state: engine.serializeState(),
          snapshot: engine.getSnapshot(msg.memoryCount),
          examples: engine.examples,
          telemetry: engine.lastTelemetry,
        };
        self.postMessage(finalMsg);
      };

      void chunkStart;
      stepNext();
    };

    loop();
  }
};
