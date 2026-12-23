//! Single-use, host-authorized read policy. No channel or identity verification here.
#![forbid(unsafe_code)]
#[cfg(target_arch = "wasm32")]
use wasm_bindgen::prelude::*;

const MAX: u32 = 1 << 20;

// A scope is an opaque reference to one trusted tenant, principal, record,
// purpose and authorization generation. Never resolve it from a stored row.
fn valid(scope: &str) -> bool {
    scope.len() == 32
        && scope
            .bytes()
            .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
        && scope.bytes().any(|b| b != b'0')
}

#[cfg_attr(target_arch = "wasm32", wasm_bindgen)]
pub struct Session {
    scope: String,
    last: u64,
    floor: u64,
    pending: Option<(u64, u64)>,
}

#[cfg_attr(target_arch = "wasm32", wasm_bindgen)]
impl Session {
    /// Use trusted server state for the last consumed sequence and minimum revision.
    #[cfg_attr(target_arch = "wasm32", wasm_bindgen(constructor))]
    pub fn new(profile: &str, scope: &str, last: u64, floor: u64) -> Self {
        Self {
            scope: if profile == "managed-online" && valid(scope) && floor > 0 {
                scope.into()
            } else {
                String::new()
            },
            last,
            floor,
            pending: None,
        }
    }

    /// The host must authenticate the channel and authorize this snapshot first.
    pub fn begin(&mut self, scope: &str, sequence: u64, revision: u64) -> bool {
        if self.pending.is_some()
            || self.scope.is_empty()
            || self.scope != scope
            || revision == 0
            || revision < self.floor
            || sequence <= self.last
        {
            return false;
        }
        self.last = sequence;
        self.floor = revision;
        self.pending = Some((sequence, revision));
        true
    }

    /// Consume every attempted delivery, including failure. The caller must
    /// recheck the authority before release and serialize this with revocation.
    pub fn finish(&mut self, scope: &str, sequence: u64, revision: u64, size: u32) -> bool {
        self.pending.take() == Some((sequence, revision))
            && self.scope == scope
            && (1..=MAX).contains(&size)
    }

    pub fn cancel(&mut self) {
        self.pending = None;
    }

    pub fn revoke(&mut self) {
        self.cancel();
        self.scope.clear();
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const A: &str = "0123456789abcdef0123456789abcdef";
    const B: &str = "1123456789abcdef0123456789abcdef";

    #[test]
    fn only_managed_reads_with_trusted_checkpoints() {
        for profile in ["", "offline", "device-offline", "managed-online "] {
            assert!(!Session::new(profile, A, 0, 1).begin(A, 1, 1));
        }
        assert!(!Session::new("managed-online", A, 0, 0).begin(A, 1, 1));
        let mut resumed = Session::new("managed-online", A, 8, 42);
        assert!(!resumed.begin(A, 8, 42));
        assert!(!resumed.begin(A, 9, 41));
        assert!(resumed.begin(A, 9, 42));
        assert!(resumed.finish(A, 9, 42, 4));
    }

    #[test]
    fn rejects_invalid_scopes_and_replay() {
        for s in [
            "",
            "bad",
            "00000000000000000000000000000000",
            "0123456789abcdef0123456789abcdeF",
        ] {
            assert!(!Session::new("managed-online", s, 0, 1).begin(s, 1, 1));
        }
        let mut session = Session::new("managed-online", A, 7, 1);
        assert!(!session.begin(B, 8, 1));
        assert!(!session.begin(A, 7, 1));
        assert!(!session.begin(A, 8, 0));
        assert!(session.begin(A, 8, u64::MAX));
        assert!(!session.begin(A, 9, 1));
        assert!(session.finish(A, 8, u64::MAX, MAX));
        assert!(!session.finish(A, 8, u64::MAX, MAX));
        assert!(!session.begin(A, 8, u64::MAX));
        assert!(!session.begin(A, 9, 1));
        assert!(session.begin(A, u64::MAX, u64::MAX));
        session.cancel();
        assert!(!session.begin(A, u64::MAX, 1));
    }

    #[test]
    fn failures_consume_pending_and_revocation_is_final() {
        for (scope, seq, rev, n) in [
            (B, 1, 1, 1),
            (A, 2, 1, 1),
            (A, 1, 2, 1),
            (A, 1, 1, 0),
            (A, 1, 1, MAX + 1),
        ] {
            let mut session = Session::new("managed-online", A, 0, 1);
            assert!(session.begin(A, 1, 1));
            assert!(!session.finish(scope, seq, rev, n));
            assert!(!session.finish(A, 1, 1, 1));
            assert!(!session.begin(A, 1, 1));
            assert!(session.begin(A, 2, 1));
            session.revoke();
            assert!(!session.finish(A, 2, 1, 1));
            assert!(!session.begin(A, 3, 1));
        }
    }
}
