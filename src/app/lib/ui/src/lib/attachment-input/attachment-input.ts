import {
  booleanAttribute,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  forwardRef,
  inject,
  Input,
  OnDestroy,
  Output,
  ViewChild,
} from '@angular/core';

import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

import { NgIcon, provideIcons } from '@ng-icons/core';

import {
  tablerAlertCircle,
  tablerCloudUpload,
  tablerExternalLink,
  tablerFile,
  tablerFileCheck,
  tablerLoader2,
  tablerRefresh,
  tablerTrash,
} from '@ng-icons/tabler-icons';
import {
  MoeFileValidationCode,
  MoeFileValidator,
} from '../file-validator.service';

/* =========================================================
   Types
   ========================================================= */

export type MoeAttachmentInputVariant = 'compact' | 'dropzone';

export type MoeAttachmentInputSize = 'sm' | 'md' | 'lg';

export type MoeAttachmentInputDirection = 'ltr' | 'rtl' | 'auto';

export interface MoeAttachmentInputExistingFile {
  readonly name: string;

  /** Omit when the API supplies file metadata without a download URL. */
  readonly url?: string;

  readonly size?: number;
}

export interface MoeAttachmentRejectedFile {
  readonly file: File;

  readonly reason: MoeFileValidationCode;
}

/* =========================================================
   Helpers
   ========================================================= */

let nextAttachmentInputId = 0;

function nullablePositiveNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

/* =========================================================
   Component
   ========================================================= */

@Component({
  selector: 'moe-attachment-input',

  standalone: true,

  imports: [NgIcon],

  providers: [
    provideIcons({
      tablerAlertCircle,
      tablerCloudUpload,
      tablerExternalLink,
      tablerFile,
      tablerFileCheck,
      tablerLoader2,
      tablerRefresh,
      tablerTrash,
    }),

    {
      provide: NG_VALUE_ACCESSOR,

      useExisting: forwardRef(() => MoeAttachmentInput),

      multi: true,
    },
  ],

  host: {
    'data-moe-component': 'attachment-input',

    '[attr.dir]': 'direction',

    '[class.moe-attachment-input-host--disabled]': 'isDisabled',

    '[class.moe-attachment-input-host--invalid]': 'isInvalid',
  },

  templateUrl: './attachment-input.html',

  styleUrl: './attachment-input.css',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MoeAttachmentInput implements ControlValueAccessor, OnDestroy {
  /* =======================================================
     Dependencies
     ======================================================= */

  private readonly cdr = inject(ChangeDetectorRef);

  private readonly validator = inject(MoeFileValidator);

  /* =======================================================
     Native input
     ======================================================= */

  @ViewChild('fileInput')
  private fileInput?: ElementRef<HTMLInputElement>;

  /* =======================================================
     General
     ======================================================= */

  @Input()
  id: string | null = null;

  @Input()
  name: string | null = null;

  @Input()
  label: string | null = null;

  @Input()
  hint: string | null = null;

  @Input()
  errorMessage: string | null = null;

  @Input()
  ariaLabel: string | null = null;

  @Input()
  describedBy: string | null = null;

  @Input()
  variant: MoeAttachmentInputVariant = 'compact';

  @Input()
  size: MoeAttachmentInputSize = 'md';

  @Input()
  direction: MoeAttachmentInputDirection = 'auto';

  /* =======================================================
     Validation
     ======================================================= */

  /**
   * Single source of truth.
   *
   * Don't maintain both `accept` and
   * allowedExtensions independently.
   */
  @Input()
  allowedExtensions: readonly string[] = ['pdf', 'png', 'jpg', 'jpeg'];

  @Input({
    transform: nullablePositiveNumber,
  })
  maxFileSize: number | null = null;

  @Input({
    transform: booleanAttribute,
  })
  verifyContent = true;

  /* =======================================================
     Existing file
     ======================================================= */

  @Input()
  existingFile: MoeAttachmentInputExistingFile | null = null;

  /* =======================================================
     State
     ======================================================= */

  @Input({
    transform: booleanAttribute,
  })
  required = false;

  @Input({
    transform: booleanAttribute,
  })
  invalid = false;

  @Input({
    transform: booleanAttribute,
  })
  disabled = false;

  /** Shows pending server work and prevents selecting or removing a file. */
  @Input({ transform: booleanAttribute })
  loading = false;

  @Input({
    transform: booleanAttribute,
  })
  readonly = false;

  @Input({
    transform: booleanAttribute,
  })
  removable = true;

  @Input({
    transform: booleanAttribute,
  })
  preview = true;

  /* =======================================================
     Labels
     ======================================================= */

  @Input()
  browseLabel = 'استعراض';

  @Input()
  replaceLabel = 'استبدال';

  @Input()
  removeLabel = 'إزالة';

  @Input()
  viewLabel = 'عرض';

  @Input()
  chooseLabel = 'اختر ملفاً';

  @Input()
  dropLabel = 'اسحب الملف إلى هنا';

  @Input()
  existingFileLabel = 'المرفق الحالي';

  @Input()
  emptyFileMessage = 'الملف المحدد فارغ.';

  @Input()
  invalidExtensionMessage = 'نوع الملف غير مسموح.';

  @Input()
  invalidContentMessage = 'محتوى الملف لا يطابق امتداده.';

  @Input()
  fileTooLargeMessage = 'حجم الملف المحدد كبير جداً.';

  /* =======================================================
     Outputs
     ======================================================= */

  @Output()
  readonly valueChange = new EventEmitter<File | null>();

  @Output()
  readonly fileRejected = new EventEmitter<MoeAttachmentRejectedFile>();

  @Output()
  readonly existingFileRemove =
    new EventEmitter<MoeAttachmentInputExistingFile>();

  /* =======================================================
     State
     ======================================================= */

  protected readonly generatedId = `moe-attachment-input-${++nextAttachmentInputId}`;

  protected file: File | null = null;

  protected isDragging = false;

  protected isValidating = false;

  private dragDepth = 0;

  private controlDisabled = false;

  private localError: string | null = null;

  private filePreviewUrl: string | null = null;

  /*
   * Prevent an older async validation result
   * from replacing a newer selection.
   */
  private validationRun = 0;

  private onChange: (value: File | null) => void = () => undefined;

  private onTouched: () => void = () => undefined;

  /* =======================================================
     Standalone value
     ======================================================= */

  @Input()
  set value(value: File | null | undefined) {
    this.writeValue(value ?? null);
  }

  get value(): File | null {
    return this.file;
  }

  /* =======================================================
     IDs
     ======================================================= */

  protected get inputId(): string {
    return this.id ?? this.generatedId;
  }

  protected get labelId(): string {
    return `${this.inputId}-label`;
  }

  protected get hintId(): string {
    return `${this.inputId}-hint`;
  }

  protected get errorId(): string {
    return `${this.inputId}-error`;
  }

  /* =======================================================
     Derived state
     ======================================================= */

  protected get isDisabled(): boolean {
    return this.disabled || this.controlDisabled;
  }

  protected get canInteract(): boolean {
    return !this.isDisabled && !this.readonly && !this.isBusy;
  }

  protected get isBusy(): boolean {
    return this.loading || this.isValidating;
  }

  protected get isInvalid(): boolean {
    return this.invalid || this.localError !== null;
  }

  protected get effectiveError(): string | null {
    if (this.localError) {
      return this.localError;
    }

    if (this.invalid && this.errorMessage) {
      return this.errorMessage;
    }

    return null;
  }

  protected get nativeAccept(): string {
    return this.validator.toAccept(this.allowedExtensions);
  }

  /* =======================================================
     Attachment state
     ======================================================= */

  protected get hasAttachment(): boolean {
    return Boolean(this.file || this.existingFile);
  }

  protected get isExistingAttachment(): boolean {
    return Boolean(!this.file && this.existingFile);
  }

  protected get attachmentName(): string | null {
    return this.file?.name ?? this.existingFile?.name ?? null;
  }

  protected get imagePreviewUrl(): string | null {
    if (!this.preview) {
      return null;
    }

    if (this.file) {
      return this.filePreviewUrl;
    }

    if (
      this.existingFile?.url &&
      this.isPreviewableImage(this.existingFile.name)
    ) {
      return this.existingFile.url;
    }

    return null;
  }

  /* =======================================================
     Text
     ======================================================= */

  protected get primaryText(): string {
    if (this.attachmentName) {
      return this.attachmentName;
    }

    return this.variant === 'dropzone' ? this.dropLabel : this.chooseLabel;
  }

  protected get restrictionText(): string {
    const types = this.allowedExtensions
      .map((extension) => extension.replace(/^\./, '').toUpperCase())
      .join(', ');

    const size = this.maxFileSize
      ? `الحد الأقصى ${this.formatFileSize(this.maxFileSize)}`
      : '';

    return [types, size].filter(Boolean).join(' · ');
  }

  protected get metaText(): string {
    if (this.file) {
      return [this.formatFileSize(this.file.size), this.file.type || null]
        .filter(Boolean)
        .join(' · ');
    }

    if (this.existingFile) {
      return this.existingFile.size !== undefined
        ? this.formatFileSize(this.existingFile.size)
        : this.existingFileLabel;
    }

    return this.restrictionText;
  }

  protected get actionLabel(): string {
    return this.hasAttachment ? this.replaceLabel : this.browseLabel;
  }

  protected get pickerAriaLabel(): string {
    if (this.ariaLabel) {
      return this.ariaLabel;
    }

    const action = this.hasAttachment ? this.replaceLabel : this.chooseLabel;

    return this.label ? `${this.label}: ${action}` : action;
  }

  /* =======================================================
     ARIA
     ======================================================= */

  protected get ariaDescribedBy(): string | null {
    const messageId = this.effectiveError
      ? this.errorId
      : this.hint
        ? this.hintId
        : null;

    const ids = [this.describedBy, messageId].filter((id): id is string =>
      Boolean(id),
    );

    return ids.length ? ids.join(' ') : null;
  }

  /* =======================================================
     CVA
     ======================================================= */

  writeValue(value: File | null): void {
    this.validationRun++;

    this.updateFilePreview(value);

    this.file = value;

    this.localError = null;

    this.isValidating = false;

    this.cdr.markForCheck();
  }

  registerOnChange(fn: (value: File | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.controlDisabled = disabled;

    if (disabled) {
      this.resetDragState();
    }

    this.cdr.markForCheck();
  }

  /* =======================================================
     Picker
     ======================================================= */

  protected openFilePicker(): void {
    if (!this.canInteract) {
      return;
    }

    const input = this.fileInput?.nativeElement;

    if (!input) {
      return;
    }

    /*
     * Enables selecting the same file again.
     */
    input.value = '';

    input.click();
  }

  protected selectFile(event: Event): void {
    const input = event.target as HTMLInputElement | null;

    const file = input?.files?.item(0) ?? null;

    if (!file) {
      return;
    }

    void this.commitFile(file);
  }

  /* =======================================================
     Drag/drop
     ======================================================= */

  protected handleDragEnter(event: DragEvent): void {
    if (!this.canInteract) {
      return;
    }

    event.preventDefault();

    this.dragDepth++;

    this.isDragging = true;

    this.cdr.markForCheck();
  }

  protected handleDragOver(event: DragEvent): void {
    if (!this.canInteract) {
      return;
    }

    event.preventDefault();

    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
  }

  protected handleDragLeave(event: DragEvent): void {
    if (!this.canInteract) {
      return;
    }

    event.preventDefault();

    this.dragDepth = Math.max(0, this.dragDepth - 1);

    if (this.dragDepth === 0) {
      this.isDragging = false;

      this.cdr.markForCheck();
    }
  }

  protected handleDrop(event: DragEvent): void {
    if (!this.canInteract) {
      return;
    }

    event.preventDefault();

    this.resetDragState();

    const file = event.dataTransfer?.files?.item(0) ?? null;

    if (!file) {
      return;
    }

    void this.commitFile(file);
  }

  /* =======================================================
     Remove
     ======================================================= */

  protected removeAttachment(): void {
    if (!this.canInteract) {
      return;
    }

    if (this.file) {
      this.clearSelectedFile();

      return;
    }

    if (this.existingFile) {
      this.existingFileRemove.emit(this.existingFile);

      this.onTouched();
    }
  }

  private clearSelectedFile(): void {
    this.validationRun++;

    if (this.fileInput) {
      this.fileInput.nativeElement.value = '';
    }

    this.updateFilePreview(null);

    this.file = null;

    this.localError = null;

    this.isValidating = false;

    this.onChange(null);

    this.valueChange.emit(null);

    this.onTouched();

    this.cdr.markForCheck();
  }

  /* =======================================================
     Validation
     ======================================================= */

  private async commitFile(file: File): Promise<void> {
    const run = ++this.validationRun;

    this.isValidating = true;

    this.localError = null;

    this.cdr.markForCheck();

    const result = await this.validator.validate(file, {
      allowedExtensions: this.allowedExtensions,

      maxSizeBytes: this.maxFileSize,

      verifyContent: this.verifyContent,
    });

    /*
     * Another file was chosen while
     * validation was running.
     */
    if (run !== this.validationRun) {
      return;
    }

    this.isValidating = false;

    if (!result.valid) {
      this.localError = this.validationMessage(result.code);

      this.fileRejected.emit({
        file,

        reason: result.code,
      });

      this.onTouched();

      this.cdr.markForCheck();

      return;
    }

    this.updateFilePreview(file);

    this.file = file;

    this.localError = null;

    this.onChange(file);

    this.valueChange.emit(file);

    this.onTouched();

    this.cdr.markForCheck();
  }

  private validationMessage(code: MoeFileValidationCode): string {
    switch (code) {
      case 'empty':
        return this.emptyFileMessage;

      case 'size':
        return this.fileTooLargeMessage;

      case 'content':
        return this.invalidContentMessage;

      case 'extension':
      default:
        return this.invalidExtensionMessage;
    }
  }

  /* =======================================================
     Preview
     ======================================================= */

  private isPreviewableImage(fileName: string): boolean {
    /*
     * Intentionally omit SVG from local
     * preview treatment.
     */
    return /\.(avif|bmp|gif|jpe?g|png|webp)$/i.test(fileName);
  }

  private updateFilePreview(file: File | null): void {
    if (this.filePreviewUrl) {
      URL.revokeObjectURL(this.filePreviewUrl);

      this.filePreviewUrl = null;
    }

    if (!this.preview || !file) {
      return;
    }

    if (file.type.startsWith('image/') && this.isPreviewableImage(file.name)) {
      this.filePreviewUrl = URL.createObjectURL(file);
    }
  }

  /* =======================================================
     Drag cleanup
     ======================================================= */

  private resetDragState(): void {
    this.dragDepth = 0;

    this.isDragging = false;

    this.cdr.markForCheck();
  }

  /* =======================================================
     File size
     ======================================================= */

  protected formatFileSize(size: number): string {
    if (size < 1024) {
      return `${size} B`;
    }

    if (size < 1024 * 1024) {
      return `${(size / 1024).toFixed(1)} KB`;
    }

    if (size < 1024 * 1024 * 1024) {
      return `${(size / (1024 * 1024)).toFixed(1)} MB`;
    }

    return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  }

  /* =======================================================
     Destroy
     ======================================================= */

  ngOnDestroy(): void {
    this.validationRun++;

    this.updateFilePreview(null);
  }
}
