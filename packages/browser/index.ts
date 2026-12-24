import {initializeKem} from './kem.js';
import {embeddedKem} from './embedded-kem.js';
import {verify} from './verify.js';
export type {KemKeyPair, Encapsulation} from './kem.js';
export type Kem = Awaited<ReturnType<typeof initializeKem>>;

let ready: Promise<Kem> | undefined;
function init(): Promise<Kem> {
  return ready ??= verify(embeddedKem).then(initializeKem).catch(error => {
    ready = undefined;
    throw error;
  });
}
export const QuantumShield = Object.freeze({init});
