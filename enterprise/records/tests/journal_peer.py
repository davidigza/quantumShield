"""One disposable SQLite process per operation. Synthetic single-record fixture."""
import os
import sqlite3
import sys
import time

path, action, principal = sys.argv[1:]
db = sqlite3.connect(path, isolation_level=None, timeout=5)
db.execute("PRAGMA synchronous=FULL")
# Fixed image: 8-byte revision, 4-byte generation, wrapped key, nonce, body.
# The same operation primary key protects both kinds of transition.
if action == "init":
    db.executescript("""
        CREATE TABLE retired (slot INTEGER PRIMARY KEY CHECK(slot=1));
        CREATE TABLE writers (pid INTEGER PRIMARY KEY);
        CREATE TABLE current_record (
            slot INTEGER PRIMARY KEY CHECK(slot=1), image BLOB NOT NULL CHECK(length(image)=104)
        );
        CREATE TABLE receipts (
            operation BLOB PRIMARY KEY NOT NULL CHECK(length(operation)=16),
            principal TEXT NOT NULL, kind INTEGER NOT NULL CHECK(kind IN (0,1)),
            transition BLOB NOT NULL CHECK(length(transition)=24)
        );
    """)
elif action == "rotation-swap":
    db.execute("UPDATE current_record SET image=?", (sys.stdin.buffer.read(),))
elif action == "backup":
    destination = sqlite3.connect(path + ".backup")
    db.backup(destination)
    destination.close()
elif action == "retire":
    db.execute("BEGIN IMMEDIATE")
    db.execute("INSERT INTO retired VALUES(1)")
    db.execute("DELETE FROM current_record")
    db.commit()
elif action == "lose-receipt":
    # Simulate incomplete recovery of historical receipts in a disposable copy.
    db.execute("DELETE FROM receipts WHERE operation=?", (sys.stdin.buffer.read(),))
elif action == "snapshot":
    # Read a coherent, bounded image of this fixed-width single-record fixture.
    db.execute("BEGIN")
    retired = db.execute("SELECT EXISTS(SELECT 1 FROM retired)").fetchone()[0]
    row = db.execute("SELECT image FROM current_record").fetchone()
    receipts = db.execute("SELECT operation,principal,kind,transition FROM receipts ORDER BY operation LIMIT 65").fetchall()
    if bool(row) == bool(retired) or len(receipts) > 64:
        raise ValueError("invalid fixture state")
    image = bytearray([retired])
    if row:
        if len(row[0]) != 104:
            raise ValueError("invalid record")
        image.extend(row[0])
    for operation, owner, kind, transition in receipts:
        if len(operation) != 16 or owner not in ("a", "b") or kind not in (0, 1) or len(transition) != 24:
            raise ValueError("invalid receipt")
        image.extend(operation + owner.encode("ascii") + bytes([kind]) + transition)
    db.commit()
    sys.stdout.buffer.write(image)
elif action == "read":
    row = db.execute("SELECT image FROM current_record").fetchone()
    if row:
        sys.stdout.buffer.write(row[0])
elif action in ("lookup", "rotation-lookup"):
    rotation = action == "rotation-lookup"
    row = db.execute("SELECT transition FROM receipts WHERE operation=? AND principal=? AND kind=?",
                     (sys.stdin.buffer.read(), principal, int(rotation))).fetchone()
    if row:
        sys.stdout.buffer.write(row[0] if rotation else row[0][12:])
else:
    rotation = action.startswith("rotation-")
    mode = action.removeprefix("rotation-")
    if mode not in ("write", "before", "after", "race", "pending"):
        raise ValueError("unexpected action")
    packet = sys.stdin.buffer.read()
    if len(packet) != 16 + (104 if rotation else 12) + 104:
        raise ValueError("unexpected fixture size")
    operation, expected, target = packet[:16], packet[16:-104], packet[-104:]
    if mode == "race":
        # Separate autocommit barrier. Neither writer starts the record transaction
        # until both processes have opened the database and received their inputs.
        db.execute("INSERT INTO writers VALUES(?)", (os.getpid(),))
        deadline = time.monotonic() + 10
        while db.execute("SELECT COUNT(*) FROM writers").fetchone()[0] != 2:
            if time.monotonic() > deadline:
                raise TimeoutError("missing second writer")
            time.sleep(0.01)
    db.execute("BEGIN IMMEDIATE")
    if rotation and principal != "a":
        db.rollback()
        sys.exit(11)
    row = db.execute("SELECT image FROM current_record WHERE slot=1").fetchone()
    current = row[0] if row else bytes(12)
    if db.execute("SELECT 1 FROM retired").fetchone() or expected != (current if rotation else current[:12]):
        db.rollback()
        sys.exit(10)
    db.execute("INSERT OR REPLACE INTO current_record VALUES(1,?)", (target,))
    if mode == "before":
        os._exit(20)  # Lose the writer between the record and receipt statements.
    try:
        db.execute("INSERT INTO receipts VALUES(?,?,?,?)",
                   (operation, principal, int(rotation), expected[:12] + target[:12]))
    except sqlite3.IntegrityError:
        db.rollback()
        sys.exit(10)
    if mode == "pending":
        os._exit(22)  # Both statements executed, transaction still open.
    db.commit()
    if mode == "after":
        os._exit(21)  # No acknowledgement reaches the caller.
db.close()
