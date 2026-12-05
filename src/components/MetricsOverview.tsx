import { useEffect, useRef } from 'react';
import type { ModelSnapshot } from '../types/model';

interface MetricsOverviewProps {
  snapshot: ModelSnapshot;
}

export function MetricsOverview({ snapshot }: MetricsOverviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, width, height);

    // Subtle horizontal reference grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let row = 1; row <= 3; row++) {
      const y = (height / 4) * row;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    const data = snapshot.lossHistory;
    if (data.length === 0) return;

    const maxLoss = Math.max(2.5, ...data);
    const minLoss = Math.min(0, ...data);
    const range = Math.max(0.1, maxLoss - minLoss);
    const padY = 10;
    const plotH = height - padY * 2;
    const stepX = data.length > 1 ? width / (data.length - 1) : width;

    // Area gradient under curve
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, 'rgba(16, 185, 129, 0.22)');
    gradient.addColorStop(1, 'rgba(16, 185, 129, 0.0)');

    ctx.beginPath();
    data.forEach((val, idx) => {
      const x = data.length === 1 ? width / 2 : idx * stepX;
      const norm = (val - minLoss) / range;
      const y = padY + plotH - norm * plotH;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });

    if (data.length > 1) {
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fillStyle = gradient;
      ctx.fill();
    }

    // Main emerald loss stroke
    ctx.beginPath();
    data.forEach((val, idx) => {
      const x = data.length === 1 ? width / 2 : idx * stepX;
      const norm = (val - minLoss) / range;
      const y = padY + plotH - norm * plotH;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }, [snapshot.lossHistory]);

  return (
    <section
      id="metrics"
      aria-label="إحصائيات النموذج ومنحنى الخسارة"
      className="rounded-xl border border-slate-800 bg-[#111A2C]"
    >
      <div className="grid grid-cols-2 divide-y divide-slate-800 md:grid-cols-4 md:divide-y-0 md:divide-x md:divide-x-reverse">
        <div className="px-5 py-4">
          <div className="text-xs text-slate-400">المفردات المتعلمة</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
              {snapshot.vocabCount.toLocaleString('en-US')}
            </span>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {snapshot.wordRepetitionMode === 'allow_repeat' &&
              snapshot.repeatedVariantsCount > 0
                ? `${snapshot.uniqueBaseWordsCount.toLocaleString('en-US')} أساسية + ${snapshot.repeatedVariantsCount.toLocaleString('en-US')} نسخة · ${snapshot.examplesCount.toLocaleString('en-US')} مثال`
                : `${snapshot.examplesCount.toLocaleString('en-US')} مثال · ${snapshot.transitionsCount.toLocaleString('en-US')} انتقال`}
            </span>
          </div>
        </div>

        <div className="px-5 py-4">
          <div className="text-xs text-slate-400">إجمالي الأوزان وخانات الكلمات</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {snapshot.totalWeights.toLocaleString('en-US')}
            </span>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {snapshot.totalWeights === 0
                ? 'فارغ (يُبنى عند التدريب)'
                : `${snapshot.vocabCount.toLocaleString('en-US')} مدخل × ${snapshot.perWordSlots.toLocaleString('en-US')} خانة`}
            </span>
          </div>
        </div>

        <div className="px-5 py-4">
          <div className="text-xs text-slate-400">معدل الخسارة (Loss)</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {snapshot.lastLoss !== null ? snapshot.lastLoss.toFixed(3) : '—'}
            </span>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {snapshot.totalTrain.toLocaleString('en-US')} خطوة
            </span>
          </div>
        </div>

        <div className="px-5 py-4">
          <div className="text-xs text-slate-400">ذاكرة المحادثة</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {snapshot.memoryCount.toLocaleString('en-US')}
            </span>
            <span className="text-xs text-slate-500">رسالة</span>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-800 px-5 py-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>منحنى تقليل الخسارة أثناء التدريب (آخر 120 خطوة)</span>
          <span className="text-slate-500">
            Embedding ({snapshot.dim}) · {snapshot.layersCount}× [Attention ({snapshot.numHeads}H) + MLP ({snapshot.hiddenDim})] · Head · ذاكرة · تفكير
          </span>
        </div>
        <div className="relative h-20 w-full overflow-hidden rounded-lg bg-[#070B14] border border-slate-800/80">
          <canvas
            ref={canvasRef}
            className="h-full w-full block"
            aria-label="رسم بياني لمنحنى الخسارة"
          />
          {snapshot.lossHistory.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-slate-500">
              النموذج فارغ حالياً — يظهر منحنى الخسارة بمجرد بدء التدريب
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
