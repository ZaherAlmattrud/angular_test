import { Injectable } from '@angular/core';

import type { fileTypeFromBlob } from 'file-type';

/* =========================================================
   Types
   ========================================================= */

export type MoeFileValidationCode = 'empty' | 'extension' | 'size' | 'content';

export interface MoeFileValidationPolicy {
  readonly allowedExtensions: readonly string[];

  readonly maxSizeBytes?: number | null;

  /**
   * Compare the real detected binary type
   * against the extension.
   *
   * Keep true for PDF/images/documents.
   *
   * Disable for text-based formats that
   * file-type cannot reliably identify.
   */
  readonly verifyContent?: boolean;
}

export interface MoeDetectedFile {
  readonly extension: string | null;

  readonly mime: string | null;
}

export type MoeFileValidationResult =
  | {
      readonly valid: true;

      readonly declaredExtension: string;

      readonly detected: MoeDetectedFile;
    }
  | {
      readonly valid: false;

      readonly code: MoeFileValidationCode;

      readonly declaredExtension: string | null;

      readonly detected: MoeDetectedFile;
    };

/* =========================================================
   Aliases
   ========================================================= */

/*
 * file-type reports JPEG as `jpg`.
 *
 * We still want a file called .jpeg to be valid.
 */
const EXTENSION_ALIASES: Readonly<Record<string, string>> = {
  jpeg: 'jpg',
  jpe: 'jpg',

  tif: 'tiff',
};

/* =========================================================
   Service
   ========================================================= */

@Injectable({
  providedIn: 'root',
})
export class MoeFileValidator {
  /* =======================================================
     Validate
     ======================================================= */

  async validate(
    file: File,
    policy: MoeFileValidationPolicy,
  ): Promise<MoeFileValidationResult> {
    const declaredExtension = this.getExtension(file.name);

    const allowed = this.normalizeExtensions(policy.allowedExtensions);

    /* -------------------------------------------------------
       Empty file
       ------------------------------------------------------- */

    if (file.size === 0) {
      return {
        valid: false,

        code: 'empty',

        declaredExtension,

        detected: this.emptyDetection(),
      };
    }

    /* -------------------------------------------------------
       Extension
       ------------------------------------------------------- */

    if (
      !declaredExtension ||
      !allowed.has(this.canonicalExtension(declaredExtension))
    ) {
      return {
        valid: false,

        code: 'extension',

        declaredExtension,

        detected: this.emptyDetection(),
      };
    }

    /* -------------------------------------------------------
       Size
       ------------------------------------------------------- */

    if (policy.maxSizeBytes != null && file.size > policy.maxSizeBytes) {
      return {
        valid: false,

        code: 'size',

        declaredExtension,

        detected: this.emptyDetection(),
      };
    }

    /* -------------------------------------------------------
       Content validation disabled
       ------------------------------------------------------- */

    if (policy.verifyContent === false) {
      return {
        valid: true,

        declaredExtension,

        detected: this.emptyDetection(),
      };
    }

    /* -------------------------------------------------------
       Actual content
       ------------------------------------------------------- */

    let detected: Awaited<ReturnType<typeof fileTypeFromBlob>>;
    try {
      const { fileTypeFromBlob } = await import('file-type');
      detected = await fileTypeFromBlob(file);
    } catch {
      return {
        valid: false,
        code: 'content',
        declaredExtension,
        detected: this.emptyDetection(),
      };
    }

    if (!detected) {
      return {
        valid: false,

        code: 'content',

        declaredExtension,

        detected: this.emptyDetection(),
      };
    }

    const detectedExtension = this.canonicalExtension(detected.ext);

    const expectedExtension = this.canonicalExtension(declaredExtension);

    /*
     * This is the important spoofing check.
     *
     * example:
     *
     * malware.exe
     * renamed to:
     * malware.pdf
     *
     * declared = pdf
     * detected = exe
     *
     * => rejected
     */
    if (detectedExtension !== expectedExtension) {
      return {
        valid: false,

        code: 'content',

        declaredExtension,

        detected: {
          extension: detected.ext,

          mime: detected.mime,
        },
      };
    }

    /*
     * Also make sure the detected type
     * belongs to the configured allow-list.
     */
    if (!allowed.has(detectedExtension)) {
      return {
        valid: false,

        code: 'content',

        declaredExtension,

        detected: {
          extension: detected.ext,

          mime: detected.mime,
        },
      };
    }

    return {
      valid: true,

      declaredExtension,

      detected: {
        extension: detected.ext,

        mime: detected.mime,
      },
    };
  }

  /* =======================================================
     Native accept
     ======================================================= */

  toAccept(extensions: readonly string[]): string {
    return [
      ...new Set(
        extensions
          .map((extension) => this.normalizeExtension(extension))
          .filter(Boolean)
          .map((extension) => `.${extension}`),
      ),
    ].join(',');
  }

  /* =======================================================
     Extension
     ======================================================= */

  private getExtension(fileName: string): string | null {
    const cleanName = fileName.trim();

    const index = cleanName.lastIndexOf('.');

    if (index <= 0 || index === cleanName.length - 1) {
      return null;
    }

    return this.normalizeExtension(cleanName.slice(index + 1));
  }

  private normalizeExtensions(
    extensions: readonly string[],
  ): ReadonlySet<string> {
    return new Set(
      extensions
        .map((extension) => this.normalizeExtension(extension))
        .filter(Boolean)
        .map((extension) => this.canonicalExtension(extension)),
    );
  }

  private normalizeExtension(extension: string): string {
    return extension.trim().toLowerCase().replace(/^\./, '');
  }

  private canonicalExtension(extension: string): string {
    const normalized = this.normalizeExtension(extension);

    return EXTENSION_ALIASES[normalized] ?? normalized;
  }

  private emptyDetection(): MoeDetectedFile {
    return {
      extension: null,
      mime: null,
    };
  }
}
