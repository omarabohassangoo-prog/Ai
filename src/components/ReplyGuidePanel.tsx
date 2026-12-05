import type { ModelSnapshot } from '../types/model';

interface ReplyGuidePanelProps {
  snapshot: ModelSnapshot;
}

export function ReplyGuidePanel({ snapshot }: ReplyGuidePanelProps) {
  const steps = [
    {
      num: '01',
      title: 'دمج ذاكرة المحادثة مع الجذور الصرفية',
      desc: `يدمج المحرك آخر رسائل المحادثة مع سؤالك داخل نافذة ${snapshot.contextLength} كلمة، ويفكك الكلمات غير المرئية إلى جذور صرفية (${snapshot.subwordBuckets} جذر) حتى يفهم اللواحق والضمائر.`,
    },
    {
      num: '02',
      title: `الاستدلال العصبي من انتباه الطبقة ${snapshot.layersCount}`,
      desc: `يمرر السياق عبر ${snapshot.layersCount} طبقات انتباه بـ ${snapshot.numHeads} رؤوس ويعرض لك في «مسار الاستدلال» أعلى الكلمات التي ركز عليها الانتباه وتوقعات طبقة الإخراج الحقيقية.`,
    },
    {
      num: '03',
      title: 'تطور الرد تلقائياً حسب حجم الشبكة وخانات الوزن',
      desc: `كلما زادت أبعاد الشبكة (${snapshot.layersCount}×${snapshot.dim}) وخانات الكلمة (${snapshot.perWordSlots.toLocaleString('en-US')} خانة)، اتسعت نافذة الذاكرة ومدى التوليد وترابطت مسارات التفكير تلقائياً: المستوى الحالي «${snapshot.replyCapacityTier}» (${snapshot.replyIntelligencePercent}%).`,
    },
    {
      num: '04',
      title: 'التعرّف الذاتي والاسترجاع الهجين الموثق',
      desc: 'عند سؤاله عن ذاته يقدم تقريراً حياً من بنيته، وعند مطابقة مثال مدرب يجمع بين أوزان المثال وتوقعات المحول وربط السلاسل المتعلمة.',
    },
    {
      num: '05',
      title:
        snapshot.wordRepetitionMode === 'unique'
          ? 'التطوير التلقائي ومنع التكرار للرد'
          : `تحسين الرد عبر النسخ السياقية (${snapshot.maxRepeatsPerWord}×/كلمة)`,
      desc:
        snapshot.wordRepetitionMode === 'unique'
          ? 'يرصد الأسئلة الضعيفة كفجوات تعلم، ويرفع وزن الخانات السياقية مع تشديد منع تكرار الكلمات دون زيادة حجم القاموس مع حفظ الأوزان السابقة.'
          : `يختار المحرك نسخة الكلمة المطابقة لسياق السؤال من بين ${snapshot.maxRepeatsPerWord} نسخ متاحة، ويدمج احتمالاتها في طبقة الإخراج ليخرج الرد بصياغة عربية نظيفة ومطابقة للمعنى المقصود.`,
    },
  ];
  return (
    <aside
      aria-label="شرح طريقة الرد والتفكير"
      className="flex h-full flex-col rounded-xl border border-slate-800 bg-[#111A2C]"
    >
      <div className="border-b border-slate-800 px-5 py-4">
        <h2 className="font-display text-base font-bold text-slate-100">
          شرح طريقة الرد والتفكير
        </h2>
        <p className="mt-0.5 text-xs text-slate-400">
          الآلية الفعلية لاستخراج الردود من الأوزان والانتقالات لأغراض التطوير والتجربة
        </p>
      </div>

      <ol className="flex-1 divide-y divide-slate-800/70 px-5 py-2">
        {steps.map((step) => (
          <li key={step.num} className="py-3 first:pt-2 last:pb-2">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-xs font-semibold text-amber-400 tabular-nums shrink-0">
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
          <span>المفردات: {snapshot.vocabCount.toLocaleString('en-US')}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>الأمثلة: {snapshot.examplesCount.toLocaleString('en-US')}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>الروابط: {snapshot.transitionsCount.toLocaleString('en-US')}</span>
        </div>
        <p className="text-[11px] leading-relaxed text-slate-400">
          للتجربة: اسأل بصيغة مطابقة للتدريب ثم بدّل كلمة واحدة لمراقبة أثر النقاط (+2 / +1 / +10) ووزن المثال.
        </p>
      </div>
    </aside>
  );
}
