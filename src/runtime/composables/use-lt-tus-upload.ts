/**
 * TUS Protocol Upload Composable
 *
 * Provides resumable file uploads using the TUS protocol.
 * Supports pause/resume, parallel uploads, and progress tracking.
 *
 * @see https://tus.io/
 */

import { computed, ref, useRuntimeConfig } from '#imports';
import { buildLtApiUrl, getLtTenantHeaderFor } from '../lib/auth-state';
import type { LtUploadItem, LtUploadOptions, LtUploadProgress, UseLtTusUploadReturn } from '../types';

// Type for tus.Upload - import type only to avoid ESM issues
type TusUpload = import('tus-js-client').Upload;

/**
 * Response header in which nest-server (11.42.13+, `TUS_FILE_ID_HEADER`) names the stored file.
 * It is sent on the response that completes the upload and listed in `Access-Control-Expose-Headers`.
 */
const LT_TUS_FILE_ID_HEADER = 'X-File-Id';

/** `https:`, `blob:` and friends, or protocol-relative `//host` — an endpoint that names its own origin. */
const ABSOLUTE_URL = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i;

/**
 * Resolve a relative upload endpoint against the API, the way auth and AI requests are resolved.
 *
 * A relative endpoint otherwise goes to the app origin, and nothing there serves TUS: the upload
 * answers 404 unless the project put its own proxy in front — which is what `resolveAgainstApi:
 * false` is for. Called when an upload is created, i.e. in the browser, so the server-only
 * `NUXT_API_URL` never ends up in an upload URL.
 */
function resolveLtTusEndpoint(endpoint: string | undefined, resolveAgainstApi: boolean): string | undefined {
  if (!endpoint || !resolveAgainstApi || ABSOLUTE_URL.test(endpoint)) {
    return endpoint;
  }
  return buildLtApiUrl(endpoint.startsWith('/') ? endpoint : `/${endpoint}`);
}

/**
 * The upload's headers with the tenant header (`ltExtensions.tenant`) when the endpoint is on the
 * API: nest-server stamps the upload into the tenant of the creating request. A header the caller
 * set, in any spelling, is kept as it is: tus-js-client sends each key separately, and two
 * spellings would reach the API as one header with two values.
 */
function withLtTenantTusHeaders(endpoint: string | undefined, headers: Record<string, string> | undefined): Record<string, string> | undefined {
  const tenant = endpoint ? getLtTenantHeaderFor(endpoint) : {};
  const given = new Set(Object.keys(headers ?? {}).map((name) => name.toLowerCase()));
  const added = Object.entries(tenant).filter(([name]) => !given.has(name.toLowerCase()));
  return added.length ? { ...Object.fromEntries(added), ...headers } : headers;
}

// Lazy-loaded tus module
let tusModule: typeof import('tus-js-client') | null = null;

/**
 * Load tus-js-client dynamically to avoid ESM/CJS issues
 */
async function getTusModule(): Promise<typeof import('tus-js-client')> {
  if (!tusModule) {
    try {
      tusModule = await import('tus-js-client');
    } catch {
      throw new Error('[useLtTusUpload] tus-js-client is not installed. ' + 'Please install it: npm install tus-js-client');
    }
  }
  return tusModule;
}

/**
 * TUS Upload composable with pause/resume support
 *
 * @param defaultOptions - Default options for all uploads
 * @returns Upload management functions and state
 *
 * @example
 * ```typescript
 * const { addFiles, uploads, totalProgress, isUploading } = useLtTusUpload({
 *   endpoint: '/tus', // a path on the API — resolved like the auth requests
 *   onSuccess: (item) => console.log('Stored file:', item.fileId),
 * });
 *
 * // Add files from input
 * function handleFileSelect(event: Event) {
 *   const input = event.target as HTMLInputElement;
 *   if (input.files) {
 *     addFiles(Array.from(input.files));
 *   }
 * }
 * ```
 */
export function useLtTusUpload(defaultOptions: LtUploadOptions = {}): UseLtTusUploadReturn {
  const config = useRuntimeConfig();
  const tusConfig = config.public.ltExtensions?.tus;

  // State
  const uploadItems = ref<Map<string, LtUploadItem>>(new Map());
  const tusUploads = ref<Map<string, TusUpload>>(new Map());

  // Default config from module options or provided options.
  //
  // Keys the caller set to `undefined` are dropped before the spread: a component forwarding
  // an unset prop (`endpoint: props.endpoint`) would otherwise erase the default, and an upload
  // without an endpoint is rejected by tus-js-client before any request is made.
  const defaultConfig: LtUploadOptions = {
    autoStart: true,
    chunkSize: tusConfig?.defaultChunkSize || 5 * 1024 * 1024, // 5MB chunks
    endpoint: tusConfig?.defaultEndpoint || '/tus',
    parallelUploads: 3,
    retryDelays: [0, 1000, 3000, 5000, 10000],
    ...Object.fromEntries(Object.entries(defaultOptions).filter(([, value]) => value !== undefined)),
  };

  // Computed
  const uploads = computed(() => Array.from(uploadItems.value.values()));
  const isUploading = computed(() => uploads.value.some((u) => u.status === 'uploading'));
  const totalProgress = computed<LtUploadProgress>(() => {
    const items = uploads.value;
    if (items.length === 0) {
      return { bytesTotal: 0, bytesUploaded: 0, percentage: 0, remainingTime: 0, speed: 0 };
    }

    const bytesUploaded = items.reduce((acc, i) => acc + i.progress.bytesUploaded, 0);
    const bytesTotal = items.reduce((acc, i) => acc + i.progress.bytesTotal, 0);
    const speed = items.reduce((acc, i) => acc + i.progress.speed, 0);

    return {
      bytesTotal,
      bytesUploaded,
      percentage: bytesTotal > 0 ? Math.round((bytesUploaded / bytesTotal) * 100) : 0,
      remainingTime: speed > 0 ? Math.ceil((bytesTotal - bytesUploaded) / speed) : 0,
      speed,
    };
  });

  // Helper: Generate unique ID
  function generateId(): string {
    return `upload_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }

  // Helper: Calculate speed with smoothing
  function createSpeedTracker() {
    let lastBytes = 0;
    let lastTime = Date.now();
    let smoothedSpeed = 0;

    return (bytesUploaded: number): number => {
      const now = Date.now();
      const timeDiff = (now - lastTime) / 1000;
      const bytesDiff = bytesUploaded - lastBytes;

      if (timeDiff > 0) {
        const currentSpeed = bytesDiff / timeDiff;
        // Exponential moving average for smoother display
        smoothedSpeed = smoothedSpeed === 0 ? currentSpeed : smoothedSpeed * 0.7 + currentSpeed * 0.3;
      }

      lastBytes = bytesUploaded;
      lastTime = now;

      return Math.round(smoothedSpeed);
    };
  }

  // Update item in map (triggers reactivity)
  function updateItem(id: string, updates: Partial<LtUploadItem>): void {
    const item = uploadItems.value.get(id);
    if (item) {
      const newMap = new Map(uploadItems.value);
      newMap.set(id, { ...item, ...updates });
      uploadItems.value = newMap;
    }
  }

  // Create TUS upload instance
  async function createTusUpload(item: LtUploadItem, options: LtUploadOptions): Promise<TusUpload> {
    const tus = await getTusModule();
    const speedTracker = createSpeedTracker();
    // Read in `onAfterResponse`, not from `onSuccess`'s payload: tus-js-client passes
    // `{ lastResponse }` to `onSuccess` only from 4.2.0, and the peer range starts at 4.0.0.
    let fileId: string | undefined;

    const endpoint = resolveLtTusEndpoint(options.endpoint || defaultConfig.endpoint, tusConfig?.resolveAgainstApi !== false);

    return new tus.Upload(item.file, {
      chunkSize: options.chunkSize || defaultConfig.chunkSize,
      endpoint,
      headers: withLtTenantTusHeaders(endpoint, options.headers),
      metadata: {
        filename: item.file.name,
        filetype: item.file.type,
        ...options.metadata,
        ...item.metadata,
      },
      onAfterResponse: (_req, res) => {
        // Only the response that completes the upload carries it. XHR answers `null` for a
        // header the backend did not send (or did not expose).
        fileId = res.getHeader(LT_TUS_FILE_ID_HEADER) || fileId;
      },
      onBeforeRequest: (req) => {
        const xhr = req.getUnderlyingObject() as XMLHttpRequest;
        xhr.withCredentials = true;
      },
      onError: (error) => {
        updateItem(item.id, {
          error: error.message,
          status: 'error',
        });
        options.onError?.(uploadItems.value.get(item.id)!, error);
      },

      onProgress: (bytesUploaded, bytesTotal) => {
        const speed = speedTracker(bytesUploaded);
        const percentage = Math.round((bytesUploaded / bytesTotal) * 100);
        const remainingTime = speed > 0 ? Math.ceil((bytesTotal - bytesUploaded) / speed) : 0;

        updateItem(item.id, {
          progress: { bytesTotal, bytesUploaded, percentage, remainingTime, speed },
        });

        options.onProgress?.(uploadItems.value.get(item.id)!);
      },

      onShouldRetry: (err) => {
        const status = (err as { originalResponse?: { getStatus?: () => number } }).originalResponse?.getStatus?.();
        // Don't retry on 4xx errors (except 429 Too Many Requests)
        if (status && status >= 400 && status < 500 && status !== 429) {
          return false;
        }
        return true;
      },

      onSuccess: () => {
        const tusUpload = tusUploads.value.get(item.id);
        const currentItem = uploadItems.value.get(item.id);
        updateItem(item.id, {
          completedAt: new Date(),
          fileId,
          progress: { ...currentItem!.progress, percentage: 100 },
          status: 'completed',
          url: tusUpload?.url ?? undefined,
        });
        options.onSuccess?.(uploadItems.value.get(item.id)!);
      },

      // tus-js-client keeps the fingerprint of a finished upload by default, so the same file again
      // was resumed against an upload nest-server had cleaned up: HEAD /tus/<id> 404 before a new
      // upload started. An aborted upload still resumes; ng-base sets this too.
      removeFingerprintOnSuccess: true,
      retryDelays: options.retryDelays || defaultConfig.retryDelays,
    });
  }

  // Actions
  async function addFiles(files: File | File[]): Promise<string[]> {
    const fileArray = Array.isArray(files) ? files : [files];
    const ids: string[] = [];

    for (const file of fileArray) {
      const id = generateId();
      const item: LtUploadItem = {
        file,
        id,
        metadata: defaultConfig.metadata,
        progress: {
          bytesTotal: file.size,
          bytesUploaded: 0,
          percentage: 0,
          remainingTime: 0,
          speed: 0,
        },
        status: 'idle',
      };

      const newMap = new Map(uploadItems.value);
      newMap.set(id, item);
      uploadItems.value = newMap;

      const tusUpload = await createTusUpload(item, defaultConfig);
      tusUploads.value.set(id, tusUpload);

      ids.push(id);
    }

    if (defaultConfig.autoStart) {
      startAll();
    }

    return ids;
  }

  function startUpload(id: string): void {
    const item = uploadItems.value.get(id);
    const tusUpload = tusUploads.value.get(id);

    if (item && tusUpload && item.status !== 'uploading') {
      updateItem(id, { startedAt: new Date(), status: 'uploading' });

      // Check for previous uploads to resume
      void tusUpload.findPreviousUploads().then((previousUploads) => {
        const previousUpload = previousUploads[0];
        if (previousUpload) {
          tusUpload.resumeFromPreviousUpload(previousUpload);
        }
        tusUpload.start();
      });
    }
  }

  function startAll(): void {
    const pending = uploads.value.filter((u) => u.status === 'idle' || u.status === 'paused');
    const currentlyUploading = uploads.value.filter((u) => u.status === 'uploading').length;
    const limit = (defaultConfig.parallelUploads || 3) - currentlyUploading;

    pending.slice(0, Math.max(0, limit)).forEach((item) => startUpload(item.id));
  }

  function pauseUpload(id: string): void {
    const tusUpload = tusUploads.value.get(id);
    if (tusUpload) {
      void tusUpload.abort();
      updateItem(id, { status: 'paused' });
    }
  }

  function pauseAll(): void {
    uploads.value.filter((u) => u.status === 'uploading').forEach((item) => pauseUpload(item.id));
  }

  function resumeUpload(id: string): void {
    startUpload(id);
  }

  function resumeAll(): void {
    uploads.value.filter((u) => u.status === 'paused').forEach((item) => resumeUpload(item.id));
  }

  function cancelUpload(id: string): void {
    const tusUpload = tusUploads.value.get(id);
    if (tusUpload) {
      void tusUpload.abort();
    }
    tusUploads.value.delete(id);

    const newMap = new Map(uploadItems.value);
    newMap.delete(id);
    uploadItems.value = newMap;
  }

  function cancelAll(): void {
    uploads.value.forEach((item) => cancelUpload(item.id));
  }

  function removeUpload(id: string): void {
    cancelUpload(id);
  }

  function clearCompleted(): void {
    uploads.value.filter((u) => u.status === 'completed').forEach((item) => removeUpload(item.id));
  }

  function retryUpload(id: string): void {
    const item = uploadItems.value.get(id);
    if (item && item.status === 'error') {
      updateItem(id, { error: undefined, status: 'idle' });
      startUpload(id);
    }
  }

  function getUpload(id: string): LtUploadItem | undefined {
    return uploadItems.value.get(id);
  }

  return {
    addFiles,
    cancelAll,
    cancelUpload,
    clearCompleted,
    getUpload,
    isUploading,
    pauseAll,
    pauseUpload,
    removeUpload,
    resumeAll,
    resumeUpload,
    retryUpload,
    startAll,
    startUpload,
    totalProgress,
    uploads,
  };
}
