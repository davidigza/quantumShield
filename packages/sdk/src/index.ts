import init, { Recipient, encrypt } from './wasm/quantumshield_web.js';

export async function initialize() {
  await init();
  return { Recipient, encrypt };
}
