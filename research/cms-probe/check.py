"""Private offline OpenSSL CMS capability probe. No SDK imports or persistent keys."""
import os
import subprocess
import tempfile


def main():
    with tempfile.TemporaryDirectory(prefix="qs-cms-") as directory:
        def run(*args, data=b"", reject=False):
            result = subprocess.run(
                ["openssl", *args], cwd=directory, input=data, capture_output=True,
                timeout=15, env={"PATH": os.environ["PATH"], "OPENSSL_CONF": os.devnull},
            )
            if reject:
                if result.returncode <= 0:
                    raise RuntimeError("Expected controlled rejection")
                if result.stdout:
                    raise RuntimeError("Rejected CMS operation produced output")
                return len(result.stdout)
            if result.returncode:
                raise RuntimeError(f"OpenSSL {args[0]} failed with status {result.returncode}")
            return result.stdout

        print(run("version").decode().strip())
        run("genpkey", "-algorithm", "ED25519", "-out", "issuer.key")
        for serial, name in enumerate(("alice", "bob"), 1):
            run("genpkey", "-algorithm", "ML-KEM-768", "-out", name + ".key")
            run("pkey", "-in", name + ".key", "-pubout", "-out", name + ".pub")
            run("x509", "-new", "-key", "issuer.key", "-force_pubkey", name + ".pub",
                "-subj", "/CN=" + name, "-set_serial", str(serial), "-days", "1",
                "-out", name + ".crt")

        clear = b"synthetic balance\x00" * 4096
        envelope = run("cms", "-encrypt", "-binary", "-outform", "DER", "-aes-256-gcm",
                       "-aes256-wrap", "-recip", "alice.crt", data=clear)
        listing = run("asn1parse", "-inform", "DER", data=envelope)
        names = [line.split(b":")[-1] for line in listing.splitlines() if b"OBJECT" in line]
        if names != [b"id-smime-ct-authEnvelopedData", b"id-smime-ori-kem", b"commonName",
                     b"ML-KEM-768", b"HKDF-SHA256", b"id-aes256-wrap", b"pkcs7-data", b"aes-256-gcm"]:
            raise RuntimeError("Unexpected ASN.1 algorithm or content labels")

        def decrypt(name, data, reject=False):
            return run("cms", "-decrypt", "-binary", "-inform", "DER", "-recip", name + ".crt",
                       "-inkey", name + ".key", data=data, reject=reject)

        if decrypt("alice", envelope) != clear:
            raise RuntimeError("Payload mismatch")
        print("Round trip passed", len(clear), "bytes")
        print("Wrong recipient rejected, discarded bytes", decrypt("bob", envelope, True))
        changed = bytearray(envelope)
        changed[len(changed) // 2] ^= 1
        print("Changed body rejected, discarded bytes", decrypt("alice", changed, True))
        changed = envelope[:-1] + bytes([envelope[-1] ^ 1])
        print("Changed final byte rejected, discarded bytes", decrypt("alice", changed, True))
        print("Truncation rejected, discarded bytes", decrypt("alice", envelope[:-1], True))


if __name__ == "__main__":
    main()
