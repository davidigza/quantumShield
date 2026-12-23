//! Private one-request pipes only. A parent owns the ephemeral wrapping key.
//! Each child is a new application with a pinned client and a fresh DB connection.
#![forbid(unsafe_code)]
mod support;

use quantumshield_records::{
    DataKey, Error, KeyProvider, decrypt,
    kms::{Client, Pinned, Reply},
    synthetic::Local,
    transaction::{Change, CommitError},
};
use std::{
    env, fs,
    io::{IsTerminal, Read, Write, stdin, stdout},
    path::Path,
    process::{Command, Stdio},
};
use support::{FIRST, Host};
use zeroize::Zeroizing;

const RESOURCE: &[u8] = b"synthetic/restart/1";

struct Pipe;
impl Pipe {
    fn request(
        resource: &str,
        binding: &[u8],
        payload: &[u8],
        size: usize,
    ) -> Result<Reply, Error> {
        let mut output = stdout().lock();
        for field in [resource.as_bytes(), binding, payload] {
            output.write_all(field).unwrap();
        }
        output.flush().unwrap();
        let mut input = stdin().lock();
        let mut status = [0];
        input
            .read_exact(&mut status)
            .map_err(|_| Error::Unavailable)?;
        match status[0] {
            0 => (),
            1 => return Err(Error::Denied),
            _ => return Err(Error::Rejected),
        }
        let mut name = vec![0; RESOURCE.len()];
        let mut bytes = Zeroizing::new(vec![0; size]);
        input
            .read_exact(&mut name)
            .map_err(|_| Error::Unavailable)?;
        input
            .read_exact(&mut bytes)
            .map_err(|_| Error::Unavailable)?;
        Ok(Reply {
            resource: String::from_utf8(name).unwrap(),
            bytes,
        })
    }
}
impl Client for Pipe {
    fn wrap(&self, resource: &str, binding: &[u8], key: &[u8; 32]) -> Result<Reply, Error> {
        Self::request(resource, binding, key, 60)
    }
    fn unwrap(&self, resource: &str, binding: &[u8], wrapped: &[u8]) -> Result<Reply, Error> {
        Self::request(resource, binding, wrapped, 32)
    }
}

fn application(path: &Path, action: &str) {
    let store = Host {
        path,
        principal: "a",
        version: 1,
        mode: "after",
    };
    let provider =
        Pinned::new(Pipe, FIRST.tenant, FIRST.key, "synthetic/restart/1".into()).unwrap();
    let tracked = store.tracked(1);
    if action == "create" {
        // Simulate the storage process exiting after commit but before acknowledgement.
        let result = Change::create(&tracked, &provider, FIRST, b"data")
            .unwrap()
            .commit();
        assert!(result == Err(CommitError::Indeterminate));
        return;
    }
    assert_eq!(tracked.revision(), Ok(Some(1)));
    let item = store.read(FIRST);
    match (action, decrypt(&provider, &FIRST, &item)) {
        ("read", Ok(clear)) => assert!(clear.as_slice() == b"data"),
        ("denied", Err(Error::Denied))
        | ("offline", Err(Error::Unavailable))
        | ("replaced", Err(Error::Rejected)) => (),
        _ => panic!("unexpected recovery outcome"),
    }
}

fn launch(path: &Path, service: &dyn KeyProvider, action: &str) {
    let mut child = Command::new(env::current_exe().unwrap())
        .arg("--fixture-child")
        .arg(path)
        .arg(action)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()
        .unwrap();
    let mut request = child.stdout.take().unwrap();
    let mut response = child.stdin.take().unwrap();
    response.write_all(b"start").unwrap();
    let mut resource = vec![0; RESOURCE.len()];
    let mut binding = vec![0; FIRST.binding().len()];
    request.read_exact(&mut resource).unwrap();
    request.read_exact(&mut binding).unwrap();
    assert!(resource == RESOURCE && binding == FIRST.binding());

    let result = if action == "create" {
        let mut bytes = Zeroizing::new([0; 32]);
        request.read_exact(&mut *bytes).unwrap();
        service
            .wrap(&FIRST, &DataKey::from_provider(bytes))
            .map(Zeroizing::new)
    } else {
        let mut wrapped = [0; 60];
        request.read_exact(&mut wrapped).unwrap();
        if action == "offline" {
            Err(Error::Unavailable)
        } else {
            service
                .unwrap(&FIRST, &wrapped)
                .map(|key| Zeroizing::new(key.as_bytes().to_vec()))
        }
    };
    match result {
        Ok(bytes) => {
            response.write_all(&[0]).unwrap();
            response.write_all(RESOURCE).unwrap();
            response.write_all(&bytes).unwrap();
        }
        Err(Error::Denied) => response.write_all(&[1]).unwrap(),
        Err(Error::Rejected) => response.write_all(&[2]).unwrap(),
        Err(Error::Unavailable) => (),
        _ => panic!("unexpected key service error"),
    }
    drop(response);
    assert_eq!(request.read(&mut [0]).unwrap(), 0, "unexpected retry");
    assert!(child.wait().unwrap().success());
}

fn main() {
    let mut args = env::args_os().skip(1);
    if args.next().is_some_and(|arg| arg == "--fixture-child") {
        assert!(!stdin().is_terminal() && !stdout().is_terminal());
        let mut marker = [0; 5];
        stdin().read_exact(&mut marker).unwrap();
        assert!(marker == *b"start");
        application(
            Path::new(&args.next().unwrap()),
            args.next().unwrap().to_str().unwrap(),
        );
        return;
    }
    let mut random = [0; 16];
    getrandom::fill(&mut random).unwrap();
    let dir = env::temp_dir().join(format!("qs-restart-{:032x}", u128::from_be_bytes(random)));
    fs::create_dir(&dir).unwrap();
    let path = dir.join("fixture.sqlite");
    let store = Host {
        path: &path,
        principal: "a",
        version: 1,
        mode: "write",
    };
    assert!(store.run("init", &[]).status.success());
    let revoked = std::cell::Cell::new(false);
    let service = Local::new(FIRST.tenant, FIRST.key, |_, _| {
        if revoked.get() {
            Err(Error::Denied)
        } else {
            Ok(())
        }
    })
    .unwrap();
    launch(&path, &service, "create");
    launch(&path, &service, "read");
    revoked.set(true);
    launch(&path, &service, "denied");
    revoked.set(false);
    launch(&path, &service, "offline");
    launch(&path, &service, "read");
    drop(service);
    let replacement = Local::new(FIRST.tenant, FIRST.key, |_, _| Ok(())).unwrap();
    launch(&path, &replacement, "replaced");
    fs::remove_file(path).unwrap();
    fs::remove_dir(dir).unwrap();
    println!("Synthetic application restart and key service continuity passed");
}
