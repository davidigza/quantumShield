// Test-only peer. Pass public data and an equality check back to the page.
import { initializeKem } from '@quantumshield/sdk';

self.onmessage = async ({ data }: MessageEvent<Uint8Array>) => {
  try {
    // Observe the actual response in the worker, even with a warm HTTP cache.
    const fetchAsset = globalThis.fetch;
    let moduleResponse: Response | undefined;
    globalThis.fetch = async (...args) => {
      const response = await fetchAsset(...args);
      moduleResponse = response.clone();
      return response;
    };
    const kem = await initializeKem().finally(() => { globalThis.fetch = fetchAsset; });
    const asset = moduleResponse as Response | undefined;
    if (!asset?.ok || !asset.headers.get('content-type')?.startsWith('application/wasm')) {
      throw Error('Missing WASM response');
    }
    const moduleHash = await crypto.subtle.digest('SHA-256', await asset.arrayBuffer());
    let borrowed: Uint8Array | undefined;
    const result = await kem.withEncapsulation(data, async ({ciphertext, sharedSecret}) => {
      borrowed = sharedSecret;
      const digest = await crypto.subtle.digest('SHA-256', sharedSecret as Uint8Array<ArrayBuffer>);
      return {ciphertext, digest};
    });
    if (borrowed?.byteLength !== 32 || borrowed.some(Boolean)) throw Error('Cleanup failed');
    postMessage({...result, moduleURL:asset.url, moduleHash});
  } catch {
    postMessage({failed:true});
  }
};
