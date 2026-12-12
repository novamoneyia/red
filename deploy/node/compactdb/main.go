// compactdb: offline compaction of a goleveldb directory (a node's data/application.db).
//
// A full compaction rewrites the tables so that overwritten and deleted entries stop taking disk
// space. It never removes a live key. The node that owns the directory MUST be stopped: goleveldb
// takes a file lock, so on a running node this tool simply fails to open the database.
//
// Safety rails:
//   - the path must end in ".db" and already hold a database (CURRENT file): a typo fails and leaves
//     nothing behind, it never creates an empty database;
//   - it watches the free space of the filesystem and exits (crash-safe: LevelDB recovers from its
//     journal on the next open) if it falls under MIN_FREE_GB (default 4);
//   - it prints the directory size every 30 s;
//   - VERIFY=1 computes a SHA-256 over every key/value pair before and after the compaction and
//     fails if they differ, i.e. proves that no live entry was lost (a full scan: slow on big DBs).
//
// Build it inside the evmos source tree so that it links the same goleveldb as evmosd
// (deploy/node/evmosd-build/): cp -r compactdb <evmos>/cmd/ && go build -o compactdb ./cmd/compactdb
//
//	compactdb /root/.novamoney-cosmos-val2/data/application.db
package main

import (
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"time"

	"github.com/syndtr/goleveldb/leveldb"
	"github.com/syndtr/goleveldb/leveldb/opt"
	"github.com/syndtr/goleveldb/leveldb/util"
)

const gb = float64(1 << 30)

func dirSize(dir string) int64 {
	var n int64
	_ = filepath.WalkDir(dir, func(_ string, d fs.DirEntry, err error) error {
		if err == nil && !d.IsDir() {
			if info, e := d.Info(); e == nil {
				n += info.Size()
			}
		}
		return nil
	})
	return n
}

func freeBytes(dir string) int64 {
	var st syscall.Statfs_t
	if err := syscall.Statfs(dir, &st); err != nil {
		return -1
	}
	return int64(st.Bavail) * int64(st.Bsize)
}

// fingerprint walks the whole database in key order and returns the number of entries and a
// SHA-256 over every (key length, value length, key, value).
func fingerprint(db *leveldb.DB) (int64, string, error) {
	it := db.NewIterator(nil, nil)
	defer it.Release()
	h := sha256.New()
	var n int64
	var lens [8]byte
	for it.Next() {
		k, v := it.Key(), it.Value()
		binary.BigEndian.PutUint32(lens[:4], uint32(len(k)))
		binary.BigEndian.PutUint32(lens[4:], uint32(len(v)))
		h.Write(lens[:])
		h.Write(k)
		h.Write(v)
		n++
	}
	return n, hex.EncodeToString(h.Sum(nil)), it.Error()
}

func main() {
	if len(os.Args) != 2 || !strings.HasSuffix(os.Args[1], ".db") {
		fmt.Fprintln(os.Stderr, "usage: compactdb <directory ending in .db>")
		os.Exit(2)
	}
	dir := os.Args[1]
	// goleveldb's OpenFile creates the directory (LOCK, LOG) before it honours ErrorIfMissing, so a
	// typo would leave junk behind: require an existing database (its CURRENT file) first.
	if _, err := os.Stat(filepath.Join(dir, "CURRENT")); err != nil {
		fmt.Fprintln(os.Stderr, "not an existing LevelDB directory (no CURRENT file):", dir)
		os.Exit(1)
	}
	minFree := int64(4 * gb)
	if v, err := strconv.ParseFloat(os.Getenv("MIN_FREE_GB"), 64); err == nil && v > 0 {
		minFree = int64(v * gb)
	}
	db, err := leveldb.OpenFile(dir, &opt.Options{ErrorIfMissing: true})
	if err != nil {
		fmt.Fprintln(os.Stderr, "cannot open (is the node stopped? is the path right?):", err)
		os.Exit(1)
	}
	before := dirSize(dir)
	fmt.Printf("%s: %.2f GB, %.1f GB free on the disk\n", dir, float64(before)/gb, float64(freeBytes(dir))/gb)

	verify := os.Getenv("VERIFY") == "1"
	var nBefore int64
	var sumBefore string
	if verify {
		tv := time.Now()
		var err error
		if nBefore, sumBefore, err = fingerprint(db); err != nil {
			fmt.Fprintln(os.Stderr, "scan before failed:", err)
			os.Exit(1)
		}
		fmt.Printf("  VERIFY before: %d entries, sha256 %s (scan took %s)\n", nBefore, sumBefore[:16], time.Since(tv).Round(time.Second))
	}

	t0 := time.Now()
	done := make(chan struct{})
	go func() {
		tick := time.NewTicker(30 * time.Second)
		defer tick.Stop()
		for {
			select {
			case <-tick.C:
				free := freeBytes(dir)
				fmt.Printf("  %s  db %.2f GB  free %.1f GB\n", time.Since(t0).Round(time.Second), float64(dirSize(dir))/gb, float64(free)/gb)
				if free >= 0 && free < minFree {
					fmt.Fprintf(os.Stderr, "ABORT: free space %.1f GB < %.1f GB. Exiting; the database stays valid.\n", float64(free)/gb, float64(minFree)/gb)
					os.Exit(3)
				}
			case <-done:
				return
			}
		}
	}()

	err = db.CompactRange(util.Range{})
	close(done)
	if err != nil {
		fmt.Fprintln(os.Stderr, "compaction failed:", err)
		os.Exit(1)
	}
	if verify {
		nAfter, sumAfter, err := fingerprint(db)
		if err != nil || nAfter != nBefore || sumAfter != sumBefore {
			fmt.Fprintf(os.Stderr, "VERIFY FAILED: before %d entries %s, after %d entries %s (err=%v)\n", nBefore, sumBefore[:16], nAfter, sumAfter[:16], err)
			os.Exit(4)
		}
		fmt.Printf("  VERIFY after:  %d entries, sha256 %s  -> IDENTICAL, no live entry lost\n", nAfter, sumAfter[:16])
	}
	if err := db.Close(); err != nil {
		fmt.Fprintln(os.Stderr, "close failed:", err)
		os.Exit(1)
	}
	after := dirSize(dir)
	fmt.Printf("done in %s: %.2f GB -> %.2f GB (freed %.2f GB)\n", time.Since(t0).Round(time.Second), float64(before)/gb, float64(after)/gb, float64(before-after)/gb)
}
