# Private Safari diagnostic

This diagnostic is separate from the SDK and the QS01 demo. It uses synthetic exchanges. It never requests a private key, message, camera access or account information.

1. From the repository root, run `npm run candidate` after installing the [prerequisites](../README.md#local-verification). Stage the exact archive below.
2. Use the contents of the [digest-named ZIP](reproducibility.md#mobile-diagnostic-zip) printed by the successful command in a dedicated directory on a private HTTPS origin you control and trust. Preserve subdirectories, use application/wasm for WASM and text/javascript for JS. Avoid shared caches and use a distinct path per build. Never expose the repository root. Opening the ZIP in Files does not serve the application. Do not ignore certificate warnings.
3. In Safari on a physical iPhone, open that HTTPS address and tap **Iniciar prueba**. Leave the tab in the foreground. Expect nine green results, including the module worker. Tap **Descargar informe JSON**. If unsuccessful, retain the failure report and record which step failed.
4. Transfer the downloaded JSON privately to the Mac. Record the test date, iPhone model, iOS version and Safari version separately. Omit serial numbers, account identifiers and personal data. Validate the JSON against the same candidate as shown below.

```sh
archive=dist/quantumshield-sdk-0.1.0-rc.2.tgz
python3 -B scripts/diagnostic.py "$archive"
# After transferring the report
python3 -B scripts/diagnostic.py "$archive" --report "$HOME/Downloads/quantumshield.json"
```

The page checks the WASM hash against build.json before initialization. Trust in that file and the JavaScript still depends on the delivery origin. A matching JSON report cannot prove which device ran it. The automated test uses intercepted local assets at a phone-sized viewport and cannot establish actual iOS support. No measured latency or heap-size claim is made.

## Retrying a diagnostic

Keep each deployment on its own URL. Once the SDK starts loading, repeat runs in that tab must match the original version, archive digest and WASM digest. Missing or changed metadata fails the build check and skips SDK operations. The failed download carries blank identity fields. Confirm the deployment URL and reload the page before testing another candidate. A report alone cannot verify delivery of the JavaScript assets.
