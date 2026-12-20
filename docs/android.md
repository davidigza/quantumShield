# Private Android Chrome diagnostic

Use this procedure for DEVICE-02 on a physical Android device. The client tests synthetic ML-KEM-768 exchanges. A desktop Chromium run, emulator or matching JSON alone cannot establish Android compatibility.

## Stage the candidate

From the repository root, use the [local prerequisites](../README.md#local-verification) and the [candidate procedure](reproducibility.md). Keep the original archive, build evidence and matching source tree available for verification. If the candidate is already built, stage it directly.

```sh
archive=dist/quantumshield-sdk-0.1.0-rc.2.tgz
python3 -B scripts/diagnostic.py "$archive"
```

Extract the [digest-named ZIP](reproducibility.md#mobile-diagnostic-zip) printed by the successful command into a fresh directory on a trusted private HTTPS origin. Give each build its own path and preserve the directory structure. Serve only the extracted files. Use `text/javascript` for modules and `application/wasm` for WASM. Open the directory URL with a trailing slash. Stop on certificate warnings. The WASM check relies on the origin for the integrity of the scripts and build metadata.

## Run on the phone

1. Confirm private connectivity and open the URL in Chrome directly. Check for **Diagnóstico local**. If the QS01 demo appears, check the served directory before continuing.
2. Tap **Iniciar prueba**. Keep the tab visible and the phone awake. Expect **Todas las pruebas correctas** and nine **Bien** results including **Hilo independiente**.
3. Tap **Descargar informe JSON** even if a check fails. Transfer this run's download privately to the verification computer. Use a fresh filename such as `android-rc2.json` to avoid confusing it with earlier reports. Keep the contents unchanged.
4. Separately record the date, device model, Android version and full Chrome version. Exclude account details, device identifiers, private URLs and user agent strings. If the download fails, record the visible status and first failing step. An absent report leaves the run unverified.

## Verify the download

Adjust the report path to the transferred file.

```sh
python3 -B scripts/diagnostic.py dist/quantumshield-sdk-0.1.0-rc.2.tgz \
  --report "$HOME/Downloads/android-rc2.json"
```

Require exit code zero and `Report matches the candidate.` Record the result alongside the archive digest and the separate device notes. For a failure, retain the original report privately. **Fallo** and **Omitida** both export as false. Note the first **Fallo** on the phone before retrying. For a mismatch, check the candidate, path and download before rerunning. Keep each attempt separate and stop private hosting when finished.

## Retrying a diagnostic

Keep each deployment on its own URL. Once the SDK starts loading, repeat runs in that tab must match the original version, archive digest and WASM digest. Missing or changed metadata fails the build check and skips SDK operations. The failed download carries blank identity fields. Confirm the deployment URL and reload the page before testing another candidate. A report alone cannot verify delivery of the JavaScript assets.
