import { TestBed } from '@angular/core/testing';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fileTypeFromBlob } from 'file-type';

import {
  MoeFileValidator,
  type MoeFileValidationPolicy,
} from './file-validator.service';

/* =========================================================
   Mock file-type
   ========================================================= */

vi.mock('file-type', () => ({
  fileTypeFromBlob: vi.fn(),
}));

const mockedFileTypeFromBlob = vi.mocked(fileTypeFromBlob);

/* =========================================================
   Test helpers
   ========================================================= */

/**
 * Creates a File safely with newer TypeScript versions.
 *
 * Uint8Array may be backed by ArrayBufferLike,
 * which can include SharedArrayBuffer.
 *
 * BlobPart requires ArrayBuffer-compatible data,
 * so binary data is copied into a fresh ArrayBuffer.
 */
function createFile(
  name: string,
  type = '',
  content: string | Uint8Array = 'file-content',
): File {
  const part: BlobPart =
    typeof content === 'string' ? content : copyToArrayBuffer(content);

  return new File([part], name, {
    type,
  });
}

/**
 * Creates a file of an exact byte size.
 */
function createFileOfSize(name: string, size: number, type = ''): File {
  return new File([new ArrayBuffer(size)], name, {
    type,
  });
}

/**
 * Converts any Uint8Array into a guaranteed
 * ArrayBuffer-backed copy.
 */
function copyToArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);

  copy.set(bytes);

  return copy.buffer;
}

/**
 * Default validation policy used by tests.
 */
function policy(
  overrides: Partial<MoeFileValidationPolicy> = {},
): MoeFileValidationPolicy {
  return {
    allowedExtensions: ['pdf', 'png', 'jpg', 'jpeg'],

    maxSizeBytes: 10 * 1024 * 1024,

    verifyContent: true,

    ...overrides,
  };
}

/* =========================================================
   Tests
   ========================================================= */

describe('MoeFileValidator', () => {
  let service: MoeFileValidator;

  it('returns a content error if the binary detector cannot read the file', async () => {
    mockedFileTypeFromBlob.mockRejectedValueOnce(new Error('Unreadable blob'));
    await expect(service.validate(createFile('broken.pdf'), policy())).resolves.toMatchObject({
      valid: false, code: 'content', declaredExtension: 'pdf',
    });
  });

  beforeEach(() => {
    TestBed.configureTestingModule({});

    service = TestBed.inject(MoeFileValidator);

    mockedFileTypeFromBlob.mockReset();
  });

  /* =====================================================
       Creation
       ===================================================== */

  it('creates', () => {
    expect(service).toBeTruthy();
  });

  /* =====================================================
       Valid files
       ===================================================== */

  it('accepts a valid PDF when extension and detected content match', async () => {
    mockedFileTypeFromBlob.mockResolvedValue({
      ext: 'pdf',
      mime: 'application/pdf',
    });

    const file = createFile('invoice.pdf', 'application/pdf');

    const result = await service.validate(file, policy());

    expect(result).toEqual({
      valid: true,

      declaredExtension: 'pdf',

      detected: {
        extension: 'pdf',

        mime: 'application/pdf',
      },
    });

    expect(mockedFileTypeFromBlob).toHaveBeenCalledOnce();

    expect(mockedFileTypeFromBlob).toHaveBeenCalledWith(file);
  });

  it('accepts a valid PNG', async () => {
    mockedFileTypeFromBlob.mockResolvedValue({
      ext: 'png',
      mime: 'image/png',
    });

    const file = createFile('image.png', 'image/png');

    const result = await service.validate(file, policy());

    expect(result.valid).toBe(true);

    if (!result.valid) {
      throw new Error('Expected valid result');
    }

    expect(result.declaredExtension).toBe('png');

    expect(result.detected.extension).toBe('png');

    expect(result.detected.mime).toBe('image/png');
  });

  /* =====================================================
       Extension normalization
       ===================================================== */

  it('accepts allowed extensions with a leading dot', async () => {
    mockedFileTypeFromBlob.mockResolvedValue({
      ext: 'pdf',
      mime: 'application/pdf',
    });

    const file = createFile('report.pdf');

    const result = await service.validate(
      file,
      policy({
        allowedExtensions: ['.pdf'],
      }),
    );

    expect(result.valid).toBe(true);
  });

  it('matches extensions case-insensitively', async () => {
    mockedFileTypeFromBlob.mockResolvedValue({
      ext: 'pdf',
      mime: 'application/pdf',
    });

    const file = createFile('REPORT.PDF');

    const result = await service.validate(
      file,
      policy({
        allowedExtensions: ['PDF'],
      }),
    );

    expect(result.valid).toBe(true);
  });

  /* =====================================================
       JPEG aliases
       ===================================================== */

  it('treats jpeg and jpg as equivalent', async () => {
    mockedFileTypeFromBlob.mockResolvedValue({
      ext: 'jpg',
      mime: 'image/jpeg',
    });

    const file = createFile('photo.jpeg', 'image/jpeg');

    const result = await service.validate(
      file,
      policy({
        allowedExtensions: ['jpeg'],
      }),
    );

    expect(result.valid).toBe(true);
  });

  it('accepts jpg when detected content reports jpg', async () => {
    mockedFileTypeFromBlob.mockResolvedValue({
      ext: 'jpg',
      mime: 'image/jpeg',
    });

    const file = createFile('photo.jpg', 'image/jpeg');

    const result = await service.validate(
      file,
      policy({
        allowedExtensions: ['jpg'],
      }),
    );

    expect(result.valid).toBe(true);
  });

  /* =====================================================
       Unsupported extension
       ===================================================== */

  it('rejects a file whose extension is not allowed', async () => {
    const file = createFile('script.exe', 'application/octet-stream');

    const result = await service.validate(
      file,
      policy({
        allowedExtensions: ['pdf'],
      }),
    );

    expect(result).toEqual({
      valid: false,

      code: 'extension',

      declaredExtension: 'exe',

      detected: {
        extension: null,

        mime: null,
      },
    });

    /*
     * Extension already fails,
     * so binary detection should not run.
     */
    expect(mockedFileTypeFromBlob).not.toHaveBeenCalled();
  });

  it('rejects a file without an extension', async () => {
    const file = createFile('document');

    const result = await service.validate(file, policy());

    expect(result.valid).toBe(false);

    if (result.valid) {
      throw new Error('Expected invalid result');
    }

    expect(result.code).toBe('extension');

    expect(result.declaredExtension).toBeNull();

    expect(mockedFileTypeFromBlob).not.toHaveBeenCalled();
  });

  /* =====================================================
       Empty file
       ===================================================== */

  it('rejects an empty file', async () => {
    const file = new File([], 'empty.pdf', {
      type: 'application/pdf',
    });

    const result = await service.validate(file, policy());

    expect(result.valid).toBe(false);

    if (result.valid) {
      throw new Error('Expected invalid result');
    }

    expect(result.code).toBe('empty');

    expect(result.declaredExtension).toBe('pdf');

    expect(mockedFileTypeFromBlob).not.toHaveBeenCalled();
  });

  /* =====================================================
       File size
       ===================================================== */

  it('rejects a file larger than maxSizeBytes', async () => {
    const file = createFileOfSize('large.pdf', 1025, 'application/pdf');

    const result = await service.validate(
      file,
      policy({
        allowedExtensions: ['pdf'],

        maxSizeBytes: 1024,
      }),
    );

    expect(result.valid).toBe(false);

    if (result.valid) {
      throw new Error('Expected invalid result');
    }

    expect(result.code).toBe('size');

    /*
     * We reject before doing more
     * expensive binary inspection.
     */
    expect(mockedFileTypeFromBlob).not.toHaveBeenCalled();
  });

  it('accepts a file exactly equal to maxSizeBytes', async () => {
    mockedFileTypeFromBlob.mockResolvedValue({
      ext: 'pdf',
      mime: 'application/pdf',
    });

    const file = createFileOfSize('exact.pdf', 1024, 'application/pdf');

    const result = await service.validate(
      file,
      policy({
        allowedExtensions: ['pdf'],

        maxSizeBytes: 1024,
      }),
    );

    expect(result.valid).toBe(true);
  });

  it('does not enforce size when maxSizeBytes is null', async () => {
    mockedFileTypeFromBlob.mockResolvedValue({
      ext: 'pdf',
      mime: 'application/pdf',
    });

    const file = createFileOfSize('large.pdf', 4096, 'application/pdf');

    const result = await service.validate(
      file,
      policy({
        allowedExtensions: ['pdf'],

        maxSizeBytes: null,
      }),
    );

    expect(result.valid).toBe(true);
  });

  /* =====================================================
       Spoofed / renamed files
       ===================================================== */

  it('rejects an executable renamed to pdf', async () => {
    mockedFileTypeFromBlob.mockResolvedValue({
      ext: 'exe',
      mime: 'application/x-msdownload',
    });

    /*
     * Browser/file name claims PDF.
     *
     * Actual detected content says EXE.
     */
    const file = createFile('malware.pdf', 'application/pdf');

    const result = await service.validate(
      file,
      policy({
        allowedExtensions: ['pdf'],
      }),
    );

    expect(result).toEqual({
      valid: false,

      code: 'content',

      declaredExtension: 'pdf',

      detected: {
        extension: 'exe',

        mime: 'application/x-msdownload',
      },
    });
  });

  it('rejects a JPEG renamed to PNG', async () => {
    mockedFileTypeFromBlob.mockResolvedValue({
      ext: 'jpg',
      mime: 'image/jpeg',
    });

    const file = createFile('photo.png', 'image/png');

    const result = await service.validate(
      file,
      policy({
        allowedExtensions: ['png', 'jpg'],
      }),
    );

    expect(result.valid).toBe(false);

    if (result.valid) {
      throw new Error('Expected invalid result');
    }

    expect(result.code).toBe('content');

    expect(result.declaredExtension).toBe('png');

    expect(result.detected.extension).toBe('jpg');

    expect(result.detected.mime).toBe('image/jpeg');
  });

  /* =====================================================
       Unknown content
       ===================================================== */

  it('rejects a file when binary type cannot be detected', async () => {
    mockedFileTypeFromBlob.mockResolvedValue(undefined);

    const file = createFile('unknown.pdf', 'application/pdf');

    const result = await service.validate(
      file,
      policy({
        allowedExtensions: ['pdf'],
      }),
    );

    expect(result.valid).toBe(false);

    if (result.valid) {
      throw new Error('Expected invalid result');
    }

    expect(result.code).toBe('content');

    expect(result.detected).toEqual({
      extension: null,

      mime: null,
    });
  });

  /* =====================================================
       Browser MIME must not be trusted
       ===================================================== */

  it('does not trust File.type when detected binary content disagrees', async () => {
    mockedFileTypeFromBlob.mockResolvedValue({
      ext: 'exe',
      mime: 'application/x-msdownload',
    });

    /*
     * File metadata claims application/pdf.
     *
     * Binary detection says executable.
     */
    const file = createFile('fake.pdf', 'application/pdf');

    const result = await service.validate(
      file,
      policy({
        allowedExtensions: ['pdf'],
      }),
    );

    expect(file.type).toBe('application/pdf');

    expect(result.valid).toBe(false);

    if (result.valid) {
      throw new Error('Expected invalid result');
    }

    expect(result.code).toBe('content');

    expect(result.detected.extension).toBe('exe');

    expect(result.detected.mime).toBe('application/x-msdownload');
  });

  /* =====================================================
       Content validation disabled
       ===================================================== */

  it('skips binary inspection when verifyContent is false', async () => {
    const file = createFile('document.pdf', 'application/pdf');

    const result = await service.validate(
      file,
      policy({
        allowedExtensions: ['pdf'],

        verifyContent: false,
      }),
    );

    expect(result).toEqual({
      valid: true,

      declaredExtension: 'pdf',

      detected: {
        extension: null,

        mime: null,
      },
    });

    expect(mockedFileTypeFromBlob).not.toHaveBeenCalled();
  });

  /* =====================================================
       Real binary fixture helper
       ===================================================== */

  it('supports binary File test data without BlobPart type errors', () => {
    const pdfHeader = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);

    const file = createFile('header.pdf', 'application/pdf', pdfHeader);

    expect(file.size).toBe(pdfHeader.byteLength);

    expect(file.name).toBe('header.pdf');

    expect(file.type).toBe('application/pdf');
  });

  /* =====================================================
       Native accept value
       ===================================================== */

  it('converts extensions to a native accept string', () => {
    expect(service.toAccept(['pdf', 'png', 'jpg'])).toBe('.pdf,.png,.jpg');
  });

  it('normalizes leading dots when generating accept', () => {
    expect(service.toAccept(['.pdf', '.png'])).toBe('.pdf,.png');
  });

  it('normalizes extension casing when generating accept', () => {
    expect(service.toAccept(['PDF', 'PnG'])).toBe('.pdf,.png');
  });

  it('removes duplicate extensions when generating accept', () => {
    expect(service.toAccept(['pdf', '.pdf', 'PDF', 'png'])).toBe('.pdf,.png');
  });

  it('ignores empty extension values when generating accept', () => {
    expect(service.toAccept(['', ' ', 'pdf'])).toBe('.pdf');
  });

  it('returns an empty accept string when no usable extensions exist', () => {
    expect(service.toAccept(['', ' ', '.'])).toBe('');
  });
});
