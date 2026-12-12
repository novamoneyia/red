import sys

p = sys.argv[1]
s = open(p).read()
old = '''	if buf == nil {
		return nil, fmt.Errorf("Value missing for key %v corresponding to nodeKey %x", nk, nodeKey)
	}
'''
new = '''	if buf == nil && !isLegcyNode {
		// backport of cosmos/iavl#1007 (v1.3.2): if the node is a root reformatted by
		// pruning from (version, 1) to (version, 0), read it from (version, 0).
		nKey := GetNodeKey(nk)
		if nKey.nonce == 1 {
			nodeKey = ndb.nodeKey((&NodeKey{
				version: nKey.version,
				nonce:   0,
			}).GetKey())
			buf, err = ndb.db.Get(nodeKey)
			if err != nil {
				return nil, fmt.Errorf("can't get the reformatted node %v: %v", nk, err)
			}
		}
	}
''' + old
assert s.count(old) == 1, "anchor not found exactly once"
open(p, 'w').write(s.replace(old, new, 1))
print("patched", p)
