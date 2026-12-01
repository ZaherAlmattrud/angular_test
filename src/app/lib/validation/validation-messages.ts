import { ValidationErrors } from '@angular/forms';

type ValidationMessageFactory = (
  error: unknown,
  errors: ValidationErrors,
) => string;

// One central place for all validation messages used by <erp-field-error>.
// The keys must match Angular error keys: required, email, minlength, etc.
export const VALIDATION_MESSAGES: Record<
  string,
  string | ValidationMessageFactory
> = {
  calendarDateInvalid: 'يرجى اختيار تاريخ صحيح.',
  calendarDateOrder: (error) =>
    `يجب أن يكون التاريخ مساوياً أو لاحقاً لـ${(error as { earlierLabel: string }).earlierLabel}.`,
  dateRangeIncomplete: 'يرجى إدخال تاريخ الإصدار وتاريخ الانتهاء معاً.',
  dateRangeInvalid: 'يرجى اختيار تاريخ إصدار وتاريخ انتهاء صحيحين.',
  dateRangeOrder: 'يجب أن يكون تاريخ الانتهاء بعد تاريخ الإصدار.',
  dateMinimumRemainingMonths: (error) =>
    `يجب أن تتبقى على تاريخ الانتهاء ${(error as { months: number }).months} أشهر على الأقل من اليوم.`,
  required: 'هذا الحقل مطلوب.',
  requiredTrue: 'يجب الموافقة على الشروط والأحكام قبل المتابعة.',
  settlementRequirementsAccepted:
    'يجب الموافقة على متطلبات تسوية أوضاع المحطات قبل المتابعة.',
  syrianMobile: 'رقم الهاتف يجب أن يبدأ بـ 09 ويتألف من 10 أرقام.',
  internationalPhone:
    'أدخل علامة (+) ثم رمز الدولة ورقم الهاتف، على أن يتكوّن من 8 إلى 15 رقماً دون مسافات أو رموز أخرى، مثل \u2066+9639XXXXXXXX\u2069.',
  notBlank: 'لا يمكن أن يحتوي الحقل على مسافات فقط.',
  nonWesternDigits: 'الأرقام العربية غير مسموحة هنا.',
  digitsOnly: 'يُسمح بإدخال الأرقام فقط بدون مسافات أو رموز.',
  decimalNumber: 'أدخل رقماً صحيحاً ويُسمح بالكسور العشرية.',
  maxDigits: (error) => `أدخل ${(error as { max: number }).max} أرقام كحد أقصى.`,
  digitCountBetween: (error) => {
    const value = error as { min: number; max: number };
    return `أدخل من ${value.min} إلى ${value.max} أرقام.`;
  },
  email: 'يرجى إدخال بريد إلكتروني بصيغة صحيحة مثل name@example.com.',
  pattern: 'صيغة القيمة المدخلة غير صحيحة.',
  yearFormat: 'أدخل سنة بأربعة أرقام إنجليزية.',
  yearInFuture: (error) => {
    const value = error as { maxYear: number };
    return `لا يمكن أن تكون سنة التاريخ بعد ${value.maxYear}.`;
  },

  emailFormat: 'يرجى إدخال بريد إلكتروني بصيغة صحيحة مثل name@example.com.',
  emailInvalidCharacters: 'البريد الإلكتروني يحتوي على رموز غير مسموحة.',
  emailNoSpaces: 'البريد الإلكتروني لا يجب أن يحتوي على مسافات.',
  emailLength: 'يجب ألا يزيد البريد الإلكتروني عن 254 حرفاً.',
  httpUrl: 'أدخل رابطاً صحيحاً يبدأ بـ http:// أو https://.',
  verificationCode: (error) => {
    const value = error as { requiredLength: number };

    return `يجب أن يتكوّن رمز التحقق من ${value.requiredLength} حرفاً أو رقماً.`;
  },
  strongPassword: 'كلمة المرور ضعيفة. أضف حروفًا وأرقامًا ورمزًا.',

  arabicFullName: 'يجب إدخال الاسم الثلاثي باللغة العربية فقط،',
  arabicName: 'يجب إدخال الاسم باللغة العربية فقط.',
  companyLicenceDateInvalid: 'يرجى اختيار تاريخ ترخيص شركة صحيح.',
  companyLicenceDateBeforeToday:
    'يجب أن يكون تاريخ ترخيص الشركة قبل تاريخ اليوم.',
  dateOfBirthInvalid: 'يرجى اختيار تاريخ ولادة صحيح.',
  dateOfBirthInFuture: 'لا يمكن أن يكون تاريخ الولادة في المستقبل.',
  dateOfBirthMinimumAge: (error) => {
    const value = error as { minimumAgeYears: number };

    return `يجب ألا يقل عمر مقدم الطلب عن ${value.minimumAgeYears} سنة.`;
  },
  dateOfBirthMaximumAge: (error) => {
    const value = error as { maximumAgeYears: number };

    return `يجب ألا يزيد عمر مقدم الطلب عن ${value.maximumAgeYears} سنة.`;
  },
  companyName:
    'استخدم الأحرف والأرقام والرموز المسموح بها فقط، مع تضمين حرف أو رقم واحد على الأقل.',

  letterDigitsOnly: 'يُسمح بإدخال الحروف والأرقام فقط بدون مسافات أو رموز.',
  maximumPartners: (error) => {
    const value = error as { max: number };

    return `لا يمكن إضافة أكثر من ${value.max} شريك.`;
  },
  coordinateRange: (error) => {
    const value = error as {
      label: 'latitude' | 'longitude';
      min: number;
      max: number;
    };
    const label = value.label === 'latitude' ? 'خط العرض' : 'خط الطول';

    return `${label} يجب أن يكون رقماً بين ${value.min} و ${value.max}.`;
  },
  attachmentFileType:
    'نوع الملف غير مدعوم. الرجاء رفع ملف PDF أو صورة بصيغة JPG أو PNG أو WebP.',
  attachmentUnreadable: 'تعذر قراءة الملف. الرجاء اختيار ملف آخر.',
  attachmentRequired: 'هذا المستند مطلوب. اختر ملفاً وارفعه للمتابعة.',
  attachmentRejected: 'الملف المختار غير صالح. اختر ملفاً آخر للمتابعة.',
  attachmentUploadFailed: 'فشل رفع الملف. حاول مرة أخرى.',
  attachmentScanFailed: 'تعذر فحص الملف. أعد رفعه أو حدّث حالة المرفقات.',
  attachmentScanRejected: 'لم يجتز الملف الفحص. اختر ملفاً آخر وأعد رفعه.',
  minimumItems: (error) => {
    const value = error as { minimum: number };
    return `يجب إضافة ${value.minimum} صف على الأقل في هذا القسم.`;
  },
  attachmentBrokenImage: 'الصورة غير صالحة أو تالفة. الرجاء اختيار صورة أخرى.',
  attachmentBrokenPdf: 'ملف PDF غير صالح أو تالف. الرجاء اختيار ملف آخر.',
  attachmentFileSize: (error) => {
    const value = error as { maxBytes: number };
    const sizeInMb = value.maxBytes / (1024 * 1024);

    return `حجم الملف يجب ألا يتجاوز ${Number.isInteger(sizeInMb) ? sizeInMb : sizeInMb.toFixed(1)}MB.`;
  },
  qualificationOptions:
    'تعذر تحميل حقول هذا المؤهل. أعد اختيار نوع المؤهل للمحاولة مرة أخرى.',
  backend: (error) =>
    typeof error === 'string' && error.trim()
      ? error
      : 'رفض الخادم القيمة المدخلة.',

  minlength: (error) => {
    const value = error as { requiredLength: number };
    return `يجب ألا يقل عدد الأحرف عن ${value.requiredLength}.`;
  },
  maxlength: (error) => {
    const value = error as { requiredLength: number };
    return `يجب ألا يزيد عدد الأحرف عن ${value.requiredLength}.`;
  },
  min: (error) => {
    const value = error as { min: number };
    return `القيمة يجب ألا تقل عن ${value.min}.`;
  },
  max: (error) => {
    const value = error as { max: number };
    return `القيمة يجب ألا تزيد عن ${value.max}.`;
  },
};

export const DEFAULT_VALIDATION_MESSAGE = 'القيمة المدخلة غير صحيحة.';

// English messages used by bilingual forms. Existing callers default to Arabic.
export const EN_VALIDATION_MESSAGES: Record<
  string,
  string | ValidationMessageFactory
> = {
  dateRangeIncomplete: 'Enter both the issue date and expiry date.',
  dateRangeInvalid: 'Choose valid issue and expiry dates.',
  dateRangeOrder: 'The expiry date must be later than the issue date.',
  dateMinimumRemainingMonths: (error) =>
    `The expiry date must be at least ${(error as { months: number }).months} calendar months from today.`,
  required: 'This field is required.',
  requiredTrue: 'You must agree to the terms and conditions before continuing.',
  decimalNumber: 'Enter a valid number. Decimals are allowed.',
  maxDigits: (error) => `Enter no more than ${(error as { max: number }).max} digits.`,
  digitCountBetween: (error) => {
    const value = error as { min: number; max: number };
    return `Enter between ${value.min} and ${value.max} digits.`;
  },
  attachmentFileType:
    'Unsupported file type. Upload a PDF, JPG, PNG or WebP file.',
  attachmentUnreadable: 'The file could not be read. Choose another file.',
  attachmentRequired: 'This document is required. Upload a file to continue.',
  attachmentRejected: 'The selected file is invalid. Choose another file.',
  attachmentUploadFailed: 'The file could not be uploaded. Try again.',
  attachmentScanFailed:
    'The file could not be scanned. Upload it again or refresh attachment status.',
  attachmentScanRejected:
    'The file did not pass scanning. Choose another file and upload it again.',
  attachmentFileSize: (error) => {
    const sizeInMb = (error as { maxBytes: number }).maxBytes / (1024 * 1024);
    return `The file must not exceed ${Number.isInteger(sizeInMb) ? sizeInMb : sizeInMb.toFixed(1)}MB.`;
  },
  minimumItems: (error) =>
    `Add at least ${(error as { minimum: number }).minimum} rows in this section.`,
  verificationCode: (error) =>
    `The verification code must contain ${(error as { requiredLength: number }).requiredLength} letters or digits.`,
  notBlank: 'This field cannot contain spaces only.',
  companyName:
    'Use only permitted letters, digits and symbols, including at least one letter or digit.',
  internationalPhone:
    'Enter the number with its country code, such as +9639XXXXXXXX.',
  httpUrl: 'Enter a valid URL beginning with http:// or https://.',
  emailFormat: 'Enter a valid email address, such as name@example.com.',
  emailInvalidCharacters: 'The email address contains invalid characters.',
  emailNoSpaces: 'The email address must not contain spaces.',
  emailLength: 'The email address must not exceed 254 characters.',
  yearFormat: 'Enter a year using four English digits.',
  yearInFuture: (error) =>
    `The founding year cannot be later than ${(error as { maxYear: number }).maxYear}.`,
  nonWesternDigits: 'Use English digits here.',
  digitsOnly: 'Only digits are allowed, without spaces or symbols.',
  arabicFullName: 'Enter the full three-part name in Arabic only.',
  letterDigitsOnly:
    'Only letters and digits are allowed, without spaces or symbols.',
  maxlength: (error) =>
    `The value must not exceed ${(error as { requiredLength: number }).requiredLength} characters.`,
  minlength: (error) =>
    `The value must contain at least ${(error as { requiredLength: number }).requiredLength} characters.`,
  min: (error) =>
    `The value must be at least ${(error as { min: number }).min}.`,
  max: (error) =>
    `The value must not exceed ${(error as { max: number }).max}.`,
  backend: (error) =>
    typeof error === 'string' && error.trim()
      ? error
      : 'The server rejected the entered value.',
};
