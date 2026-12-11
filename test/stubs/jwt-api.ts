/**
 * Test-only: an API that hands out JWTs.
 *
 * Since 4.1.0 the module asks `GET <auth>/token` only after `/features` said `jwt: true` (the stack
 * signs in through the httpOnly session cookie by default, a JWT is the API's opt-in). Suites that
 * test the JWT paths (the switch after a sign-in, the renewal after a 401, the 2FA and social
 * answers) model such an API and call this in `beforeEach`; without it every JWT request answers
 * `null` before it is sent, which `test/jwt-disabled-api.test.ts` covers.
 */
import { noteLtJwtServedBy, resetLtJwtServedState } from '../../src/runtime/lib/auth-state';

/** Make the JWT gate see `jwt: true`, as if `/features` had answered so. Call in the client scope. */
export function serveLtJwt(): void {
  resetLtJwtServedState();
  noteLtJwtServedBy(Promise.resolve({ jwt: true }));
}
