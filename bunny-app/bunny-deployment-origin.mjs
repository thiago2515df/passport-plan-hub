const hostname = /^[a-z0-9-]+\.bunny\.run$/i;

export function resolveDeploymentOrigin(env) {
  const validate = value => {
    const url = new URL(value);
    if (url.origin !== value || url.protocol !== 'https:' || !hostname.test(url.hostname) || url.port) {
      throw Error('Expected a separate Bunny HTTPS origin.');
    }
    return value;
  };
  if (env.PROPOSTAS_ORIGIN) return validate(env.PROPOSTAS_ORIGIN);
  // The platform supplies endpoints to deployed containers. Accept only its
  // dedicated Bunny hostname; never derive the trusted host from HTTP input.
  const metadata = env.BUNNYNET_MC_PUBLIC_ENDPOINTS ?? '';
  const values = new Set(
    [...metadata.matchAll(/(?<![a-z0-9.-])([a-z0-9-]+\.bunny\.run)(?![a-z0-9.-])/gi)]
      .map(match => validate('https://' + match[1].toLowerCase())),
  );
  if (values.size !== 1) throw Error('Set PROPOSTAS_ORIGIN to the exact HTTPS endpoint shown by Bunny.');
  return [...values][0];
}
