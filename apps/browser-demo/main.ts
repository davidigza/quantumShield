import { QuantumShield } from '@quantumshield/browser';

const run = document.querySelector<HTMLButtonElement>('#run')!;
const status = document.querySelector<HTMLOutputElement>('#status')!;
const publicSize = document.querySelector<HTMLElement>('#public-size')!;
const cipherSize = document.querySelector<HTMLElement>('#cipher-size')!;
const elapsed = document.querySelector<HTMLElement>('#elapsed')!;
const milliseconds = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });

function report(state: string, message: string) {
  status.dataset.state = state;
  status.value = message;
}

async function start() {
  const kem = await QuantumShield.init();
  report('ready', 'Motor listo');
  run.disabled = false;
  run.onclick = async () => {
    if (run.disabled) return;
    run.disabled = true;
    elapsed.textContent = publicSize.textContent = cipherSize.textContent = '—';
    report('running', 'Intercambio en curso…');
    try {
      const started = performance.now();
      const result = await kem.withKeyPair(alice => {
        const key = alice.publicKey();
        return kem.withEncapsulation(key, bob =>
          alice.withDecapsulation(bob.ciphertext, secret => {
            if (secret.length !== 32 || bob.sharedSecret.length !== 32) throw Error();
            // Local correctness check only. No secret leaves these scoped callbacks.
            let difference = 0;
            for (let i = 0; i < 32; i++) difference |= secret[i]! ^ bob.sharedSecret[i]!;
            if (difference !== 0) throw Error();
            return { keySize: key.length, cipherSize: bob.ciphertext.length };
          })
        );
      });
      const duration = performance.now() - started;
      publicSize.textContent = result.keySize + ' B';
      cipherSize.textContent = result.cipherSize + ' B';
      elapsed.textContent = milliseconds.format(duration) + ' ms';
      report('success', 'Los secretos coinciden');
      run.textContent = 'Repetir intercambio';
    } catch {
      report('error', 'No se pudo verificar el intercambio.');
    } finally {
      run.disabled = false;
    }
  };
}

void start().catch(() => report('error', 'No se pudo iniciar el motor. Revisa la instalación y recarga.'));
