import type { ModelSnapshot } from '../types/model';

interface TrainingGuidePanelProps {
  snapshot: ModelSnapshot;
}

export function TrainingGuidePanel({ snapshot }: TrainingGuidePanelProps) {
  const steps = [
    {
      num: '01',
      title: 'تفكيك كل سطر إلى وحدة تعلم',
      desc: 'يتجاهل المحرك السطور القصيرة (أقل من 3 أحرف). عند وجود علامة «؟» أو «?» ينفصل السطر إلى سؤال وجواب، وإلا يُسجل النص كاملاً كوحدة مباشرة.',
    },
    {
      num: '02',
      title: 'تحديث الانتقالات ووزن المثال',
      desc: 'تُسجل الروابط المتجاورة بين كل كلمتين متتاليتين. وإذا تكرر نفس السؤال والجواب، لا تُنشأ نسخة جديدة بل يرتفع وزن المثال بمقدار +1 فقط.',
    },
    {
      num: '03',
      title:
        snapshot.wordRepetitionMode === 'unique'
          ? 'تحديث تلقائي للخانات بدون تكرار الكلمة'
          : `فصل معاني الكلمة حتى ${snapshot.maxRepeatsPerWord} نسخ سياقية`,
      desc:
        snapshot.wordRepetitionMode === 'unique'
          ? `لا تتكرر الكلمة في القاموس أبداً؛ بل عند ظهورها مجدداً يحدد المحرك تلقائياً خانات محددة من رصيدها (${snapshot.perWordSlots.toLocaleString('en-US')} خانة) حسب السياق، ويحدثها بشكل تراكمي مع الحفاظ على الأوزان السابقة.`
          : `عند اختلاف السياق المحيط بالكلمة ينشئ المحرك نسخة سياقية مستقلة لها (حتى ${snapshot.maxRepeatsPerWord} نسخ لكل كلمة، ولكل منها ${snapshot.perWordSlots.toLocaleString('en-US')} خانة وزن) أو يعيد استخدام النسخة المطابقة، فتتحسن دقة تمييز المعاني المتشابهة في الرد.`,
    },
    {
      num: '04',
      title: `بناء ${snapshot.layersCount} طبقات بـ ${snapshot.numHeads} رؤوس مع التطبيع والجذور`,
      desc: `تبدأ الأوزان فارغة (0 وزن)، وعند التدريب تُبنى ${snapshot.layersCount} طبقات انتباه بـ ${snapshot.numHeads} رؤوس (بُعد ${snapshot.dim}×${snapshot.hiddenDim}) مع RMSNorm وتفعيل SiLU وجدول ${snapshot.subwordBuckets} جذر صرفي وسياق ${snapshot.contextLength} كلمة.`,
    },
    {
      num: '05',
      title: 'الانتشار الخلفي الكامل وAdamW في Web Worker',
      desc: `ينفذ المحرك انتشاراً خلفياً كاملاً عبر الطبقات الـ ${snapshot.layersCount} نحو التضمين والموضع والجذور باستخدام محسّن AdamW وتمرير الخلفيات في Web Worker دون تجميد الواجهة.`,
    },
  ];
  return (
    <aside
      aria-label="شرح طريقة التدريب وتعديل الأوزان"
      className="flex h-full flex-col rounded-xl border border-slate-800 bg-[#111A2C]"
    >
      <div className="border-b border-slate-800 px-5 py-4">
        <h2 className="font-display text-base font-bold text-slate-100">
          شرح طريقة التدريب وتعديل الأوزان
        </h2>
        <p className="mt-0.5 text-xs text-slate-400">
          خطوات معالجة النصوص وتحديث المصفوفات العصبية داخل المحرك
        </p>
      </div>

      <ol className="flex-1 divide-y divide-slate-800/70 px-5 py-2">
        {steps.map((step) => (
          <li key={step.num} className="py-3 first:pt-2 last:pb-2">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-xs font-semibold text-emerald-400 tabular-nums shrink-0">
                {step.num}.
              </span>
              <h3 className="text-xs font-semibold text-slate-100">
                {step.title}
              </h3>
            </div>
            <p className="mt-1 pr-6 text-xs leading-relaxed text-slate-400">
              {step.desc}
            </p>
          </li>
        ))}
      </ol>

      <div className="mt-auto border-t border-slate-800 bg-[#0E1626] px-5 py-3.5 rounded-b-xl space-y-1.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-slate-300 tabular-nums">
          <span>
            خانات الكلمة: {snapshot.perWordSlots.toLocaleString('en-US')}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            الأبعاد: {snapshot.dim} × {snapshot.hiddenDim} ({snapshot.numHeads} رؤوس)
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>السياق: {snapshot.contextLength} كلمة</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>AdamW: 0.008</span>
        </div>
        <p className="text-[11px] leading-relaxed text-slate-400">
          للتجربة: درّب سطوراً بصيغة «سؤال؟ جواب» لجولة 1، ثم كرّر 3 أو 30 جولة لمراقبة هبوط Loss وارتفاع أوزان الأمثلة.
        </p>
      </div>
    </aside>
  );
}
