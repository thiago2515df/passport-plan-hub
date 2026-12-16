// Access-only gateway during the cutover. Supplier calls remain disabled in
// the new app until their authorization and credentials have been moved.
const source = 'http://127.0.0.1:3819';
const uiRoutes = new Set(['/', '/auth', '/pacotes', '/vendedor', '/aereo', '/configuracoes', '/reset-password', '/proposta', '/favicon.png', '/manifest.webmanifest', '/icon-192.png', '/proposal-preview-v1.jpg']);
export function useOriginalUiPath(pathname) {
  return uiRoutes.has(pathname) ||
    /^\/p\/[a-z0-9]{6,64}$/.test(pathname) ||
    /^\/assets\/[A-Za-z0-9_.-]+$/.test(pathname);
}
export async function forwardOriginalUi(rawPath, method, nonce) {
  if (method !== 'GET' && method !== 'HEAD') return new Response(null,{status:405});
  const target = new URL(source + rawPath);
  if (target.origin !== source || !useOriginalUiPath(target.pathname)) return new Response(null,{status:404});
  // Do not pass session cookies, origins, forwarding headers or redirects to the renderer.
  return fetch(target, { method, redirect: 'manual', signal: AbortSignal.timeout(5000), headers: { 'Accept-Encoding': 'identity', ...(nonce ? { 'X-Proposal-Csp-Nonce': nonce } : {}) } });
}

export async function forwardOriginalRpc(rawPath, method, headers, body) {
  const target = new URL(source + rawPath);
  if (target.origin !== source || !/^\/_serverFn\/[a-zA-Z0-9_-]{8,128}$/.test(target.pathname) || !['GET','POST'].includes(method)) {
    return new Response(null,{status:404});
  }
  // CSRF stays active in the original application too.
  headers.set('Accept-Encoding','identity');
  headers.set('Host','127.0.0.1:3818');
  return fetch(target,{method,headers,body:method==='POST'?body:undefined,redirect:'manual',signal:AbortSignal.timeout(60000)});
}
