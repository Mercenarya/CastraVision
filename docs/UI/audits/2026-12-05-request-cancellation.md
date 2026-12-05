# Request cancellation and Meta expiry

Scope: frontend only. No environment, backend, hosted data, permissions or token changes.

The reported Meta message explicitly describes an expired external Meta token.
The backend maps expiry to `META_TOKEN_EXPIRED`/401. Existing transport tests
confirm that this does not refresh or sign out the separate Supabase session.
A valid new Meta authorization is still required; no frontend change renews it.

Three defects were reproduced with failing tests before the fix:

1. Cancelling response-body reading discarded AbortError, entering the 401
   refresh/unauthorized path. Cancellation now propagates before auth handling.
2. A new but equivalent membership query object cancelled/restarted requests.
   Dependencies now use the serialized query, including all query values.
3. Daily performance remained loading if transport ignored a timeout abort.
   The deadline now settles UI state independently and ignores late results.

Navigation/unmount cancellation tests pass without unhandled rejections in both
hooks. The exact browser-reported raw `Uncaught (in promise)` is not reproduced
in a signed-in browser here, so these results do not establish that every source
of browser/extension-generated abort logging has been eliminated.

Verification:

- Targeted cancellation/session/performance suites: 14/14 PASS.
- Node authentication/security tests: 12/12 PASS. Fixed the missing `.js`
  extension on loadingBus import so Node can execute the API security suite.
- Lint and build: exit 0; pre-existing lint/bundle-size warnings remain.
- git diff --check: PASS.

After refreshing the browser, check that internal campaign/performance/personnel
screens still load. Meta hierarchy remains unavailable until a Marketing Manager
updates/reconnects the authorized Meta connection. The separate reported HTTP
400 has no endpoint/response body in the supplied log; its specific cause has not
been established and is not claimed fixed by this patch.
