//! Single synthetic recipient and record. Output is a private pipe to the test host.
#![forbid(unsafe_code)]
use qs_managed_read_trial::Session;
use quantumshield_records::{
    Context, KeyRef, encrypt, synthetic::Local, transaction::read_committed,
};
use quantumshield_records::{
    Envelope, Error,
    receipt::{Journal, OperationId, Receipt, Tracked},
    transaction::{AtomicStore, CommitError},
};
use std::cell::OnceCell;
use std::io::{self, Read, Write};

// Single trusted host, one ephemeral row. Receipt and envelope share one slot.
#[derive(Default)]
struct Slot(OnceCell<(Receipt, Envelope)>, Option<String>);

// The private child receives fixed storage columns only. No provider secret.
fn journal(
    path: &str,
    action: &str,
    id: OperationId,
    c: Context,
    row: Option<&Envelope>,
) -> io::Result<Vec<u8>> {
    use std::process::{Command, Stdio};
    let mut child = Command::new("node")
        .args([
            concat!(env!("CARGO_MANIFEST_DIR"), "/journal.mjs"),
            action,
            path,
        ])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()?;
    let mut pipe = child.stdin.take().unwrap();
    let result = (|| -> io::Result<()> {
        pipe.write_all(&id.get().to_be_bytes())?;
        pipe.write_all(&c.tenant)?;
        pipe.write_all(&c.record)?;
        pipe.write_all(&c.purpose.to_be_bytes())?;
        pipe.write_all(&c.revision.to_be_bytes())?;
        pipe.write_all(&c.key.id)?;
        pipe.write_all(&c.key.version.to_be_bytes())?;
        if let Some(row) = row {
            pipe.write_all(&row.wrapped)?;
            pipe.write_all(&row.nonce)?;
            pipe.write_all(&row.ciphertext)?;
        }
        Ok(())
    })();
    drop(pipe);
    let output = child.wait_with_output()?;
    result?;
    if !output.status.success() {
        return Err(io::ErrorKind::Other.into());
    }
    Ok(output.stdout)
}

impl Journal for Slot {
    fn commit_once(
        &self,
        expected: Option<Context>,
        receipt: Receipt,
        encrypted: Envelope,
    ) -> Result<(), CommitError> {
        if expected.is_some() {
            return Err(CommitError::Conflict);
        }
        if let Some(path) = &self.1 {
            match journal(
                path,
                "create",
                receipt.operation,
                receipt.committed,
                Some(&encrypted),
            )
            .as_deref()
            {
                Ok(b"stored") => {}
                Ok(b"conflict") => return Err(CommitError::Conflict),
                _ => return Err(CommitError::Indeterminate),
            }
        }
        self.0
            .set((receipt, encrypted))
            .map_err(|_| CommitError::Conflict)
    }
    fn lookup(&self, operation: OperationId) -> Result<Option<Receipt>, Error> {
        if let (Some(path), Some((receipt, _))) = (&self.1, self.0.get())
            && !matches!(
                journal(path, "lookup", operation, receipt.committed, None).as_deref(),
                Ok(b"stored")
            )
        {
            return Ok(None);
        }
        Ok(self
            .0
            .get()
            .map(|(r, _)| *r)
            .filter(|r| r.operation == operation))
    }
}

fn operation() -> io::Result<OperationId> {
    let mut bytes = [0; 16];
    io::stdin().read_exact(&mut bytes)?;
    OperationId::new(u128::from_be_bytes(bytes)).ok_or_else(|| io::ErrorKind::InvalidInput.into())
}

fn main() -> io::Result<()> {
    let mode = std::env::args().nth(1);
    let (purpose, scope, format) = match mode.as_deref() {
        None | Some("--submit") => (3, "0123456789abcdef0123456789abcdef", "cents"),
        Some("--text") => (4, "4123456789abcdef0123456789abcdef", "text"),
        Some("--json") => (5, "5123456789abcdef0123456789abcdef", "json"),
        Some("--bytes") => (6, "6123456789abcdef0123456789abcdef", "bytes"),
        _ => return Err(io::ErrorKind::InvalidInput.into()),
    };
    let c = Context {
        tenant: [1; 16],
        record: [2; 16],
        purpose,
        revision: 1,
        key: KeyRef {
            id: [4; 16],
            version: 1,
        },
    };
    let path = std::env::args().nth(3);
    if std::env::args().nth(2).as_deref() == Some("--lookup") {
        let path = path.ok_or(io::ErrorKind::InvalidInput)?;
        let result = journal(&path, "lookup", operation()?, c, None);
        println!(
            "{}",
            if matches!(result.as_deref(), Ok(b"stored")) {
                "stored"
            } else {
                "unknown"
            }
        );
        return Ok(());
    }
    let provider = Local::new(c.tenant, c.key, |_, _| Ok(())).unwrap();
    let binary = format != "cents";
    let interactive = binary || mode.as_deref() == Some("--submit");
    let tracked = interactive && std::env::args().nth(2).as_deref() == Some("--tracked");
    let id = if tracked {
        operation()?
    } else {
        OperationId::MIN
    };
    let mut payload = if binary {
        let mut size = [0];
        io::stdin().read_exact(&mut size)?;
        if !(1..=200).contains(&size[0]) {
            return Err(io::ErrorKind::InvalidInput.into());
        }
        let mut bytes = vec![0; usize::from(size[0])];
        io::stdin().read_exact(&mut bytes)?;
        bytes
    } else {
        let mut input = 100u32.to_be_bytes();
        if interactive {
            io::stdin().read_exact(&mut input)?;
        }
        let json = format!(r#"{{"cents":{}}}"#, u32::from_be_bytes(input)).into_bytes();
        input.fill(0);
        json
    };
    let row = encrypt(&provider, &c, &payload).unwrap();
    payload.fill(0);
    let slot = Slot(OnceCell::new(), path);
    if let Err(error) = Tracked::new(&slot, c, id)
        .unwrap()
        .compare_exchange(None, c, row)
    {
        println!(
            "{}",
            if error == CommitError::Conflict {
                "conflict"
            } else {
                "unknown"
            }
        );
        return Ok(());
    }
    let row = &slot.0.get().unwrap().1;
    if interactive {
        writeln!(io::stdout(), "stored")?;
        io::stdout().flush()?;
        let mut command = [0; 1];
        loop {
            io::stdin().read_exact(&mut command)?;
            if command == *b"R" {
                break;
            }
            if !tracked || command != *b"Q" {
                return Err(io::ErrorKind::PermissionDenied.into());
            }
            let revision = Tracked::new(&slot, c, operation()?)
                .unwrap()
                .revision()
                .unwrap();
            writeln!(
                io::stdout(),
                "{}",
                if revision == Some(c.revision) {
                    "stored"
                } else {
                    "unknown"
                }
            )?;
            io::stdout().flush()?;
        }
    }
    if slot.lookup(id).ok().flatten().is_none() {
        return Err(io::ErrorKind::PermissionDenied.into());
    }
    let mut gate = Session::new("managed-online", scope, 0, c.revision);
    assert!(gate.begin(scope, 1, c.revision));
    read_committed(
        &provider,
        &c,
        row,
        || Ok((c, row)),
        |bytes| {
            assert!(gate.finish(scope, 1, c.revision, bytes.len().try_into().unwrap()));
            // This fixed JSON fixture is application data, never a crypto format.
            let mut out = io::stdout().lock();
            write!(
                out,
                r#"{{"scope":"{scope}","sequence":"1","revision":"{}","record":"#,
                c.revision
            )?;
            if binary {
                out.write_all(b"[")?;
                for (i, byte) in bytes.iter().enumerate() {
                    if i != 0 {
                        out.write_all(b",")?;
                    }
                    write!(out, "{byte}")?;
                }
                write!(out, r#"],"format":"{format}""#)?;
            } else {
                out.write_all(bytes)?;
            }
            out.write_all(b"}")
        },
    )
    .unwrap()
}

#[test]
fn identical_plaintext_cannot_cross_purposes() {
    let mut c = Context {
        tenant: [1; 16],
        record: [2; 16],
        purpose: 4,
        revision: 1,
        key: KeyRef {
            id: [4; 16],
            version: 1,
        },
    };
    let provider = Local::new(c.tenant, c.key, |_, _| Ok(())).unwrap();
    for purpose in 3..=6 {
        c.purpose = purpose;
        let row = encrypt(&provider, &c, b"1234").unwrap();
        for other in 3..=6 {
            let expected = Context {
                purpose: other,
                ..c
            };
            let mut released = false;
            let result = read_committed(
                &provider,
                &expected,
                &row,
                || Ok((expected, &row)),
                |_| released = true,
            );
            assert_eq!(result.is_ok(), purpose == other);
            assert_eq!(released, purpose == other);
        }
    }
}

#[test]
fn receipt_is_unique_and_scope_bound() {
    let c = Context {
        tenant: [1; 16],
        record: [2; 16],
        purpose: 4,
        revision: 1,
        key: KeyRef {
            id: [4; 16],
            version: 1,
        },
    };
    let provider = Local::new(c.tenant, c.key, |_, _| Ok(())).unwrap();
    let slot = Slot::default();
    let tracked = Tracked::new(&slot, c, OperationId::MIN).unwrap();
    assert_eq!(tracked.revision().unwrap(), None);
    tracked
        .compare_exchange(None, c, encrypt(&provider, &c, b"original").unwrap())
        .unwrap();
    let duplicate = Tracked::new(&slot, c, OperationId::MIN).unwrap();
    assert_eq!(
        duplicate.compare_exchange(None, c, encrypt(&provider, &c, b"other").unwrap()),
        Err(CommitError::Conflict)
    );
    assert_eq!(tracked.revision().unwrap(), Some(1));
    let wrong = Context { purpose: 5, ..c };
    assert!(
        Tracked::new(&slot, wrong, OperationId::MIN)
            .unwrap()
            .revision()
            .is_err()
    );
    assert_eq!(
        Tracked::new(&slot, c, OperationId::MAX)
            .unwrap()
            .revision()
            .unwrap(),
        None
    );
}
