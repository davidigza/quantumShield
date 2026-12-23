// One private Rust host pipe. No path or enrollment comes from the browser.
import {readFileSync} from 'node:fs';
import {accessJournal} from './journal-storage.mjs';

const [action,path] = process.argv.slice(2);
try {
  process.stdout.write(accessJournal(path,process.env.QS_TRIAL_REFERENCE,action,readFileSync(0)));
} catch {
  process.stdout.write('unknown');
}
