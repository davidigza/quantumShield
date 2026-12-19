import { initializeKem } from './index.js';
import { check } from './check.mjs';
self.onmessage = async ({ data }) => {
  try {
    check(await initializeKem(), data);
    postMessage(true);
  } catch (error) {
    postMessage(error.message);
  }
};
