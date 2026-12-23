use quantumshield_records::{
    Context, Envelope, Error, KeyRef,
    receipt::{Journal, OperationId, Receipt, Tracked},
    transaction::CommitError,
};
use std::{
    io::Write,
    path::Path,
    process::{Command, Output, Stdio},
};

pub const FIRST: Context = Context {
    tenant: [1; 16],
    record: [2; 16],
    purpose: 3,
    revision: 1,
    key: KeyRef {
        id: [4; 16],
        version: 1,
    },
};

// Fixed tenant, record, purpose and key ID. The host pins the active key generation.
#[derive(Clone, Copy)]
pub struct Host<'a> {
    pub version: u32,
    pub path: &'a Path,
    pub principal: &'static str,
    pub mode: &'static str,
}

impl Host<'_> {
    pub fn run(&self, action: &str, data: &[u8]) -> Output {
        let mut child = Command::new("python3")
            .args(["-I", "tests/journal_peer.py"])
            .arg(self.path)
            .args([action, self.principal])
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()
            .unwrap();
        child.stdin.take().unwrap().write_all(data).unwrap();
        child.wait_with_output().unwrap()
    }

    pub fn tracked(&self, id: u128) -> Tracked<'_> {
        Tracked::new(self, FIRST, OperationId::new(id).unwrap()).unwrap()
    }

    pub fn read(&self, expected: Context) -> Envelope {
        let result = self.run("read", &[]);
        assert!(result.status.success());
        let bytes = result.stdout;
        assert_eq!(bytes.len(), 104);
        assert!(bytes[8..12] == expected.key.version.to_be_bytes());
        assert!(bytes[..8] == expected.revision.to_be_bytes());
        Envelope::from_columns(&bytes[12..72], &bytes[72..84], &bytes[84..104]).unwrap()
    }
}

impl Journal for Host<'_> {
    fn commit_once(
        &self,
        expected: Option<Context>,
        receipt: Receipt,
        item: Envelope,
    ) -> Result<(), CommitError> {
        let prior = expected.map_or(0, |c| c.revision);
        let scope = Context {
            key: KeyRef {
                version: self.version,
                ..FIRST.key
            },
            ..FIRST
        };
        if expected.is_some_and(|c| {
            c != (Context {
                revision: prior,
                ..scope
            })
        }) || receipt.committed
            != (Context {
                revision: prior.checked_add(1).ok_or(CommitError::Aborted)?,
                ..scope
            })
        {
            return Err(CommitError::Denied);
        }
        let mut packet = receipt.operation.get().to_be_bytes().to_vec();
        packet.extend(prior.to_be_bytes());
        packet.extend(expected.map_or(0, |ctx| ctx.key.version).to_be_bytes());
        packet.extend(receipt.committed.revision.to_be_bytes());
        packet.extend(receipt.committed.key.version.to_be_bytes());
        packet.extend(item.wrapped);
        packet.extend(item.nonce);
        packet.extend(item.ciphertext);
        match self.run(self.mode, &packet).status.code() {
            Some(0) => Ok(()),
            Some(10) => Err(CommitError::Conflict),
            Some(20) if self.mode == "before" => Err(CommitError::Indeterminate),
            Some(22) if self.mode == "pending" => Err(CommitError::Indeterminate),
            Some(21) if self.mode == "after" => Err(CommitError::Indeterminate),
            _ => panic!("unexpected SQLite process failure"),
        }
    }

    fn lookup(&self, operation: OperationId) -> Result<Option<Receipt>, Error> {
        let result = self.run("lookup", &operation.get().to_be_bytes());
        assert!(result.status.success());
        if result.stdout.is_empty() {
            return Ok(None);
        }
        assert_eq!(result.stdout.len(), 12);
        let revision = u64::from_be_bytes(result.stdout[..8].try_into().unwrap());
        let version = u32::from_be_bytes(result.stdout[8..].try_into().unwrap());
        Ok(Some(Receipt {
            operation,
            committed: Context {
                revision,
                key: KeyRef {
                    version,
                    ..FIRST.key
                },
                ..FIRST
            },
        }))
    }
}
