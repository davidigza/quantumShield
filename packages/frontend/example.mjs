// Run from a project with the private package installed. Synthetic demonstration only.
import { generateRecipient, exportPublicKey, importPublicKey, sender, recipient } from '@quantumshield/frontend';

async function backend(registeredPublicKey) {
  // Resolve the authenticated user's enrolled public key in trusted server state.
  const key = await importPublicKey(registeredPublicKey);
  return sender(key).encryptJSON({ account: 'sample-02', cents: 100 });
}

const keys = await generateRecipient();
const registration = await exportPublicKey(keys.publicKey);
const response = await backend(registration);
const record = await recipient(keys.privateKey).decryptJSON(response);
if (record.account !== 'sample-02' || record.cents !== 100) throw Error('Unexpected response');
console.log('Synthetic backend handoff passed');
