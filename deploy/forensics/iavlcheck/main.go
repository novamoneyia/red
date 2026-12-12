// iavlcheck: read-only forensic check of a Cosmos SDK application.db (IAVL v1).
//
// Opens the goleveldb with opt.ReadOnly (any write fails), and for every module store:
//   - loads the latest tree and walks it through the tree nodes (not the fast index),
//     reporting the first missing node;
//   - counts persisted nodes per version bucket and fast-index entries;
//   - checks whether node (version 1, nonce 1) exists.
// For the evm store it also compares the params key read through the tree vs the fast index.
//
// Built inside the evmos source tree so it links the exact iavl/cosmos-db versions of evmosd.
// Usage: iavlcheck <dir containing application.db> [store ...]
package main

import (
	"bytes"
	"encoding/binary"
	"fmt"
	"os"
	"sort"

	"cosmossdk.io/log"
	"cosmossdk.io/store/wrapper"
	dbm "github.com/cosmos/cosmos-db"
	"github.com/cosmos/iavl"
	"github.com/syndtr/goleveldb/leveldb/opt"
)

func nodeKey(version int64, nonce uint32) []byte {
	b := make([]byte, 13)
	b[0] = 's'
	binary.BigEndian.PutUint64(b[1:], uint64(version))
	binary.BigEndian.PutUint32(b[9:], nonce)
	return b
}

func storeNames(db dbm.DB) []string {
	var names []string
	start := []byte("s/k:")
	for {
		it, err := db.Iterator(start, []byte("s/k;"))
		if err != nil || !it.Valid() {
			if it != nil {
				it.Close()
			}
			break
		}
		k := it.Key()
		it.Close()
		rest := k[len("s/k:"):]
		i := bytes.IndexByte(rest, '/')
		if i < 0 {
			break
		}
		name := string(rest[:i])
		names = append(names, name)
		start = []byte("s/k:" + name + "0") // '0' sorts right after '/'
	}
	return names
}

func main() {
	if len(os.Args) < 2 {
		fmt.Println("usage: iavlcheck <dir> [store ...]")
		os.Exit(2)
	}
	db, err := dbm.NewGoLevelDBWithOpts("application", os.Args[1], &opt.Options{ReadOnly: true})
	if err != nil {
		panic(err)
	}
	if len(os.Args) > 3 && os.Args[2] == "evm-keys" {
		var v int64
		fmt.Sscan(os.Args[3], &v)
		pdb := dbm.NewPrefixDB(db, []byte("s/k:evm/"))
		tree := iavl.NewMutableTree(wrapper.NewDBWrapper(pdb), 0, true, log.NewNopLogger())
		if _, err := tree.Load(); err != nil {
			panic(err)
		}
		t, err := tree.GetImmutable(v)
		if err != nil {
			panic(err)
		}
		ti := iavl.NewIterator(nil, nil, true, t)
		for ; ti.Valid(); ti.Next() {
			fmt.Printf("%x\n", ti.Key())
		}
		ti.Close()
		return
	}
	if len(os.Args) > 2 && os.Args[2] == "evm-detail" {
		evmDetail(db)
		return
	}
	names := storeNames(db)
	if len(os.Args) > 2 {
		names = os.Args[2:]
	}
	sort.Strings(names)
	fmt.Println("stores:", names)

	for _, name := range names {
		pdb := dbm.NewPrefixDB(db, []byte("s/k:"+name+"/"))
		tree := iavl.NewMutableTree(wrapper.NewDBWrapper(pdb), 0, true, log.NewNopLogger())
		ver, err := tree.Load()
		if err != nil {
			fmt.Printf("[%s] LOAD ERROR: %v\n", name, err)
			continue
		}
		// nodes per version: first/last persisted version and count of version-1 nodes
		var first, last int64 = -1, -1
		v1 := 0
		it, _ := pdb.Iterator([]byte{'s'}, []byte{'t'})
		total := 0
		for ; it.Valid(); it.Next() {
			k := it.Key()
			if len(k) != 13 {
				continue
			}
			v := int64(binary.BigEndian.Uint64(k[1:9]))
			if first < 0 {
				first = v
			}
			last = v
			if v == 1 {
				v1++
			}
			total++
		}
		it.Close()
		fast := 0
		fit, _ := pdb.Iterator([]byte{'f'}, []byte{'g'})
		for ; fit.Valid(); fit.Next() {
			fast++
		}
		fit.Close()
		has11, _ := pdb.Has(nodeKey(1, 1))

		imm, err := tree.GetImmutable(ver)
		walkErr := ""
		leaves := 0
		if err != nil {
			walkErr = "GetImmutable: " + err.Error()
		} else {
			ti := iavl.NewIterator(nil, nil, true, imm)
			for ; ti.Valid(); ti.Next() {
				leaves++
			}
			if e := ti.Error(); e != nil {
				walkErr = e.Error()
			}
			ti.Close()
		}
		status := "OK"
		if walkErr != "" || leaves != fast {
			status = "MISMATCH"
		}
		fmt.Printf("[%s] %s latest=%d nodes=%d oldestNodeVer=%d newestNodeVer=%d v1nodes=%d has(1,1)=%v leavesViaTree=%d fastIndex=%d err=%q\n",
			name, status, ver, total, first, last, v1, has11, leaves, fast, walkErr)

		if name == "evm" && err == nil {
			key := []byte{3} // x/evm KeyPrefixParams
			_, viaTree, terr := imm.GetWithIndex(key)
			viaFast, _ := pdb.Get(append([]byte{'f'}, key...))
			fmt.Printf("[evm] params via tree: %d bytes err=%v | via fast index: %d bytes\n", len(viaTree), terr, len(viaFast))
		}
	}
}

// evmDetail: what the latest evm tree contains, and how the tree behaved at older
// versions (leaves reachable, params readable, first missing node).
func evmDetail(db dbm.DB) {
	pdb := dbm.NewPrefixDB(db, []byte("s/k:evm/"))
	tree := iavl.NewMutableTree(wrapper.NewDBWrapper(pdb), 0, true, log.NewNopLogger())
	latest, err := tree.Load()
	if err != nil {
		panic(err)
	}
	imm, _ := tree.GetImmutable(latest)
	fmt.Println("leaves of latest evm tree (via tree):")
	ti := iavl.NewIterator(nil, nil, true, imm)
	for ; ti.Valid(); ti.Next() {
		fmt.Printf("  key=%x value=%x\n", ti.Key(), ti.Value())
	}
	ti.Close()
	// version-1 nodes that still exist
	it, _ := pdb.Iterator(nodeKey(1, 0), nodeKey(2, 0))
	for ; it.Valid(); it.Next() {
		fmt.Printf("existing v1 node %x (%d bytes)\n", it.Key(), len(it.Value()))
	}
	it.Close()
	for _, v := range []int64{3973600, 4000000, 4100000, 4200000, 4300000, 4330000, 4336000, 4336470, 4336480, 4336481, 4336482} {
		t, err := tree.GetImmutable(v)
		if err != nil {
			fmt.Printf("v=%d GetImmutable error: %v\n", v, err)
			continue
		}
		n := 0
		ti := iavl.NewIterator(nil, nil, true, t)
		for ; ti.Valid(); ti.Next() {
			n++
		}
		ierr := ti.Error()
		ti.Close()
		_, pv, perr := t.GetWithIndex([]byte{3})
		fmt.Printf("v=%d leaves=%d iterErr=%v params=%dB paramsErr=%v hash=%x\n", v, n, ierr, len(pv), perr, t.Hash())
	}
}
