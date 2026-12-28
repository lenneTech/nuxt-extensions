/**
 * File Utilities Composable
 *
 * Provides helper functions for working with files:
 * - File info fetching from server
 * - URL generation for file access
 * - File size and duration formatting
 */

import type { LtFileInfo, UseLtFileReturn } from '../types';

import { useRuntimeConfig } from '#imports';
import { resolveLtApiBaseUrl, resolveLtPublicApiBaseUrl, warnMissingLtApiUrl } from '../lib/auth-state';

/** The widths nest-server offers unless its `file.imageVariants.widths` says otherwise. */
const LT_IMAGE_WIDTHS = [160, 320, 640, 960, 1280, 1920];

/** `https:` and friends, or protocol-relative `//host`: a file base that names its own origin. */
const ABSOLUTE_URL = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i;

/**
 * File utilities composable
 *
 * @returns File utility functions
 *
 * @example
 * ```typescript
 * const { formatFileSize, getFileUrl, getDownloadUrl } = useLtFile();
 *
 * // Format file size
 * console.log(formatFileSize(1024)); // "1 KB"
 *
 * // Get file URLs
 * const viewUrl = getFileUrl('abc123');
 * const downloadUrl = getDownloadUrl('abc123', 'document.pdf');
 * ```
 */
export function useLtFile(): UseLtFileReturn {
  const config = useRuntimeConfig();

  // Both API bases are read now, while the Nuxt context exists. A link built after an `await`
  // during SSR (in a `useAsyncData` handler) has none: `useRuntimeConfig()` would throw there, and
  // the link would silently fall back to the app origin.
  const apiBases = (() => {
    try {
      return { link: resolveLtPublicApiBaseUrl(), request: resolveLtApiBaseUrl() };
    } catch {
      return null;
    }
  })();

  /**
   * Get the base URL for file operations
   *
   * Derived from the TUS endpoint only when that ends in `/upload` (`'/files/upload'` → `'/files'`).
   * nest-server serves TUS at `/tus`, which says nothing about where the file routes are — cutting
   * `/upload` out of it left `'/tus'`, and every file link pointed into the upload route.
   */
  function getFileApiBase(): string {
    const endpoint = config.public.ltExtensions?.tus?.defaultEndpoint;
    return (endpoint?.endsWith('/upload') ? endpoint.slice(0, -'/upload'.length) : '') || '/files';
  }

  /**
   * A file route on the API, by the rule of the auth, AI and TUS requests (DEV-4073): the file
   * routes are API routes, and a path relative to the app only reached them behind a same-origin
   * proxy. `tus.resolveAgainstApi: false` (exactly that proxy setup) keeps the path relative; an
   * absolute file base is used as it is.
   *
   * @param path - The path below the file base, e.g. `/download/abc`
   * @param scope - `'link'` for URLs the browser follows (public URL, also during SSR, as
   *   `buildLtPublicApiUrl`), `'request'` for the request this composable makes itself (during SSR
   *   the server-side API URL, as `buildLtApiUrl`)
   */
  function fileApiUrl(path: string, scope: 'link' | 'request'): string {
    const url = `${getFileApiBase()}${path}`;
    if (config.public.ltExtensions?.tus?.resolveAgainstApi === false || ABSOLUTE_URL.test(url)) {
      return url;
    }
    if (!apiBases) {
      return url;
    }
    const base = scope === 'link' ? apiBases.link : apiBases.request;
    if (base.missing) {
      warnMissingLtApiUrl(scope === 'link' ? 'client' : apiBases.request.scope);
    }
    return `${base.baseUrl}${url}`;
  }

  /**
   * Check if a string is a valid MongoDB ObjectId
   */
  function isValidMongoID(id: string): boolean {
    return /^[a-f\d]{24}$/i.test(id);
  }

  /**
   * Fetch file info from the server by ID
   *
   * @param id - The file ID or URL
   * @returns File info, the original string if not a valid ID, or null on error
   */
  async function getFileInfo(id: string | undefined): Promise<LtFileInfo | null | string> {
    if (!id) {
      return null;
    }

    if (!isValidMongoID(id)) {
      return id;
    }

    try {
      const response = await $fetch<LtFileInfo>(fileApiUrl(`/info/${id}`, 'request'), {
        credentials: 'include',
        method: 'GET',
      });
      return response;
    } catch (error) {
      console.error('Error fetching file info:', error);
      return null;
    }
  }

  /**
   * Get the URL of a file by its id: nest-server's `GET /files/id/:id` (since 11.8.0), which streams
   * the file. `/files/:id` would be read as a file NAME (`GET /files/:filename`) and answer 404.
   *
   * @param id - The file ID
   * @returns The file URL
   */
  function getFileUrl(id: string): string {
    return fileApiUrl(`/id/${encodeURIComponent(id)}`, 'link');
  }

  /**
   * Get the download URL for a file: the same route as {@link getFileUrl}. nest-server sends
   * `Content-Disposition: attachment` with the stored filename there and has no rename parameter,
   * so `filename` is accepted for compatibility and ignored (as in ng-base). There is no
   * `/files/download/:id` route.
   *
   * @param id - The file ID
   * @param _filename - Ignored; the server names the download after the stored file
   * @returns The download URL
   */
  function getDownloadUrl(id: string, _filename?: string): string {
    return getFileUrl(id);
  }

  /**
   * Widths the API offers, ascending. Anything else than a list of positive integers counts as not
   * set: the API answers an unknown width with 400, so a wrong list breaks the images.
   */
  function getImageWidths(): number[] {
    const configured = (config.public.ltExtensions?.imageVariants?.widths ?? []).filter((width) => Number.isInteger(width) && width > 0);
    return configured.length > 0 ? [...new Set(configured)].sort((a, b) => a - b) : LT_IMAGE_WIDTHS;
  }

  /**
   * Get the URL of an image in a smaller version (nest-server `file.imageVariants`).
   *
   * The API answers a width outside its list with 400, so the next larger offered width is used,
   * and the largest one when none is large enough.
   *
   * @param id - The file ID
   * @param width - The width needed, in pixels
   * @returns The image URL
   */
  function getImageUrl(id: string, width: number): string {
    const widths = getImageWidths();
    return `${getFileUrl(id)}?w=${widths.find((offered) => offered >= width) ?? widths.at(-1)}`;
  }

  /**
   * Get the `srcset` of an image, from which the browser takes the width it needs.
   *
   * @param id - The file ID
   * @param options - Options
   * @param options.maxWidth - Width of the stored image. Larger versions do not exist, and the
   *   browser would choose them by a width they do not have. The smallest one is always listed.
   * @returns The `srcset` value
   */
  function getImageSrcset(id: string, options: { maxWidth?: number } = {}): string {
    const widths = getImageWidths();
    const { maxWidth = Infinity } = options;
    return widths
      .filter((width, index) => index === 0 || width <= maxWidth)
      .map((width) => `${getImageUrl(id, width)} ${width}w`)
      .join(', ');
  }

  /**
   * Format bytes to human readable string
   *
   * @param bytes - Number of bytes
   * @returns Formatted string (e.g., "1.5 MB")
   */
  function formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
  }

  /**
   * Format duration in seconds to human readable string
   *
   * @param seconds - Duration in seconds
   * @returns Formatted string (e.g., "2m 30s" or "1h 15m")
   */
  function formatDuration(seconds: number): string {
    if (seconds < 60) return `${seconds}s`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${hours}h ${minutes}m`;
  }

  return {
    formatDuration,
    formatFileSize,
    getDownloadUrl,
    getFileInfo,
    getFileUrl,
    getImageSrcset,
    getImageUrl,
    isValidMongoID,
  };
}
