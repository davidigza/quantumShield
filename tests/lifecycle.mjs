import { scopedMemory } from './scoped-memory.mjs';
import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { initializeKem } from '../packages/sdk/dist/index.js';
import init from '../packages/sdk/dist/wasm/quantumshield_web.js';

// Observe only page counts in the shared test instance. No memory dumps.
const bytes = readFileSync('packages/sdk/dist/wasm/quantumshield_web_bg.wasm');
const kem = await initializeKem(bytes);
const { memory } = await init();
console.log('Node scoped WASM linear bytes', await scopedMemory(kem, memory, setImmediate));
