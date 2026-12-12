// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

// Minimal M-of-N multisig. Owners propose transactions, other owners confirm,
// and once `threshold` confirmations are reached anyone can execute the call.
//
// EDUCATIONAL CODE — for production use Gnosis Safe (audited, battle-tested,
// has UI + recovery flows). This contract is intentionally simple so you can
// read it end-to-end before deploying.
contract SimpleMultisig {
    address[] public owners;
    mapping(address => bool) public isOwner;
    uint256 public threshold;

    struct Tx {
        address to;
        uint256 value;
        bytes   data;
        bool    executed;
        uint256 confirmations;
    }

    Tx[] public txs;
    mapping(uint256 => mapping(address => bool)) public confirmed;

    event Deposit(address indexed sender, uint256 amount);
    event Submitted(uint256 indexed txId, address indexed proposer, address to, uint256 value);
    event Confirmed(uint256 indexed txId, address indexed owner);
    event Revoked(uint256 indexed txId, address indexed owner);
    event Executed(uint256 indexed txId);

    modifier onlyOwner() {
        require(isOwner[msg.sender], "not owner");
        _;
    }

    modifier exists(uint256 txId) {
        require(txId < txs.length, "no such tx");
        _;
    }

    modifier notExecuted(uint256 txId) {
        require(!txs[txId].executed, "already executed");
        _;
    }

    constructor(address[] memory _owners, uint256 _threshold) {
        require(_owners.length > 0, "no owners");
        require(_threshold > 0 && _threshold <= _owners.length, "bad threshold");
        for (uint256 i = 0; i < _owners.length; i++) {
            address o = _owners[i];
            require(o != address(0), "zero owner");
            require(!isOwner[o], "duplicate owner");
            isOwner[o] = true;
            owners.push(o);
        }
        threshold = _threshold;
    }

    receive() external payable {
        if (msg.value > 0) emit Deposit(msg.sender, msg.value);
    }

    function submit(address to, uint256 value, bytes calldata data)
        external onlyOwner returns (uint256 txId)
    {
        txId = txs.length;
        txs.push(Tx({to: to, value: value, data: data, executed: false, confirmations: 0}));
        emit Submitted(txId, msg.sender, to, value);
        _confirm(txId);
    }

    function confirm(uint256 txId) external onlyOwner exists(txId) notExecuted(txId) {
        _confirm(txId);
    }

    function _confirm(uint256 txId) internal {
        require(!confirmed[txId][msg.sender], "already confirmed");
        confirmed[txId][msg.sender] = true;
        txs[txId].confirmations += 1;
        emit Confirmed(txId, msg.sender);
    }

    function revokeConfirmation(uint256 txId)
        external onlyOwner exists(txId) notExecuted(txId)
    {
        require(confirmed[txId][msg.sender], "not confirmed");
        confirmed[txId][msg.sender] = false;
        txs[txId].confirmations -= 1;
        emit Revoked(txId, msg.sender);
    }

    function execute(uint256 txId) external exists(txId) notExecuted(txId) {
        Tx storage t = txs[txId];
        require(t.confirmations >= threshold, "not enough confirmations");
        t.executed = true;
        (bool ok, ) = t.to.call{value: t.value}(t.data);
        require(ok, "call failed");
        emit Executed(txId);
    }

    // ---------- Views ----------
    function ownersCount() external view returns (uint256) {
        return owners.length;
    }

    function txCount() external view returns (uint256) {
        return txs.length;
    }

    function getTx(uint256 txId) external view returns (
        address to, uint256 value, bytes memory data, bool executed, uint256 confirmations
    ) {
        Tx storage t = txs[txId];
        return (t.to, t.value, t.data, t.executed, t.confirmations);
    }
}
