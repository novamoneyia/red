# compactdb

Offline full compaction of a goleveldb directory (e.g. a validator's `application.db`).
Build it inside the evmos tree so it links the same goleveldb as `evmosd`.

    compactdb <dir ending in .db>        # node MUST be stopped (file lock)
    VERIFY=1 compactdb <dir>             # sha256 over every key/value before and after; exit 4 if different
    MIN_FREE_GB=4                        # abort (exit 3) if free disk falls below this

Safety: requires `CURRENT` in the dir (never creates a DB), takes the LevelDB lock, drops only obsolete versions.

Benchmark: 1.67 GB copy -> identical fingerprint, ~26 s, freed 0.11 GB.
val2 run 2026-12-10 (second, completed): 400042679 entries, sha256 f01bb0606fd854de identical before/after; 19.75 GB -> 19.58 GB (freed 0.18 GB) in 15m4s; chain halted ~22 min.
Run it as a detached `systemd-run` unit and do not stop it early; with 2 validators the chain is halted meanwhile.
