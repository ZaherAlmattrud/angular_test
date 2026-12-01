// attachment-input.spec.ts

import { Component } from '@angular/core';

import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  MoeAttachmentInput,
  type MoeAttachmentInputExistingFile,
} from './attachment-input';

// Binary detection is covered by the validator suite; these fixtures exercise the UI.
vi.mock('file-type', () => ({
  fileTypeFromBlob: vi.fn(async (file: File) =>
    file.type === 'image/png' ? { ext: 'png', mime: 'image/png' } :
      { ext: 'pdf', mime: 'application/pdf' }),
}));

/* =========================================================
   Reactive forms host
   ========================================================= */

@Component({
  selector: 'moe-attachment-input-test-host',

  standalone: true,

  imports: [ReactiveFormsModule, MoeAttachmentInput],

  template: `
    <moe-attachment-input
      label="Attachment"
      hint="Upload a document"
      [allowedExtensions]="['pdf', 'png', 'jpg', 'jpeg']"
      [maxFileSize]="maxFileSize"
      [formControl]="control"
    />
  `,
})
class AttachmentInputTestHost {
  readonly control = new FormControl<File | null>(null);

  maxFileSize = 10 * 1024 * 1024;
}

/* =========================================================
   Helpers
   ========================================================= */

function createFile(
  name: string,
  type: string,
  content = 'file-content',
): File {
  return new File([content], name, {
    type,
  });
}

function createFileList(files: readonly File[]): FileList {
  return {
    length: files.length,

    item(index: number): File | null {
      return files[index] ?? null;
    },

    ...Object.fromEntries(files.map((file, index) => [index, file])),
  } as unknown as FileList;
}

function setFiles(
  input: HTMLInputElement,

  files: readonly File[],
): void {
  Object.defineProperty(input, 'files', {
    configurable: true,

    value: createFileList(files),
  });
}

function createDragEvent(
  type: 'dragenter' | 'dragover' | 'dragleave' | 'drop',

  files: readonly File[] = [],
): DragEvent {
  const event = new Event(type, {
    bubbles: true,

    cancelable: true,
  }) as DragEvent;

  const dataTransfer = {
    files: createFileList(files),

    dropEffect: 'none',
  };

  Object.defineProperty(event, 'dataTransfer', {
    configurable: true,

    value: dataTransfer,
  });

  return event;
}

/* =========================================================
   Component tests
   ========================================================= */

describe('MoeAttachmentInput', () => {
  let fixture: ComponentFixture<MoeAttachmentInput>;

  let component: MoeAttachmentInput;

  let createObjectURL: ReturnType<typeof vi.fn>;

  let revokeObjectURL: ReturnType<typeof vi.fn>;

  /* =====================================================
       DOM helpers
       ===================================================== */

  const root = (): HTMLElement => fixture.nativeElement;

  const control = (): HTMLElement =>
    root().querySelector('.moe-attachment-input__control') as HTMLElement;

  const picker = (): HTMLButtonElement =>
    root().querySelector('.moe-attachment-input__picker') as HTMLButtonElement;

  const nativeInput = (): HTMLInputElement =>
    root().querySelector('.moe-attachment-input__native') as HTMLInputElement;

  const message = (): HTMLElement | null =>
    root().querySelector('.moe-attachment-input__message');

  const removeButton = (): HTMLButtonElement | null =>
    root().querySelector('.moe-attachment-input__action--remove');

  const viewLink = (): HTMLAnchorElement | null =>
    root().querySelector('.moe-attachment-input__action--view');

  /* =====================================================
       Setup
       ===================================================== */

  beforeEach(async () => {
    createObjectURL = vi.fn(() => 'blob:moe-preview');

    revokeObjectURL = vi.fn();

    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,

      value: createObjectURL,
    });

    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,

      value: revokeObjectURL,
    });

    await TestBed.configureTestingModule({
      imports: [MoeAttachmentInput],
    }).compileComponents();

    fixture = TestBed.createComponent(MoeAttachmentInput);

    component = fixture.componentInstance;

    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
  });

  /* =====================================================
       Defaults
       ===================================================== */

  it('creates with safe defaults', () => {
    expect(component).toBeTruthy();

    expect(root().getAttribute('data-moe-component')).toBe('attachment-input');

    expect(
      control().classList.contains('moe-attachment-input__control--compact'),
    ).toBe(true);

    expect(
      control().classList.contains('moe-attachment-input__control--md'),
    ).toBe(true);

    expect(picker().disabled).toBe(false);

    expect(nativeInput().disabled).toBe(false);
  });

  it('generates a unique input id', () => {
    expect(nativeInput().id).toMatch(/^moe-attachment-input-\d+$/);
  });

  /* =====================================================
       Basic inputs
       ===================================================== */

  it('supports custom id, name, accept and required state', () => {
    fixture.componentRef.setInput('label', 'Invoice');
    fixture.componentRef.setInput('id', 'invoice-attachment');

    fixture.componentRef.setInput('name', 'invoice');

    fixture.componentRef.setInput('allowedExtensions', ['pdf', 'png']);

    fixture.componentRef.setInput('required', true);

    fixture.detectChanges();

    expect(nativeInput().id).toBe('invoice-attachment');

    expect(nativeInput().name).toBe('invoice');

    expect(nativeInput().getAttribute('accept')).toBe('.pdf,.png');

    expect(picker().getAttribute('aria-required')).toBe('true');

    expect(
      root().querySelector('.moe-attachment-input__required'),
    ).not.toBeNull();
  });

  /* =====================================================
       Variants
       ===================================================== */

  it('renders the compact variant', () => {
    fixture.componentRef.setInput('variant', 'compact');

    fixture.detectChanges();

    expect(
      control().classList.contains('moe-attachment-input__control--compact'),
    ).toBe(true);

    expect(
      control().classList.contains('moe-attachment-input__control--dropzone'),
    ).toBe(false);
  });

  it('renders the dropzone variant', () => {
    fixture.componentRef.setInput('variant', 'dropzone');

    fixture.detectChanges();

    expect(
      control().classList.contains('moe-attachment-input__control--dropzone'),
    ).toBe(true);

    expect(
      root().querySelector('.moe-attachment-input__name')?.textContent,
    ).toContain('اسحب الملف إلى هنا');
  });

  /* =====================================================
       Sizes
       ===================================================== */

  it.each(['sm', 'md', 'lg'] as const)('supports %s size', (size) => {
    fixture.componentRef.setInput('size', size);

    fixture.detectChanges();

    expect(
      control().classList.contains(`moe-attachment-input__control--${size}`),
    ).toBe(true);
  });

  /* =====================================================
       Direction
       ===================================================== */

  it.each(['ltr', 'rtl', 'auto'] as const)(
    'supports %s direction',
    (direction) => {
      fixture.componentRef.setInput('direction', direction);

      fixture.detectChanges();

      expect(root().getAttribute('dir')).toBe(direction);
    },
  );

  /* =====================================================
       Hint / error
       ===================================================== */

  it('shows the hint normally', () => {
    fixture.componentRef.setInput('hint', 'PDF or image only.');

    fixture.detectChanges();

    expect(message()?.textContent).toContain('PDF or image only.');

    expect(
      message()?.classList.contains('moe-attachment-input__message--error'),
    ).toBe(false);
  });

  it('replaces the hint with an external error', () => {
    fixture.componentRef.setInput('hint', 'PDF only.');

    fixture.componentRef.setInput('invalid', true);

    fixture.componentRef.setInput('errorMessage', 'Attachment is required.');

    fixture.detectChanges();

    const messages = root().querySelectorAll('.moe-attachment-input__message');

    expect(messages).toHaveLength(1);

    expect(messages[0].textContent).toContain('Attachment is required.');

    expect(
      messages[0].classList.contains('moe-attachment-input__message--error'),
    ).toBe(true);
  });

  it('connects hint through aria-describedby', () => {
    fixture.componentRef.setInput('id', 'document');

    fixture.componentRef.setInput('hint', 'Maximum 5 MB.');

    fixture.componentRef.setInput('describedBy', 'external-description');

    fixture.detectChanges();

    expect(picker().getAttribute('aria-describedby')).toBe(
      'external-description document-hint',
    );
  });

  it('switches aria-describedby from hint to error', () => {
    fixture.componentRef.setInput('id', 'document');

    fixture.componentRef.setInput('hint', 'Maximum 5 MB.');

    fixture.componentRef.setInput('invalid', true);

    fixture.componentRef.setInput('errorMessage', 'Invalid attachment.');

    fixture.detectChanges();

    expect(picker().getAttribute('aria-describedby')).toBe('document-error');

    expect(picker().getAttribute('aria-invalid')).toBe('true');
  });

  /* =====================================================
       Native picker
       ===================================================== */

  it('opens the native file picker', () => {
    const click = vi.spyOn(nativeInput(), 'click');

    picker().click();

    expect(click).toHaveBeenCalledOnce();
  });

  it('opens replacement from a separate toolbar beside View and Remove', () => {
    fixture.componentRef.setInput('existingFile', {
      name: 'contract.pdf',
      url: '/files/contract.pdf',
    });
    fixture.detectChanges();

    const toolbar = root().querySelector('.moe-attachment-input__actions');
    const replace = toolbar?.querySelector<HTMLButtonElement>(
      '.moe-attachment-input__browse',
    );
    const click = vi.spyOn(nativeInput(), 'click');

    expect(replace).not.toBeNull();
    expect(toolbar?.contains(viewLink())).toBe(true);
    expect(toolbar?.contains(removeButton())).toBe(true);
    expect(picker().contains(toolbar)).toBe(false);
    replace?.click();
    expect(click).toHaveBeenCalledOnce();
  });

  it('does not offer Remove before a file is selected', () => {
    expect(removeButton()).toBeNull();
  });

  it('shows server loading and blocks replacement, drops and removal until it finishes', async () => {
    fixture.componentRef.setInput('existingFile', {
      name: 'contract.pdf',
      url: '/files/contract.pdf',
    });
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();
    const click = vi.spyOn(nativeInput(), 'click');
    const removed = vi.fn();
    const selected = vi.fn();
    component.existingFileRemove.subscribe(removed);
    component.valueChange.subscribe(selected);
    const replace = root().querySelector<HTMLButtonElement>(
      '.moe-attachment-input__browse',
    );

    expect(control().getAttribute('aria-busy')).toBe('true');
    expect(
      root().querySelector(
        '.moe-attachment-input__actions .moe-attachment-input__spinner',
      ),
    ).not.toBeNull();
    expect(picker().disabled).toBe(true);
    expect(nativeInput().disabled).toBe(true);
    expect(replace?.disabled).toBe(true);
    expect(removeButton()?.disabled).toBe(true);
    picker().click();
    replace?.click();
    removeButton()?.click();
    control().dispatchEvent(
      createDragEvent('drop', [createFile('new.pdf', 'application/pdf')]),
    );
    await fixture.whenStable();
    expect(click).not.toHaveBeenCalled();
    expect(removed).not.toHaveBeenCalled();
    expect(selected).not.toHaveBeenCalled();

    fixture.componentRef.setInput('loading', false);
    fixture.detectChanges();
    expect(control().getAttribute('aria-busy')).toBeNull();
    expect(replace?.disabled).toBe(false);
    expect(removeButton()?.disabled).toBe(false);
    replace?.click();
    expect(click).toHaveBeenCalledOnce();
  });

  it('does not open the native picker while disabled', () => {
    fixture.componentRef.setInput('disabled', true);

    fixture.detectChanges();

    const click = vi.spyOn(nativeInput(), 'click');

    picker().click();

    expect(click).not.toHaveBeenCalled();

    expect(picker().disabled).toBe(true);
  });

  it('does not open the native picker while readonly', () => {
    fixture.componentRef.setInput('readonly', true);

    fixture.detectChanges();

    const click = vi.spyOn(nativeInput(), 'click');

    picker().click();

    expect(click).not.toHaveBeenCalled();

    expect(picker().disabled).toBe(true);
  });

  /* =====================================================
       Valid selection
       ===================================================== */

  it('accepts a file matching an allowed extension', async () => {
    fixture.componentRef.setInput('allowedExtensions', ['pdf']);

    fixture.detectChanges();

    const file = createFile('invoice.pdf', 'application/pdf');

    const emitted: Array<File | null> = [];

    component.valueChange.subscribe((value) => emitted.push(value));

    setFiles(nativeInput(), [file]);

    nativeInput().dispatchEvent(
      new Event('change', {
        bubbles: true,
      }),
    );

    await fixture.whenStable();

    fixture.detectChanges();

    expect(component.value).toBe(file);

    expect(emitted).toEqual([file]);

    expect(root().textContent).toContain('invoice.pdf');

    expect(control().classList.contains('has-file')).toBe(true);
  });

  it('accepts a file using the configured PDF extension', async () => {
    fixture.componentRef.setInput('allowedExtensions', ['pdf']);

    fixture.detectChanges();

    const file = createFile('invoice.pdf', 'application/pdf');

    setFiles(nativeInput(), [file]);

    nativeInput().dispatchEvent(
      new Event('change', {
        bubbles: true,
      }),
    );

    await fixture.whenStable();

    fixture.detectChanges();

    expect(component.value).toBe(file);
  });

  it('accepts a file using a configured image extension', async () => {
    fixture.componentRef.setInput('allowedExtensions', ['png']);

    fixture.detectChanges();

    const file = createFile('photo.png', 'image/png');

    setFiles(nativeInput(), [file]);

    nativeInput().dispatchEvent(
      new Event('change', {
        bubbles: true,
      }),
    );

    await fixture.whenStable();

    fixture.detectChanges();

    expect(component.value).toBe(file);
  });

  /* =====================================================
       Invalid type
       ===================================================== */

  it('rejects a file that does not match allowed extensions', async () => {
    fixture.componentRef.setInput('allowedExtensions', ['pdf']);

    fixture.detectChanges();

    const file = createFile('photo.png', 'image/png');

    const rejected = vi.fn();

    component.fileRejected.subscribe(rejected);

    setFiles(nativeInput(), [file]);

    nativeInput().dispatchEvent(
      new Event('change', {
        bubbles: true,
      }),
    );

    await fixture.whenStable();

    fixture.detectChanges();

    expect(component.value).toBeNull();

    expect(rejected).toHaveBeenCalledWith({
      file,
      reason: 'extension',
    });

    expect(message()?.textContent).toContain('نوع الملف غير مسموح.');

    expect(picker().getAttribute('aria-invalid')).toBe('true');
  });

  /* =====================================================
       Size
       ===================================================== */

  it('rejects a file larger than maxFileSize', async () => {
    fixture.componentRef.setInput('allowedExtensions', ['txt']);

    fixture.componentRef.setInput('maxFileSize', 3);

    fixture.detectChanges();

    const file = createFile('large.txt', 'text/plain', '1234');

    const rejected = vi.fn();

    component.fileRejected.subscribe(rejected);

    setFiles(nativeInput(), [file]);

    nativeInput().dispatchEvent(
      new Event('change', {
        bubbles: true,
      }),
    );

    await fixture.whenStable();

    fixture.detectChanges();

    expect(component.value).toBeNull();

    expect(rejected).toHaveBeenCalledWith({
      file,
      reason: 'size',
    });

    expect(message()?.textContent).toContain('حجم الملف المحدد كبير جداً.');
  });

  /* =====================================================
       Local error priority
       ===================================================== */

  it('shows local file validation error before external error', async () => {
    fixture.componentRef.setInput('allowedExtensions', ['pdf']);

    fixture.componentRef.setInput('invalid', true);

    fixture.componentRef.setInput('errorMessage', 'Attachment is required.');

    fixture.detectChanges();

    const file = createFile('image.png', 'image/png');

    setFiles(nativeInput(), [file]);

    nativeInput().dispatchEvent(
      new Event('change', {
        bubbles: true,
      }),
    );

    await fixture.whenStable();

    fixture.detectChanges();

    expect(message()?.textContent).toContain('نوع الملف غير مسموح.');

    expect(message()?.textContent).not.toContain('Attachment is required.');
  });

  /* =====================================================
       Image preview
       ===================================================== */

  it('creates a preview for selected images', async () => {
    fixture.componentRef.setInput('allowedExtensions', ['png']);

    fixture.detectChanges();

    const image = createFile('photo.png', 'image/png');

    setFiles(nativeInput(), [image]);

    nativeInput().dispatchEvent(
      new Event('change', {
        bubbles: true,
      }),
    );

    await fixture.whenStable();

    fixture.detectChanges();

    expect(createObjectURL).toHaveBeenCalledWith(image);

    const preview = root().querySelector<HTMLImageElement>(
      '.moe-attachment-input__preview img',
    );

    expect(preview).not.toBeNull();

    expect(preview?.src).toContain('blob:moe-preview');
  });

  it('revokes the previous image preview when the value changes', () => {
    const first = createFile('first.png', 'image/png');

    const second = createFile('second.png', 'image/png');

    component.writeValue(first);

    fixture.detectChanges();

    component.writeValue(second);

    fixture.detectChanges();

    expect(revokeObjectURL).toHaveBeenCalledWith('blob:moe-preview');
  });

  /* =====================================================
       Existing attachment
       ===================================================== */

  it('renders an existing attachment', () => {
    const existing: MoeAttachmentInputExistingFile = {
      name: 'contract.pdf',

      url: '/files/contract.pdf',

      size: 2048,
    };

    fixture.componentRef.setInput('existingFile', existing);

    fixture.detectChanges();

    expect(root().textContent).toContain('contract.pdf');

    expect(root().textContent).toContain('2.0 KB');

    expect(viewLink()).not.toBeNull();

    expect(viewLink()?.getAttribute('href')).toBe('/files/contract.pdf');

    expect(removeButton()).not.toBeNull();
  });

  it('shows saved file metadata and Replace without a view link when no URL is supplied', () => {
    fixture.componentRef.setInput('existingFile', { name: 'saved.pdf' });
    fixture.componentRef.setInput('removable', false);
    fixture.detectChanges();

    expect(root().textContent).toContain('saved.pdf');
    expect(root().textContent).toContain('استبدال');
    expect(viewLink()).toBeNull();
    expect(removeButton()).toBeNull();
    expect(
      root().querySelector('.moe-attachment-input__actions button')
        ?.textContent,
    ).toContain('استبدال');

    const click = vi.spyOn(nativeInput(), 'click');
    picker().click();
    expect(click).toHaveBeenCalledOnce();
  });

  it('does not create an image preview without a real URL', () => {
    fixture.componentRef.setInput('existingFile', { name: 'saved.png' });
    fixture.detectChanges();
    expect(
      root().querySelector('.moe-attachment-input__preview img'),
    ).toBeNull();
    expect(viewLink()).toBeNull();
  });

  it('renders an image preview for an existing image', () => {
    fixture.componentRef.setInput('existingFile', {
      name: 'avatar.jpg',

      url: '/files/avatar.jpg',
    });

    fixture.detectChanges();

    const preview = root().querySelector<HTMLImageElement>(
      '.moe-attachment-input__preview img',
    );

    expect(preview).not.toBeNull();

    expect(preview?.getAttribute('src')).toBe('/files/avatar.jpg');
  });

  it('emits existingFileRemove when an existing attachment is removed', () => {
    const existing: MoeAttachmentInputExistingFile = {
      name: 'contract.pdf',

      url: '/files/contract.pdf',
    };

    fixture.componentRef.setInput('existingFile', existing);

    fixture.detectChanges();

    const emitted = vi.fn();

    component.existingFileRemove.subscribe(emitted);

    removeButton()?.click();

    fixture.detectChanges();

    expect(emitted).toHaveBeenCalledOnce();

    expect(emitted).toHaveBeenCalledWith(existing);
  });

  it('keeps the existing attachment visible after emitting removal', () => {
    /*
     * existingFile is parent-controlled.
     *
     * The component emits intent;
     * the parent decides when to remove it.
     */
    const existing: MoeAttachmentInputExistingFile = {
      name: 'contract.pdf',

      url: '/files/contract.pdf',
    };

    fixture.componentRef.setInput('existingFile', existing);

    fixture.detectChanges();

    removeButton()?.click();

    fixture.detectChanges();

    expect(root().textContent).toContain('contract.pdf');
  });

  /* =====================================================
       Remove selected file
       ===================================================== */

  it('removes a locally selected file', () => {
    const file = createFile('invoice.pdf', 'application/pdf');

    component.writeValue(file);

    fixture.detectChanges();

    const emitted: Array<File | null> = [];

    component.valueChange.subscribe((value) => emitted.push(value));

    removeButton()?.click();

    fixture.detectChanges();

    expect(component.value).toBeNull();

    expect(emitted).toEqual([null]);

    expect(control().classList.contains('has-file')).toBe(false);
  });

  /* =====================================================
       Drag state
       ===================================================== */

  it('enters and leaves drag state without flickering on nested drag events', async () => {
    const target = control();

    target.dispatchEvent(createDragEvent('dragenter'));

    target.dispatchEvent(createDragEvent('dragenter'));

    fixture.detectChanges();

    expect(target.classList.contains('is-dragging')).toBe(true);

    target.dispatchEvent(createDragEvent('dragleave'));

    fixture.detectChanges();

    /*
     * One nested drag is still active.
     */
    expect(target.classList.contains('is-dragging')).toBe(true);

    target.dispatchEvent(createDragEvent('dragleave'));

    fixture.detectChanges();

    expect(target.classList.contains('is-dragging')).toBe(false);
  });

  it('accepts a valid dropped file', async () => {
    fixture.componentRef.setInput('allowedExtensions', ['pdf']);

    fixture.detectChanges();

    const file = createFile('drop.pdf', 'application/pdf');

    control().dispatchEvent(createDragEvent('drop', [file]));

    await fixture.whenStable();

    fixture.detectChanges();

    expect(component.value).toBe(file);

    expect(control().classList.contains('is-dragging')).toBe(false);
  });

  it('rejects an invalid dropped file', async () => {
    fixture.componentRef.setInput('allowedExtensions', ['pdf']);

    fixture.detectChanges();

    const file = createFile('image.png', 'image/png');

    const rejected = vi.fn();

    component.fileRejected.subscribe(rejected);

    control().dispatchEvent(createDragEvent('drop', [file]));

    await fixture.whenStable();

    fixture.detectChanges();

    expect(component.value).toBeNull();

    expect(rejected).toHaveBeenCalledWith({
      file,
      reason: 'extension',
    });
  });

  /* =====================================================
       Disabled
       ===================================================== */

  it('disables all file selection while disabled', () => {
    fixture.componentRef.setInput('existingFile', {
      name: 'existing.pdf',

      url: '/existing.pdf',
    });

    fixture.componentRef.setInput('disabled', true);

    fixture.detectChanges();

    expect(picker().disabled).toBe(true);

    expect(nativeInput().disabled).toBe(true);

    expect(removeButton()?.disabled).toBe(true);

    expect(
      root().querySelector<HTMLButtonElement>('.moe-attachment-input__browse')
        ?.disabled,
    ).toBe(true);

    expect(control().classList.contains('is-disabled')).toBe(true);
  });

  /* =====================================================
       Readonly
       ===================================================== */

  it('keeps existing attachments viewable but not removable while readonly', () => {
    fixture.componentRef.setInput('existingFile', {
      name: 'existing.pdf',

      url: '/existing.pdf',
    });

    fixture.componentRef.setInput('readonly', true);

    fixture.detectChanges();

    expect(picker().disabled).toBe(true);

    expect(nativeInput().disabled).toBe(true);

    expect(viewLink()).not.toBeNull();

    expect(removeButton()).toBeNull();

    expect(root().querySelector('.moe-attachment-input__browse')).toBeNull();

    expect(control().classList.contains('is-readonly')).toBe(true);
  });

  /* =====================================================
       Long filename
       ===================================================== */

  it('renders long filenames without changing the stored value', () => {
    const file = createFile(
      'final-approved-contract-for-project-department-version-2026-09-22.pdf',
      'application/pdf',
    );

    component.writeValue(file);

    fixture.detectChanges();

    expect(
      root().querySelector('.moe-attachment-input__name')?.textContent,
    ).toContain(file.name);

    expect(component.value).toBe(file);
  });

  /* =====================================================
       Custom aria label
       ===================================================== */

  it('uses a custom aria label when provided', () => {
    fixture.componentRef.setInput('ariaLabel', 'Upload invoice document');

    fixture.detectChanges();

    expect(picker().getAttribute('aria-label')).toBe('Upload invoice document');
  });

  it('builds an aria label from label and action when no custom aria label exists', () => {
    fixture.componentRef.setInput('label', 'Invoice');

    fixture.detectChanges();

    expect(picker().getAttribute('aria-label')).toBe('Invoice: اختر ملفاً');
  });
});

/* =========================================================
   ControlValueAccessor
   ========================================================= */

describe('MoeAttachmentInput ControlValueAccessor', () => {
  let fixture: ComponentFixture<AttachmentInputTestHost>;

  let host: AttachmentInputTestHost;

  const root = (): HTMLElement => fixture.nativeElement;

  const attachment = (): HTMLElement =>
    root().querySelector('moe-attachment-input') as HTMLElement;

  const nativeInput = (): HTMLInputElement =>
    root().querySelector('.moe-attachment-input__native') as HTMLInputElement;

  const picker = (): HTMLButtonElement =>
    root().querySelector('.moe-attachment-input__picker') as HTMLButtonElement;

  beforeEach(async () => {
    if (!('createObjectURL' in URL)) {
      Object.defineProperty(URL, 'createObjectURL', {
        configurable: true,

        value: vi.fn(() => 'blob:test'),
      });
    }

    if (!('revokeObjectURL' in URL)) {
      Object.defineProperty(URL, 'revokeObjectURL', {
        configurable: true,

        value: vi.fn(),
      });
    }

    await TestBed.configureTestingModule({
      imports: [AttachmentInputTestHost],
    }).compileComponents();

    fixture = TestBed.createComponent(AttachmentInputTestHost);

    host = fixture.componentInstance;

    fixture.detectChanges();
  });

  /* =====================================================
       Model -> view
       ===================================================== */

  it('renders FormControl values', () => {
    const file = createFile('existing-form-value.pdf', 'application/pdf');

    host.control.setValue(file);

    fixture.detectChanges();

    expect(attachment().textContent).toContain('existing-form-value.pdf');
  });

  /* =====================================================
       View -> model
       ===================================================== */

  it('updates the FormControl when a valid file is selected', async () => {
    const file = createFile('invoice.pdf', 'application/pdf');

    setFiles(nativeInput(), [file]);

    nativeInput().dispatchEvent(
      new Event('change', {
        bubbles: true,
      }),
    );

    await fixture.whenStable();

    fixture.detectChanges();

    expect(host.control.value).toBe(file);
  });

  /* =====================================================
       Touched
       ===================================================== */

  it('marks the FormControl touched after selecting a file', async () => {
    expect(host.control.touched).toBe(false);

    const file = createFile('invoice.pdf', 'application/pdf');

    setFiles(nativeInput(), [file]);

    nativeInput().dispatchEvent(
      new Event('change', {
        bubbles: true,
      }),
    );

    await fixture.whenStable();

    fixture.detectChanges();

    expect(host.control.touched).toBe(true);
  });

  /* =====================================================
       Disabled
       ===================================================== */

  it('follows FormControl disabled state', () => {
    host.control.disable();

    fixture.detectChanges();

    expect(picker().disabled).toBe(true);

    expect(nativeInput().disabled).toBe(true);

    host.control.enable();

    fixture.detectChanges();

    expect(picker().disabled).toBe(false);

    expect(nativeInput().disabled).toBe(false);
  });

  /* =====================================================
       Removal
       ===================================================== */

  it('updates the FormControl to null when the selected file is removed', () => {
    const file = createFile('invoice.pdf', 'application/pdf');

    host.control.setValue(file);

    fixture.detectChanges();

    const remove = root().querySelector<HTMLButtonElement>(
      '.moe-attachment-input__action--remove',
    );

    expect(remove).not.toBeNull();

    remove?.click();

    fixture.detectChanges();

    expect(host.control.value).toBeNull();
  });
});
