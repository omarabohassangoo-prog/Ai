import { COMPREHENSION_SAMPLES } from './samples/comprehension';
import { CONVERSATION_SAMPLES } from './samples/conversation';
import { GEMINI4_HYDROGEN_SAMPLES } from './samples/gemini4Hydrogen';
import { GENERAL_SAMPLES } from './samples/general';
import { LANGUAGE_SAMPLES } from './samples/language';
import { SCIENCES_SAMPLES } from './samples/sciences';
import { SKILLS_SAMPLES } from './samples/skills';
import { SOFTWARE_DESIGN_SAMPLES } from './samples/softwareDesign';
import {
  ANALYSIS_SAMPLES,
  ANALYZE_QUERY_SAMPLES,
  INVESTIGATION_EVIDENCE_SAMPLES,
  JUDICIARY_DISCERNMENT_SAMPLES,
  REASONING_SAMPLES,
  UNDERSTAND_QUERY_SAMPLES,
} from './samples/specializedAnalysis';
import {
  EGO_CONSCIOUSNESS_SAMPLES,
  HUMAN_DEV_SAMPLES,
  LOVE_EMOTIONS_SAMPLES,
  MATHEMATICS_SAMPLES,
  PHYSICS_SAMPLES,
  PSYCHOLOGY_PERSONALITY_SAMPLES,
  SADNESS_COMFORT_SAMPLES,
} from './samples/specializedHumanitiesScience';
import {
  EXPLANATION_SAMPLES,
  EXPRESSION_SAMPLES,
  HUMOR_BANTER_SAMPLES,
  JOKES_LAUGHTER_SAMPLES,
  POETRY_SAMPLES,
  STORIES_SAMPLES,
  TALE_SAMPLES,
} from './samples/specializedLiterature';
import {
  AI_CORE_SAMPLES,
  DESIGN_SAMPLES,
  INVENTION_SAMPLES,
  PRO_REPLY_SAMPLES,
  PROJECT_MGMT_SAMPLES,
  TS_TSX_SAMPLES,
} from './samples/specializedTech';
import { TECHNOLOGY_SAMPLES } from './samples/technology';

export type SampleCategoryId =
  | 'all'
  | 'specialized_all'
  | 'gemini4_hydrogen'
  | 'software_project_pack'
  | 'software_design'
  | 'pro_reply'
  | 'ts_tsx'
  | 'project_mgmt'
  | 'ai_core'
  | 'design'
  | 'invention'
  | 'understand_query'
  | 'analyze_query'
  | 'analysis'
  | 'reasoning'
  | 'investigation'
  | 'judiciary'
  | 'stories'
  | 'poetry'
  | 'tales'
  | 'expression'
  | 'explanation'
  | 'humor_banter'
  | 'jokes'
  | 'ego_consciousness'
  | 'love_emotions'
  | 'sadness'
  | 'human_dev'
  | 'psychology'
  | 'mathematics'
  | 'physics'
  | 'conversation'
  | 'sciences'
  | 'technology'
  | 'language'
  | 'skills'
  | 'comprehension'
  | 'general';

export interface SampleCategory {
  id: SampleCategoryId;
  label: string;
  description: string;
  items: string[];
}

export const SPECIALIZED_TRAINING_SAMPLES: string[] = [
  ...GEMINI4_HYDROGEN_SAMPLES,
  ...SOFTWARE_DESIGN_SAMPLES,
  ...PRO_REPLY_SAMPLES,
  ...TS_TSX_SAMPLES,
  ...PROJECT_MGMT_SAMPLES,
  ...AI_CORE_SAMPLES,
  ...DESIGN_SAMPLES,
  ...INVENTION_SAMPLES,
  ...UNDERSTAND_QUERY_SAMPLES,
  ...ANALYZE_QUERY_SAMPLES,
  ...ANALYSIS_SAMPLES,
  ...REASONING_SAMPLES,
  ...INVESTIGATION_EVIDENCE_SAMPLES,
  ...JUDICIARY_DISCERNMENT_SAMPLES,
  ...STORIES_SAMPLES,
  ...POETRY_SAMPLES,
  ...TALE_SAMPLES,
  ...EXPRESSION_SAMPLES,
  ...EXPLANATION_SAMPLES,
  ...HUMOR_BANTER_SAMPLES,
  ...JOKES_LAUGHTER_SAMPLES,
  ...EGO_CONSCIOUSNESS_SAMPLES,
  ...LOVE_EMOTIONS_SAMPLES,
  ...SADNESS_COMFORT_SAMPLES,
  ...HUMAN_DEV_SAMPLES,
  ...PSYCHOLOGY_PERSONALITY_SAMPLES,
  ...MATHEMATICS_SAMPLES,
  ...PHYSICS_SAMPLES,
];

export const BASE_TRAINING_SAMPLES: string[] = [
  ...CONVERSATION_SAMPLES,
  ...SCIENCES_SAMPLES,
  ...TECHNOLOGY_SAMPLES,
  ...LANGUAGE_SAMPLES,
  ...SKILLS_SAMPLES,
  ...COMPREHENSION_SAMPLES,
  ...GENERAL_SAMPLES,
];

export const ALL_TRAINING_SAMPLES: string[] = [
  ...SPECIALIZED_TRAINING_SAMPLES,
  ...BASE_TRAINING_SAMPLES,
];

export const SOFTWARE_PROJECT_PACK_SAMPLES: string[] = [
  ...SOFTWARE_DESIGN_SAMPLES,
  ...TS_TSX_SAMPLES,
  ...PROJECT_MGMT_SAMPLES,
  ...DESIGN_SAMPLES,
  ...PRO_REPLY_SAMPLES,
  ...AI_CORE_SAMPLES,
];

export const GEMINI4_HYDROGEN_PACK_SAMPLES: string[] = GEMINI4_HYDROGEN_SAMPLES;

export const SAMPLE_CATEGORIES: SampleCategory[] = [
  {
    id: 'all',
    label: 'جميع العينات الكاملة',
    description: `المكتبة الشاملة التي تضم ${ALL_TRAINING_SAMPLES.length.toLocaleString('en-US')} نص تدريب عبر كل المجالات وتصميم المشاريع`,
    items: ALL_TRAINING_SAMPLES,
  },
  {
    id: 'specialized_all',
    label: 'المجموعة المتخصصة الشاملة (كلها)',
    description: `${SPECIALIZED_TRAINING_SAMPLES.length.toLocaleString('en-US')} نص متخصص في تصميم المشاريع البرمجية والرد الاحترافي وTSX والقصص والتحليل والعلوم`,
    items: SPECIALIZED_TRAINING_SAMPLES,
  },
  {
    id: 'gemini4_hydrogen',
    label: 'حزمة قالب Gemini 4 Hydrogen (منهجي + منع الهلوسة)',
    description: `${GEMINI4_HYDROGEN_PACK_SAMPLES.length.toLocaleString('en-US')} عينة مصممة لتدريب Gemini 4 Hydrogen: تفكير متسلسل + تحقق صارم + أزواج تباين لمنع الهلوسة`,
    items: GEMINI4_HYDROGEN_PACK_SAMPLES,
  },
  {
    id: 'software_project_pack',
    label: 'حزمة تصميم المشاريع البرمجية المتكاملة',
    description: `تجمع ${SOFTWARE_PROJECT_PACK_SAMPLES.length.toLocaleString('en-US')} عينة: معمارية المشاريع + قواعد البيانات + API + الأمان + TS/TSX + التصميم + إدارة المشاريع`,
    items: SOFTWARE_PROJECT_PACK_SAMPLES,
  },
  {
    id: 'software_design',
    label: 'تصميم وهندسة المشاريع البرمجية',
    description: `${SOFTWARE_DESIGN_SAMPLES.length.toLocaleString('en-US')} عينة في المعمارية، تحليل المتطلبات، ERD، الخلفية، الأمان، الواجهات، المخططات العملية، والـ DevOps`,
    items: SOFTWARE_DESIGN_SAMPLES,
  },
  {
    id: 'pro_reply',
    label: 'كيف يولد رد احترافي',
    description: 'اسس صياغة الردود المتزنة والواضحة والاحترافية',
    items: PRO_REPLY_SAMPLES,
  },
  {
    id: 'ts_tsx',
    label: 'البرمجة بلغة TS و TSX',
    description: 'تايب سكربت ورياكت والانواع والخطافات والمكونات',
    items: TS_TSX_SAMPLES,
  },
  {
    id: 'project_mgmt',
    label: 'إدارة المشاريع',
    description: 'النطاق والوقت والمخاطر والمسار الحرج واجايل وكانبان',
    items: PROJECT_MGMT_SAMPLES,
  },
  {
    id: 'ai_core',
    label: 'الذكاء الاصطناعي',
    description: 'المحولات والانتباه والاوزان والتدريب والحد من الهلوسة',
    items: AI_CORE_SAMPLES,
  },
  {
    id: 'understand_query',
    label: 'فهم سؤال المستخدم',
    description: 'استخلاص النية والسياق والقيود ومعاني الاستفهام',
    items: UNDERSTAND_QUERY_SAMPLES,
  },
  {
    id: 'analyze_query',
    label: 'تحليل سؤال المستخدم',
    description: 'تفكيك الكلمات المفتاحية والروابط والضمائر واوزان السؤال',
    items: ANALYZE_QUERY_SAMPLES,
  },
  {
    id: 'analysis',
    label: 'التحليل',
    description: 'التفكيك المنهجي وتحليل الجذور والبيانات والمقارنة',
    items: ANALYSIS_SAMPLES,
  },
  {
    id: 'reasoning',
    label: 'الاستدلال',
    description: 'الاستنباط والاستقراء والقياس وكشف المغالطات المنطقية',
    items: REASONING_SAMPLES,
  },
  {
    id: 'investigation',
    label: 'التحقيق والأدلة',
    description: 'جمع القرائن وسلسلة الحفظ والتحقق المتقاطع والحياد',
    items: INVESTIGATION_EVIDENCE_SAMPLES,
  },
  {
    id: 'judiciary',
    label: 'القضاء وتقدير الأمور',
    description: 'قواعد العدل والبينات وموازنة المصالح والمفاسد والحكمة',
    items: JUDICIARY_DISCERNMENT_SAMPLES,
  },
  {
    id: 'stories',
    label: 'القصص',
    description: 'بناء القصة القصيرة والحبكة والشخصيات وقصص معبرة',
    items: STORIES_SAMPLES,
  },
  {
    id: 'poetry',
    label: 'الشعر',
    description: 'العروض والقوافي والتذوق وابيات الحكمة والشعر العربي',
    items: POETRY_SAMPLES,
  },
  {
    id: 'tales',
    label: 'الحكاية',
    description: 'حكايات تراثية وحكم رمزية باسلوب قريب وشيق',
    items: TALE_SAMPLES,
  },
  {
    id: 'expression',
    label: 'التعبير',
    description: 'تنظيم المقال والاسلوب الادبي والتعبير الابداعي والوظيفي',
    items: EXPRESSION_SAMPLES,
  },
  {
    id: 'explanation',
    label: 'الشرح',
    description: 'تبسيط المفاهيم خطوة بخطوة والتشبيه التعليمي والتدرج',
    items: EXPLANATION_SAMPLES,
  },
  {
    id: 'ego_consciousness',
    label: 'الأنا والوعي والإدراك',
    description: 'فهم الذات والوعي اللحظي والادراك الحسي والاجتماعي',
    items: EGO_CONSCIOUSNESS_SAMPLES,
  },
  {
    id: 'love_emotions',
    label: 'الحب والمشاعر',
    description: 'المودة والاحترام والامان العاطفي والتعبير الوجداني المتزن',
    items: LOVE_EMOTIONS_SAMPLES,
  },
  {
    id: 'sadness',
    label: 'الحزن والمواساة',
    description: 'التعامل الرحيم مع الحزن والفقد وفن المواساة والتعافي',
    items: SADNESS_COMFORT_SAMPLES,
  },
  {
    id: 'humor_banter',
    label: 'الدعابة',
    description: 'المزاح اللطيف والذوق الرفيع في تلطيف الاجواء',
    items: HUMOR_BANTER_SAMPLES,
  },
  {
    id: 'jokes',
    label: 'النكت والضحك',
    description: 'طرائف نظيفة خفيفة وفوائد الضحك الايجابي',
    items: JOKES_LAUGHTER_SAMPLES,
  },
  {
    id: 'design',
    label: 'التصميم',
    description: 'واجهات UI/UX والتباين والخطوط والانظمة البصرية',
    items: DESIGN_SAMPLES,
  },
  {
    id: 'invention',
    label: 'الاختراع',
    description: 'منهجية الابتكار والنماذج الاولية والمحاكاة الحيوية',
    items: INVENTION_SAMPLES,
  },
  {
    id: 'mathematics',
    label: 'الرياضيات',
    description: 'الجبر والهندسة والاحتمالات والمتجهات والتفاضل والتكامل',
    items: MATHEMATICS_SAMPLES,
  },
  {
    id: 'physics',
    label: 'الفيزياء',
    description: 'الميكانيكا والكهرباء والموجات والكم والنسبية والطاقة',
    items: PHYSICS_SAMPLES,
  },
  {
    id: 'human_dev',
    label: 'التنمية البشرية',
    description: 'الانضباط وعقلية النمو وبناء العادات وتطوير الذات',
    items: HUMAN_DEV_SAMPLES,
  },
  {
    id: 'psychology',
    label: 'علم النفس وتحليل الشخصية',
    description: 'السمات الخمس والحيل الدفاعية والتعلق والمرونة النفسية',
    items: PSYCHOLOGY_PERSONALITY_SAMPLES,
  },
  {
    id: 'conversation',
    label: 'المحادثة والتعامل (الاساسية)',
    description: 'الحوارات الهادئة واللهجة والتعامل والاخلاق',
    items: CONVERSATION_SAMPLES,
  },
  {
    id: 'sciences',
    label: 'العلوم الطبيعية (الاساسية)',
    description: 'الكيمياء والاحياء والفضاء والبيئة',
    items: SCIENCES_SAMPLES,
  },
  {
    id: 'technology',
    label: 'التقنيات والشبكات (الاساسية)',
    description: 'انظمة التشغيل والويب وقواعد البيانات والامن السيبراني',
    items: TECHNOLOGY_SAMPLES,
  },
  {
    id: 'language',
    label: 'اللغة والبلاغة (الاساسية)',
    description: 'النحو والصرف والاملاء والادب العربي',
    items: LANGUAGE_SAMPLES,
  },
  {
    id: 'skills',
    label: 'المهارات والتفكير (الاساسية)',
    description: 'ادارة الوقت وحل المشكلات والتخطيط والتواصل',
    items: SKILLS_SAMPLES,
  },
  {
    id: 'comprehension',
    label: 'الفهم والاستيعاب (الاساسية)',
    description: 'الربط السببي والاستنتاج وقراءة السياق',
    items: COMPREHENSION_SAMPLES,
  },
  {
    id: 'general',
    label: 'المعرفة العامة (الاساسية)',
    description: 'الجغرافيا والتاريخ والاقتصاد والمعارف الموسوعية',
    items: GENERAL_SAMPLES,
  },
];
