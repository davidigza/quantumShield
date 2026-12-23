//! Single-record SQLite fixture. The Rust process retains the ephemeral provider.
#![cfg(feature = "synthetic")]
mod support;
use quantumshield_records::{
    Context, decrypt,
    synthetic::Local,
    transaction::{Change, CommitError},
};
use std::fs;
use support::{FIRST, Host};

#[test]
fn process_exit_and_competing_submissions() {
    let mut random = [0; 16];
    getrandom::fill(&mut random).unwrap();
    let dir = std::env::temp_dir().join(format!("qs-journal-{:032x}", u128::from_be_bytes(random)));
    fs::create_dir(&dir).unwrap();
    let path = dir.join("fixture.sqlite");
    let host = Host {
        path: &path,
        principal: "a",
        version: 1,
        mode: "write",
    };
    assert!(host.run("init", &[]).status.success());
    let keys = Local::new(FIRST.tenant, FIRST.key, |_, _| Ok(())).unwrap();
    Change::create(&host.tracked(1), &keys, FIRST, b"init")
        .unwrap()
        .commit()
        .unwrap();
    let after = Host {
        mode: "after",
        ..host
    };
    let other = Host {
        principal: "b",
        ..host
    };
    let verify = |ctx, data: &[u8]| {
        assert!(decrypt(&keys, &ctx, &host.read(ctx)).unwrap().as_slice() == data);
    };
    for (mode, id) in [("before", 2), ("pending", 5)] {
        let interrupted = Host { mode, ..host };
        assert!(
            Change::replace(&interrupted.tracked(id), &keys, FIRST, b"lost")
                .unwrap()
                .commit()
                == Err(CommitError::Indeterminate)
        );
        assert_eq!(host.tracked(id).revision(), Ok(None));
        verify(FIRST, b"init");
    }
    assert!(
        Change::replace(&after.tracked(3), &keys, FIRST, b"done")
            .unwrap()
            .commit()
            == Err(CommitError::Indeterminate)
    );
    assert_eq!(host.tracked(3).revision(), Ok(Some(2)));
    assert_eq!(other.tracked(3).revision(), Ok(None));
    let second = Context {
        revision: 2,
        ..FIRST
    };
    verify(second, b"done");
    // Valid precondition but a duplicate operation. Receipt failure rolls back the row.
    assert!(
        Change::replace(&host.tracked(3), &keys, second, b"dupe")
            .unwrap()
            .commit()
            == Err(CommitError::Conflict)
    );
    verify(second, b"done");
    let writer = Host {
        mode: "race",
        ..host
    };
    let race = |data: &[u8]| {
        Change::replace(&writer.tracked(4), &keys, second, data)
            .unwrap()
            .commit()
    };
    let (a, b) = std::thread::scope(|s| {
        let first = s.spawn(|| race(b"left"));
        let second = race(b"rght");
        (first.join().unwrap(), second)
    });
    let third = Context {
        revision: 3,
        ..FIRST
    };
    let winner = match (a, b) {
        (Ok(ctx), Err(CommitError::Conflict)) if ctx == third => b"left",
        (Err(CommitError::Conflict), Ok(ctx)) if ctx == third => b"rght",
        _ => panic!("expected exactly one commit"),
    };
    verify(third, winner);
    assert_eq!(host.tracked(4).revision(), Ok(Some(3)));
    assert_eq!(host.tracked(3).revision(), Ok(Some(2)));
    fs::remove_file(path).unwrap();
    fs::remove_dir(dir).unwrap();
}

// The authority holds an independently retained exact copy outside SQLite.
// This is a fixed-width test image, never a production backup format.
fn snapshot(host: Host<'_>) -> Vec<u8> {
    let output = host.run("snapshot", &[]);
    assert!(output.status.success());
    output.stdout
}

#[test]
fn restore_requires_the_committed_branch_and_complete_history() {
    use quantumshield_records::{Envelope, Error, synthetic::Operation};
    use std::cell::Cell;

    let mut random = [0; 16];
    getrandom::fill(&mut random).unwrap();
    let dir = std::env::temp_dir().join(format!("qs-restore-{:032x}", u128::from_be_bytes(random)));
    fs::create_dir(&dir).unwrap();
    let path = dir.join("primary");
    let backup = dir.join("primary.backup");
    let host = Host {
        path: &path,
        principal: "a",
        version: 1,
        mode: "write",
    };
    let copy = Host {
        path: &backup,
        ..host
    };
    let unwrappings = Cell::new(0);
    let keys = Local::new(FIRST.tenant, FIRST.key, |op, _| {
        if op == Operation::Unwrap {
            unwrappings.set(unwrappings.get() + 1);
        }
        Ok(())
    })
    .unwrap();
    assert!(host.run("init", &[]).status.success());
    Change::create(&host.tracked(1), &keys, FIRST, b"init")
        .unwrap()
        .commit()
        .unwrap();
    assert!(host.run("backup", &[]).status.success());
    let second = Change::replace(&host.tracked(2), &keys, FIRST, b"live")
        .unwrap()
        .commit()
        .unwrap();
    let trusted = snapshot(host);
    let restore = |authority: &[u8]| {
        let candidate = snapshot(copy);
        if candidate != authority || candidate[0] != 0 {
            return Err(Error::Denied);
        }
        // Open exactly the verified bytes, without re-reading mutable storage.
        let item =
            Envelope::from_columns(&candidate[13..73], &candidate[73..85], &candidate[85..105])
                .unwrap();
        decrypt(&keys, &second, &item)
    };
    assert!(matches!(restore(&trusted), Err(Error::Denied)));
    // A disconnected writer advances the old snapshot to the same revision
    // under the same operation ID. Even the receipt history now matches.
    Change::replace(&copy.tracked(2), &keys, FIRST, b"fork")
        .unwrap()
        .commit()
        .unwrap();
    let divergent = snapshot(copy);
    assert!(divergent[..13] == trusted[..13] && divergent[105..] == trusted[105..]);
    assert!(matches!(restore(&trusted), Err(Error::Denied)));
    assert_eq!(unwrappings.get(), 0);
    // Control: both the cryptographic record and its revision are valid.
    assert!(
        decrypt(&keys, &second, &copy.read(second))
            .unwrap()
            .as_slice()
            == b"fork"
    );

    assert!(host.run("backup", &[]).status.success());
    assert!(
        copy.run("lose-receipt", &1u128.to_be_bytes())
            .status
            .success()
    );
    assert!(snapshot(copy)[..105] == trusted[..105]);
    assert!(matches!(restore(&trusted), Err(Error::Denied)));
    assert_eq!(unwrappings.get(), 1);
    assert!(host.run("backup", &[]).status.success());
    assert!(restore(&trusted).unwrap().as_slice() == b"live");

    assert!(host.run("retire", &[]).status.success());
    let retired = snapshot(host);
    assert!(matches!(restore(&retired), Err(Error::Denied)));
    assert!(host.run("backup", &[]).status.success());
    assert!(matches!(restore(&retired), Err(Error::Denied)));
    assert!(
        Change::create(&copy.tracked(3), &keys, FIRST, b"oops")
            .unwrap()
            .commit()
            == Err(CommitError::Conflict)
    );
    assert_eq!(unwrappings.get(), 2);
    assert_eq!(copy.tracked(2).revision(), Ok(Some(2)));
    fs::remove_file(backup).unwrap();
    fs::remove_file(path).unwrap();
    fs::remove_dir(dir).unwrap();
}

mod rotation {
    use super::*;
    use quantumshield_records::{
        Envelope, Error, KeyRef, encrypt,
        receipt::{OperationId, RotationJournal, RotationReceipt, TrackedRotation},
    };

    const NEXT: Context = Context {
        revision: 2,
        key: KeyRef {
            version: 2,
            ..FIRST.key
        },
        ..FIRST
    };

    fn header(ctx: Context) -> Vec<u8> {
        let mut bytes = ctx.revision.to_be_bytes().to_vec();
        bytes.extend(ctx.key.version.to_be_bytes());
        bytes
    }

    fn image(ctx: Context, item: &Envelope) -> Vec<u8> {
        let mut bytes = header(ctx);
        bytes.extend(&item.wrapped);
        bytes.extend(item.nonce);
        bytes.extend(&item.ciphertext);
        assert_eq!(bytes.len(), 104);
        bytes
    }

    struct Store<'a> {
        host: Host<'a>,
        trusted: &'a Envelope,
    }

    fn query(host: Host<'_>, action: &str, data: &[u8]) -> Vec<u8> {
        let output = host.run(action, data);
        assert!(output.status.success());
        output.stdout
    }

    impl RotationJournal for Store<'_> {
        fn source(&self, expected: Context, next: Context) -> Result<(Context, Envelope), Error> {
            if self.host.principal != "a"
                || expected != FIRST
                || next != NEXT
                || query(self.host, "read", &[]) != image(FIRST, self.trusted)
            {
                return Err(Error::Denied);
            }
            Ok((FIRST, self.trusted.clone()))
        }

        fn lookup_rotation(
            &self,
            operation: OperationId,
        ) -> Result<Option<RotationReceipt>, Error> {
            let bytes = query(self.host, "rotation-lookup", &operation.get().to_be_bytes());
            if bytes.is_empty() {
                return Ok(None);
            }
            if bytes.len() != 24 {
                return Err(Error::Rejected);
            }
            let decode = |bytes: &[u8]| Context {
                revision: u64::from_be_bytes(bytes[..8].try_into().unwrap()),
                key: KeyRef {
                    version: u32::from_be_bytes(bytes[8..].try_into().unwrap()),
                    ..FIRST.key
                },
                ..FIRST
            };
            Ok(Some(RotationReceipt {
                operation,
                expected: decode(&bytes[..12]),
                committed: decode(&bytes[12..]),
            }))
        }

        fn rotate_once(
            &self,
            source: &Envelope,
            receipt: RotationReceipt,
            encrypted: Envelope,
        ) -> Result<(), CommitError> {
            let expected = receipt.expected;
            let next = receipt.committed;
            if self.host.principal != "a"
                || expected != FIRST
                || next != NEXT
                || self.trusted != source
            {
                return Err(CommitError::Denied);
            }
            let mut packet = receipt.operation.get().to_be_bytes().to_vec();
            packet.extend(image(expected, source));
            packet.extend(image(next, &encrypted));
            match (
                self.host.mode,
                self.host.run(self.host.mode, &packet).status.code(),
            ) {
                ("rotation-write", Some(0)) => Ok(()),
                (_, Some(10)) => Err(CommitError::Conflict),
                ("rotation-before", Some(20))
                | ("rotation-pending", Some(22))
                | ("rotation-after", Some(21)) => Err(CommitError::Indeterminate),
                _ => panic!("unexpected SQLite writer failure"),
            }
        }
    }

    #[test]
    fn exact_source_and_atomic_receipt_across_exits() {
        let mut random = [0; 16];
        getrandom::fill(&mut random).unwrap();
        let dir =
            std::env::temp_dir().join(format!("qs-rotation-{:032x}", u128::from_be_bytes(random)));
        fs::create_dir(&dir).unwrap();
        let path = dir.join("fixture.sqlite");
        let host = Host {
            path: &path,
            principal: "a",
            version: 1,
            mode: "rotation-write",
        };
        let old = Local::new(FIRST.tenant, FIRST.key, |_, _| Ok(())).unwrap();
        let new = Local::new(NEXT.tenant, NEXT.key, |_, _| Ok(())).unwrap();
        let trusted = encrypt(&old, &FIRST, b"bank").unwrap();
        let original = image(FIRST, &trusted);
        let alternate = image(FIRST, &encrypt(&old, &FIRST, b"swap").unwrap());
        use quantumshield_records::transaction::AtomicStore;
        let writes = Host {
            mode: "write",
            ..host
        };
        query(host, "init", &[]);
        // Retain the exact source outside SQLite before the initial tracked write.
        writes
            .tracked(10)
            .compare_exchange(None, FIRST, trusted.clone())
            .unwrap();
        let read = || query(host, "read", &[]);
        let lookup = |owner, id: u128| {
            let reopened = Store {
                host: owner,
                trusted: &trusted,
            };
            TrackedRotation::new(&reopened, FIRST, 2, OperationId::new(id).unwrap())
                .unwrap()
                .confirmed()
                .unwrap()
        };
        let store = Store {
            host,
            trusted: &trusted,
        };
        let duplicate =
            TrackedRotation::new(&store, FIRST, 2, OperationId::new(10).unwrap()).unwrap();
        let initial = snapshot(host);
        assert!(
            Change::rotate(&duplicate, &old, &new, FIRST, &trusted, 2)
                .unwrap()
                .commit()
                == Err(CommitError::Conflict)
        );
        assert!(snapshot(host) == initial);
        assert!(lookup(host, 10).is_none());
        assert_eq!(writes.tracked(10).revision(), Ok(Some(1)));
        let attempt = TrackedRotation::new(&store, FIRST, 2, OperationId::new(1).unwrap()).unwrap();
        let prepared = Change::rotate(&attempt, &old, &new, FIRST, &trusted, 2).unwrap();
        query(host, "rotation-swap", &alternate);
        assert!(prepared.commit() == Err(CommitError::Conflict));
        assert!(read() == alternate && lookup(host, 1).is_none());
        assert!(matches!(
            Change::rotate(&attempt, &old, &new, FIRST, &trusted, 2),
            Err(Error::Denied)
        ));
        query(host, "rotation-swap", &original);
        for (operation, mode) in [
            (2, "rotation-before"),
            (3, "rotation-pending"),
            (4, "rotation-after"),
        ] {
            let writer = Store {
                host: Host { mode, ..host },
                ..store
            };
            let writer =
                TrackedRotation::new(&writer, FIRST, 2, OperationId::new(operation).unwrap())
                    .unwrap();
            assert!(
                Change::rotate(&writer, &old, &new, FIRST, &trusted, 2)
                    .unwrap()
                    .commit()
                    == Err(CommitError::Indeterminate)
            );
            if mode != "rotation-after" {
                assert!(read() == original && lookup(host, operation).is_none());
            }
        }
        assert!(lookup(host, 4) == Some(NEXT));
        assert!(
            lookup(
                Host {
                    principal: "b",
                    ..host
                },
                4
            )
            .is_none()
        );
        let bytes = read();
        assert_eq!(bytes.len(), 104);
        assert!(bytes[..12] == header(NEXT));
        let rotated =
            Envelope::from_columns(&bytes[12..72], &bytes[72..84], &bytes[84..104]).unwrap();
        assert!(decrypt(&new, &NEXT, &rotated).unwrap().as_slice() == b"bank");
        assert!(decrypt(&old, &FIRST, &rotated).is_err());

        let active = Host {
            version: 2,
            ..writes
        };
        let committed = snapshot(host);
        assert!(
            Change::replace(&active.tracked(4), &new, NEXT, b"dupe")
                .unwrap()
                .commit()
                == Err(CommitError::Conflict)
        );
        assert!(snapshot(host) == committed);
        assert_eq!(active.tracked(4).revision(), Ok(None));
        // Even with a fresh ID the stale generation cannot overwrite revision two.
        let stale = Context {
            revision: 2,
            ..FIRST
        };
        assert!(
            Change::replace(&writes.tracked(5), &old, stale, b"lost")
                .unwrap()
                .commit()
                == Err(CommitError::Conflict)
        );
        assert!(snapshot(host) == committed);
        let third = Change::replace(&active.tracked(6), &new, NEXT, b"live")
            .unwrap()
            .commit()
            .unwrap();
        assert_eq!(active.tracked(6).revision(), Ok(Some(3)));
        assert!(
            decrypt(&new, &third, &active.read(third))
                .unwrap()
                .as_slice()
                == b"live"
        );
        assert!(lookup(host, 4) == Some(NEXT));
        assert_eq!(active.tracked(10).revision(), Ok(Some(1)));
        let backup = dir.join("fixture.sqlite.backup");
        query(host, "backup", &[]);
        let restored = Host {
            path: &backup,
            ..active
        };
        assert!(snapshot(restored) == snapshot(host));
        assert!(lookup(restored, 4) == Some(NEXT));
        assert_eq!(restored.tracked(6).revision(), Ok(Some(3)));
        fs::remove_file(backup).unwrap();
        fs::remove_file(path).unwrap();
        fs::remove_dir(dir).unwrap();
    }
}
