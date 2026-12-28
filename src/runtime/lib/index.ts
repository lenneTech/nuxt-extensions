// =============================================================================
// Library Exports
// =============================================================================

// Auth State utilities
export {
  attemptLtJwtSwitch,
  buildLtPublicApiUrl,
  clearLtAuthCookies,
  clearLtTenant,
  createLtAuthFetch,
  getLtApiBase,
  getLtAuthCookieNames,
  getLtAuthMode,
  getLtJwtToken,
  getLtTenantHeaderFor,
  getLtTenantId,
  isLtAuthenticated,
  isLtJwtShaped,
  LT_AUTH_STATE_COOKIE_DEFAULT,
  LT_JWT_TOKEN_COOKIE_DEFAULT,
  ltAuthFetch,
  setLtAuthMode,
  setLtJwtToken,
} from './auth-state';

// Auth Client Factory & Plugin Registry
export {
  clearLtAuthPluginRegistry,
  createLtAuthClient,
  getOrCreateLtAuthClient,
  getLtAuthPluginRegistry,
  registerLtAuthPlugins,
  resetLtAuthClientSingleton,
  type LtAuthClient,
} from './auth-client';

// AI client helpers (URL builder, JSON request, SSE parser)
export { buildLtAiUrl, getLtAiBasePath, ltAiRequest, ltAiResponseError, parseLtAiSseStream } from './ai';

// Offline sync helpers — for a sign-out flow that does not go through `useLtAuth().signOut()`
export { buildLtSyncUrl, flushLtSyncBeforeSignOut, getLtSyncBasePath, ltSyncObjectId, ltSyncUuidV7 } from './sync';
export { deleteLtSyncDatabase } from './sync-store';

// Tenant context — the selected tenant outside a component, and the role check of `useLtTenant()`
export { hasLtTenantRole } from './tenant-options';

// List helpers — the REST parameters of a `useLtList()` query
export { toLtListParams } from './list';
