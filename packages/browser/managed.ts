import {initializePolicy} from './client.js';
import {embeddedPolicy} from './embedded-policy.js';
import {verify} from './verify.js';
export type {Grant,OnlineSession,Delivery,Host} from './client.js';
export * from './records.js';
export type Policy = Awaited<ReturnType<typeof initializePolicy>>;

let ready: Promise<Policy> | undefined;
export function initManaged(): Promise<Policy> {
  return ready ??= verify(embeddedPolicy).then(initializePolicy).catch(error => {
    ready = undefined;
    throw error;
  });
}
