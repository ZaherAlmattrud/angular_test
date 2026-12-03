import { FormStepConfig } from './form-step/form-step';

/**
 * تعريف مراحل وحقول نموذج تقديم الطلب بصيغة بيانات مجردة (Config/Schema).
 * ملاحظة معمارية: هذه البيانات مُعدة حالياً كـ Schema محلي، ويمكن لاحقاً استبدالها
 * أو تحميلها ديناميكياً عبر استدعاء API يعيد نفس بنية FormStepConfig[]
 * دون الحاجة لتعديل مكوّن العرض FormStep أو منطق التنقل في المكوّن الأب.
 */
export const APPLICATION_STEPS: readonly FormStepConfig[] = [
    {
        stepNumber: 1,
        title: 'الشروط والتواصل',
        description: 'يرجى تأكيد الموافقة على الشروط وإدخال بيانات التواصل الأساسية.',
        fields: [
            {
                name: 'termsAccepted',
                label: 'أقرّ بصحة البيانات وأوافق على الشروط والأحكام',
                type: 'checkbox',
                required: true,
            },
            {
                name: 'applicantName',
                label: 'اسم مقدم الطلب',
                type: 'text',
                placeholder: 'أدخل الاسم الكامل',
                required: true,
            },
            {
                name: 'phone',
                label: 'رقم الهاتف',
                type: 'tel',
                placeholder: '09XXXXXXXX',
                required: true,
            },
            {
                name: 'email',
                label: 'البريد الإلكتروني',
                type: 'email',
                placeholder: 'example@domain.com',
                required: true,
            },
        ],
    },
    {
        stepNumber: 2,
        title: 'بيانات الترخيص',
        description: 'حدد نوع طلب الترخيص والبيانات الأساسية للمنشأة.',
        fields: [
            {
                name: 'licenseType',
                label: 'نوع الترخيص',
                type: 'select',
                required: true,
                options: [
                    { label: 'ترخيص جديد', value: 'new' },
                    { label: 'تجديد ترخيص', value: 'renewal' },
                    { label: 'تعديل بيانات', value: 'amendment' },
                ],
            },
            {
                name: 'facilityName',
                label: 'اسم المحطة / المنشأة',
                type: 'text',
                placeholder: 'أدخل اسم المنشأة',
                required: true,
            },
        ],
    },
    {
        stepNumber: 3,
        title: 'الموقع والتصنيف',
        description: 'بيانات الموقع الجغرافي وتصنيف المحطة.',
        fields: [
            {
                name: 'governorate',
                label: 'المحافظة',
                type: 'select',
                required: true,
                options: [
                    { label: 'دمشق', value: 'damascus' },
                    { label: 'ريف دمشق', value: 'rural_damascus' },
                    { label: 'حلب', value: 'aleppo' },
                    { label: 'حمص', value: 'homs' },
                ],
            },
            {
                name: 'address',
                label: 'العنوان التفصيلي',
                type: 'text',
                placeholder: 'المنطقة / الشارع / أقرب نقطة دالة',
                required: true,
            },
            {
                name: 'tanksCount',
                label: 'عدد الخزانات',
                type: 'number',
                placeholder: '0',
            },
        ],
    },
    {
        stepNumber: 4,
        title: 'المرفقات والإرسال',
        description: 'تأكيد الجاهزية النهائية قبل إرسال الطلب.',
        fields: [
            {
                name: 'supportingPdf',
                label: 'ملف المرفقات (PDF)',
                type: 'file',
                accept: '.pdf',
                required: true,
            },
            {
                name: 'attachmentsReady',
                label: 'تم تجهيز جميع الوثائق والمرفقات المطلوبة',
                type: 'checkbox',
                required: true,
            },
            {
                name: 'notes',
                label: 'ملاحظات إضافية',
                type: 'text',
                placeholder: 'أي ملاحظات تود إضافتها للطلب (اختياري)',
            },
        ],
    },
];