import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveDeploymentOrigin } from './bunny-deployment-origin.mjs';

test('resolves only one Bunny origin from configured HTTPS or platform endpoints', () => {
  assert.equal(resolveDeploymentOrigin({PROPOSTAS_ORIGIN:'https://demo.bunny.run'}),'https://demo.bunny.run');
  assert.equal(resolveDeploymentOrigin({BUNNYNET_MC_PUBLIC_ENDPOINTS:'[{"host":"demo.bunny.run"},{"url":"https://demo.bunny.run"}]'}),'https://demo.bunny.run');
  assert.throws(()=>resolveDeploymentOrigin({BUNNYNET_MC_PUBLIC_ENDPOINTS:'demo.bunny.run.attacker.test'}));
  assert.throws(()=>resolveDeploymentOrigin({BUNNYNET_MC_PUBLIC_ENDPOINTS:'demo.bunny.run,other.bunny.run'}));
  assert.throws(()=>resolveDeploymentOrigin({PROPOSTAS_ORIGIN:'https://demo.bunny.run/extra'}));
  assert.throws(()=>resolveDeploymentOrigin({PROPOSTAS_ORIGIN:'https://example.test', BUNNYNET_MC_PUBLIC_ENDPOINTS:'demo.bunny.run'}));
});
