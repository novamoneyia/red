// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

// Self-contained ERC-20 stablecoin with role-based access control, pausable
// transfers, blacklisting, and two-step admin transfer. Designed to compile
// in the NovaMoney IDE (solc.js, no imports). For production: deploy with a
// Gnosis-Safe-style multisig as DEFAULT_ADMIN_ROLE — see SimpleMultisig.sol.
contract SecureStablecoin {
    // ---------- ERC-20 metadata ----------
    string public name;
    string public symbol;
    uint8  public constant decimals = 18;
    uint256 public totalSupply;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    // ---------- Access control ----------
    bytes32 public constant DEFAULT_ADMIN_ROLE = 0x00;
    bytes32 public constant MINTER_ROLE      = keccak256("MINTER_ROLE");
    bytes32 public constant PAUSER_ROLE      = keccak256("PAUSER_ROLE");
    bytes32 public constant BLACKLISTER_ROLE = keccak256("BLACKLISTER_ROLE");

    mapping(bytes32 => mapping(address => bool)) private _roles;

    event RoleGranted(bytes32 indexed role, address indexed account, address indexed sender);
    event RoleRevoked(bytes32 indexed role, address indexed account, address indexed sender);

    modifier onlyRole(bytes32 role) {
        require(_roles[role][msg.sender], "AccessControl: missing role");
        _;
    }

    function hasRole(bytes32 role, address account) public view returns (bool) {
        return _roles[role][account];
    }

    function grantRole(bytes32 role, address account) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _grantRole(role, account);
    }

    function revokeRole(bytes32 role, address account) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _revokeRole(role, account);
    }

    function renounceRole(bytes32 role) external {
        _revokeRole(role, msg.sender);
    }

    function _grantRole(bytes32 role, address account) internal {
        if (!_roles[role][account]) {
            _roles[role][account] = true;
            emit RoleGranted(role, account, msg.sender);
        }
    }

    function _revokeRole(bytes32 role, address account) internal {
        if (_roles[role][account]) {
            _roles[role][account] = false;
            emit RoleRevoked(role, account, msg.sender);
        }
    }

    // ---------- Two-step admin handover ----------
    // Prevents accidentally setting admin to a wrong / dead address.
    // Pattern: current admin proposes, new admin must accept. The proposer is
    // auto-revoked on accept so there is exactly one admin at any time (matches
    // OpenZeppelin Ownable2Step semantics, adapted for AccessControl).
    address public pendingAdmin;
    address private _proposingAdmin;
    event AdminTransferStarted(address indexed currentAdmin, address indexed pendingAdmin);
    event AdminTransferred(address indexed previousAdmin, address indexed newAdmin);

    function transferAdmin(address newAdmin) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(newAdmin != address(0), "zero admin");
        // Self-handover would grant then revoke the same address on accept,
        // leaving the contract without an admin.
        require(newAdmin != msg.sender, "self transfer");
        pendingAdmin = newAdmin;
        _proposingAdmin = msg.sender;
        emit AdminTransferStarted(msg.sender, newAdmin);
    }

    function acceptAdmin() external {
        require(msg.sender == pendingAdmin, "not pending admin");
        address previous = _proposingAdmin;
        // A proposal dies with its proposer's authority: if the proposer was
        // revoked (or renounced) after proposing, the handover is void.
        require(_roles[DEFAULT_ADMIN_ROLE][previous], "proposer no longer admin");
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _revokeRole(DEFAULT_ADMIN_ROLE, previous);
        emit AdminTransferred(previous, msg.sender);
        pendingAdmin = address(0);
        _proposingAdmin = address(0);
    }

    // ---------- Pausable ----------
    bool public paused;
    event Paused(address account);
    event Unpaused(address account);

    modifier whenNotPaused() {
        require(!paused, "paused");
        _;
    }

    function pause() external onlyRole(PAUSER_ROLE) {
        paused = true;
        emit Paused(msg.sender);
    }

    function unpause() external onlyRole(PAUSER_ROLE) {
        paused = false;
        emit Unpaused(msg.sender);
    }

    // ---------- Blacklist ----------
    // Controversial but standard for fiat-backed stablecoins (compliance / sanctions).
    // If you don't need it, remove the role + this section.
    mapping(address => bool) public blacklisted;
    event Blacklisted(address indexed account);
    event UnBlacklisted(address indexed account);

    function blacklist(address account) external onlyRole(BLACKLISTER_ROLE) {
        blacklisted[account] = true;
        emit Blacklisted(account);
    }

    function unBlacklist(address account) external onlyRole(BLACKLISTER_ROLE) {
        blacklisted[account] = false;
        emit UnBlacklisted(account);
    }

    // ---------- Constructor ----------
    constructor(string memory _name, string memory _symbol, address admin) {
        require(admin != address(0), "zero admin");
        name = _name;
        symbol = _symbol;
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(MINTER_ROLE,      admin);
        _grantRole(PAUSER_ROLE,      admin);
        _grantRole(BLACKLISTER_ROLE, admin);
    }

    // ---------- ERC-20 core ----------
    function transfer(address to, uint256 amount) external whenNotPaused returns (bool) {
        _transfer(msg.sender, to, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external whenNotPaused returns (bool) {
        require(!blacklisted[msg.sender], "blacklisted");  // spender, not just from/to
        uint256 a = allowance[from][msg.sender];
        require(a >= amount, "insufficient allowance");
        if (a != type(uint256).max) {
            allowance[from][msg.sender] = a - amount;
            emit Approval(from, msg.sender, a - amount);
        }
        _transfer(from, to, amount);
        return true;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function _transfer(address from, address to, uint256 amount) internal {
        require(to != address(0), "transfer to zero");
        require(!blacklisted[from] && !blacklisted[to], "blacklisted");
        uint256 fb = balanceOf[from];
        require(fb >= amount, "insufficient balance");
        unchecked { balanceOf[from] = fb - amount; }
        balanceOf[to] += amount;
        emit Transfer(from, to, amount);
    }

    // ---------- Mint / Burn ----------
    function mint(address to, uint256 amount) external whenNotPaused onlyRole(MINTER_ROLE) {
        require(to != address(0), "mint to zero");
        require(!blacklisted[to], "blacklisted");
        totalSupply += amount;
        balanceOf[to] += amount;
        emit Transfer(address(0), to, amount);
    }

    function burn(uint256 amount) external whenNotPaused {
        require(!blacklisted[msg.sender], "blacklisted");
        uint256 fb = balanceOf[msg.sender];
        require(fb >= amount, "insufficient balance");
        unchecked { balanceOf[msg.sender] = fb - amount; }
        totalSupply -= amount;
        emit Transfer(msg.sender, address(0), amount);
    }

    function burnFrom(address from, uint256 amount) external whenNotPaused {
        require(!blacklisted[msg.sender] && !blacklisted[from], "blacklisted");
        uint256 a = allowance[from][msg.sender];
        require(a >= amount, "insufficient allowance");
        if (a != type(uint256).max) {
            allowance[from][msg.sender] = a - amount;
            emit Approval(from, msg.sender, a - amount);
        }
        uint256 fb = balanceOf[from];
        require(fb >= amount, "insufficient balance");
        unchecked { balanceOf[from] = fb - amount; }
        totalSupply -= amount;
        emit Transfer(from, address(0), amount);
    }
}
