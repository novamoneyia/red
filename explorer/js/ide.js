/* Moved out of ide.html for a strict CSP (CN-005b). */
// ─── State ───
let editor;
let compiledContracts = {};
let selectedContract = null;
let accounts = [];
let solc = null;
let compilerLoading = false;
const RPC = window.location.protocol + '//' + window.location.hostname.replace('explorer.', 'rpc.').replace('ide.', 'rpc.');
const CHAIN_ID = 7575757;
const VERIFY_URL = window.location.protocol + '//' + window.location.hostname.replace('ide.', 'explorer.') + '/verify';
const EXPLORER_BASE = window.location.protocol + '//' + window.location.hostname.replace('ide.', 'explorer.');

// ─── Security Helpers ───
function sanitizeHex(str) {
    return String(str).replace(/[^0-9a-fA-Fx]/g, '');
}
function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

// ─── Templates ───
const TEMPLATES = {
erc20: `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.14;

contract MyToken {
    string public name;
    string public symbol;
    uint8 public decimals = 18;
    uint256 public totalSupply;
    address public owner;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    constructor(string memory _name, string memory _symbol, uint256 _initialSupply) {
        name = _name;
        symbol = _symbol;
        owner = msg.sender;
        _mint(msg.sender, _initialSupply * 10 ** decimals);
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        return _transfer(msg.sender, to, amount);
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        require(allowance[from][msg.sender] >= amount, "Insufficient allowance");
        allowance[from][msg.sender] -= amount;
        return _transfer(from, to, amount);
    }

    function _transfer(address from, address to, uint256 amount) internal returns (bool) {
        require(from != address(0), "Transfer from zero");
        require(to != address(0), "Transfer to zero");
        require(balanceOf[from] >= amount, "Insufficient balance");
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        emit Transfer(from, to, amount);
        return true;
    }

    function _mint(address to, uint256 amount) internal {
        totalSupply += amount;
        balanceOf[to] += amount;
        emit Transfer(address(0), to, amount);
    }
}`,

erc721: `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.14;

contract MyNFT {
    string public name;
    string public symbol;
    uint256 public totalSupply;
    address public owner;

    mapping(uint256 => address) public ownerOf;
    mapping(address => uint256) public balanceOf;
    mapping(uint256 => address) public getApproved;
    mapping(address => mapping(address => bool)) public isApprovedForAll;
    mapping(uint256 => string) private _tokenURIs;

    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    event Approval(address indexed owner, address indexed approved, uint256 indexed tokenId);
    event ApprovalForAll(address indexed owner, address indexed operator, bool approved);

    constructor(string memory _name, string memory _symbol) {
        name = _name;
        symbol = _symbol;
        owner = msg.sender;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    function mint(address to, string memory tokenURI) external onlyOwner returns (uint256) {
        uint256 tokenId = totalSupply + 1;
        totalSupply++;
        ownerOf[tokenId] = to;
        balanceOf[to]++;
        _tokenURIs[tokenId] = tokenURI;
        emit Transfer(address(0), to, tokenId);
        return tokenId;
    }

    function tokenURI(uint256 tokenId) external view returns (string memory) {
        require(ownerOf[tokenId] != address(0), "Token does not exist");
        return _tokenURIs[tokenId];
    }

    function transferFrom(address from, address to, uint256 tokenId) external {
        require(ownerOf[tokenId] == from, "Not token owner");
        require(
            msg.sender == from || msg.sender == getApproved[tokenId] || isApprovedForAll[from][msg.sender],
            "Not authorized"
        );
        ownerOf[tokenId] = to;
        balanceOf[from]--;
        balanceOf[to]++;
        delete getApproved[tokenId];
        emit Transfer(from, to, tokenId);
    }

    function approve(address to, uint256 tokenId) external {
        require(ownerOf[tokenId] == msg.sender, "Not token owner");
        getApproved[tokenId] = to;
        emit Approval(msg.sender, to, tokenId);
    }

    function setApprovalForAll(address operator, bool approved) external {
        isApprovedForAll[msg.sender][operator] = approved;
        emit ApprovalForAll(msg.sender, operator, approved);
    }
}`,

storage: `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.14;

contract SimpleStorage {
    uint256 private value;
    address public owner;

    event ValueChanged(uint256 newValue, address changedBy);

    constructor(uint256 _initialValue) {
        value = _initialValue;
        owner = msg.sender;
    }

    function set(uint256 _value) external {
        value = _value;
        emit ValueChanged(_value, msg.sender);
    }

    function get() external view returns (uint256) {
        return value;
    }
}`,

multisig: `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.14;

contract MultiSigWallet {
    address[] public owners;
    uint256 public required;
    uint256 public transactionCount;

    struct Transaction {
        address to;
        uint256 value;
        bytes data;
        bool executed;
        uint256 confirmations;
    }

    mapping(uint256 => Transaction) public transactions;
    mapping(uint256 => mapping(address => bool)) public confirmations;
    mapping(address => bool) public isOwner;

    event Submit(uint256 indexed txId, address indexed owner, address to, uint256 value);
    event Confirm(uint256 indexed txId, address indexed owner);
    event Execute(uint256 indexed txId);
    event Deposit(address indexed sender, uint256 value);

    modifier onlyOwner() {
        require(isOwner[msg.sender], "Not owner");
        _;
    }

    constructor(address[] memory _owners, uint256 _required) {
        require(_owners.length > 0, "Owners required");
        require(_required > 0 && _required <= _owners.length, "Invalid required");
        for (uint256 i = 0; i < _owners.length; i++) {
            require(_owners[i] != address(0), "Invalid owner");
            require(!isOwner[_owners[i]], "Duplicate owner");
            isOwner[_owners[i]] = true;
            owners.push(_owners[i]);
        }
        required = _required;
    }

    receive() external payable {
        emit Deposit(msg.sender, msg.value);
    }

    function submit(address _to, uint256 _value, bytes calldata _data) external onlyOwner returns (uint256) {
        uint256 txId = transactionCount++;
        transactions[txId] = Transaction(_to, _value, _data, false, 0);
        emit Submit(txId, msg.sender, _to, _value);
        confirm(txId);
        return txId;
    }

    function confirm(uint256 _txId) public onlyOwner {
        require(!confirmations[_txId][msg.sender], "Already confirmed");
        confirmations[_txId][msg.sender] = true;
        transactions[_txId].confirmations++;
        emit Confirm(_txId, msg.sender);
        if (transactions[_txId].confirmations >= required) {
            execute(_txId);
        }
    }

    function execute(uint256 _txId) public {
        Transaction storage txn = transactions[_txId];
        require(!txn.executed, "Already executed");
        require(txn.confirmations >= required, "Not enough confirmations");
        txn.executed = true;
        (bool ok,) = txn.to.call{value: txn.value}(txn.data);
        require(ok, "Tx failed");
        emit Execute(_txId);
    }
}`,

stablecoin: `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.14;

contract Stablecoin {
    string public name;
    string public symbol;
    uint8 public decimals = 18;
    uint256 public totalSupply;
    address public owner;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    mapping(address => bool) public minters;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    event Mint(address indexed to, uint256 amount);
    event Burn(address indexed from, uint256 amount);

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    modifier onlyMinter() {
        require(minters[msg.sender] || msg.sender == owner, "Not authorized");
        _;
    }

    constructor(string memory _name, string memory _symbol, uint256 _initialSupply) {
        name = _name;
        symbol = _symbol;
        owner = msg.sender;
        minters[msg.sender] = true;
        if (_initialSupply > 0) {
            _mint(msg.sender, _initialSupply * 10 ** decimals);
        }
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        return _transfer(msg.sender, to, amount);
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        require(allowance[from][msg.sender] >= amount, "Insufficient allowance");
        allowance[from][msg.sender] -= amount;
        return _transfer(from, to, amount);
    }

    function mint(address to, uint256 amount) external onlyMinter {
        _mint(to, amount);
    }

    function burn(uint256 amount) external {
        require(balanceOf[msg.sender] >= amount, "Insufficient balance");
        balanceOf[msg.sender] -= amount;
        totalSupply -= amount;
        emit Burn(msg.sender, amount);
        emit Transfer(msg.sender, address(0), amount);
    }

    function addMinter(address _minter) external onlyOwner {
        minters[_minter] = true;
    }

    function removeMinter(address _minter) external onlyOwner {
        minters[_minter] = false;
    }

    function _transfer(address from, address to, uint256 amount) internal returns (bool) {
        require(from != address(0) && to != address(0), "Zero address");
        require(balanceOf[from] >= amount, "Insufficient balance");
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        emit Transfer(from, to, amount);
        return true;
    }

    function _mint(address to, uint256 amount) internal {
        totalSupply += amount;
        balanceOf[to] += amount;
        emit Mint(to, amount);
        emit Transfer(address(0), to, amount);
    }
}`
};

// ─── Initialize Monaco Editor ───
require.config({ paths: { vs: '/vendor/monaco/vs' } });
require(['vs/editor/editor.main'], function () {
    // Register Solidity language
    monaco.languages.register({ id: 'solidity' });
    monaco.languages.setMonarchTokensProvider('solidity', {
        keywords: [
            'pragma', 'solidity', 'import', 'contract', 'interface', 'library', 'is',
            'function', 'modifier', 'event', 'struct', 'enum', 'mapping', 'constructor',
            'public', 'private', 'internal', 'external', 'pure', 'view', 'payable',
            'memory', 'storage', 'calldata', 'returns', 'return', 'if', 'else', 'for',
            'while', 'do', 'break', 'continue', 'require', 'revert', 'emit', 'new',
            'delete', 'true', 'false', 'this', 'super', 'msg', 'block', 'tx',
            'uint256', 'uint128', 'uint64', 'uint32', 'uint16', 'uint8', 'uint',
            'int256', 'int128', 'int64', 'int32', 'int16', 'int8', 'int',
            'address', 'bool', 'string', 'bytes', 'bytes32', 'bytes4',
            'abstract', 'virtual', 'override', 'indexed', 'anonymous',
            'constant', 'immutable', 'receive', 'fallback', 'error',
            'using', 'type', 'unchecked', 'assembly'
        ],
        tokenizer: {
            root: [
                [/\/\/.*$/, 'comment'],
                [/\/\*/, 'comment', '@comment'],
                [/"[^"]*"/, 'string'],
                [/'[^']*'/, 'string'],
                [/\b(0x[0-9a-fA-F]+)\b/, 'number.hex'],
                [/\b\d+(\.\d+)?\b/, 'number'],
                [/[a-zA-Z_]\w*/, { cases: { '@keywords': 'keyword', '@default': 'identifier' } }],
                [/[{}()\[\]]/, '@brackets'],
                [/[;,.]/, 'delimiter'],
                [/[=!<>]=?|[+\-*/%&|^~]/, 'operator'],
            ],
            comment: [
                [/[^\/*]+/, 'comment'],
                [/\*\//, 'comment', '@pop'],
                [/[\/*]/, 'comment']
            ]
        }
    });

    // Define Solidity theme
    monaco.editor.defineTheme('novamoney-dark', {
        base: 'vs-dark',
        inherit: true,
        rules: [
            { token: 'keyword', foreground: 'a855f7', fontStyle: 'bold' },
            { token: 'comment', foreground: '6a6a8a', fontStyle: 'italic' },
            { token: 'string', foreground: '2ecc71' },
            { token: 'number', foreground: 'f39c12' },
            { token: 'number.hex', foreground: 'e67e22' },
            { token: 'identifier', foreground: 'e0e0e0' },
            { token: 'delimiter', foreground: '8888aa' },
            { token: 'operator', foreground: '3498db' },
        ],
        colors: {
            'editor.background': '#0a0a0f',
            'editor.foreground': '#e0e0e0',
            'editor.lineHighlightBackground': '#12121a',
            'editorLineNumber.foreground': '#4a4a6a',
            'editorCursor.foreground': '#a855f7',
            'editor.selectionBackground': '#2a2a5e',
            'editorIndentGuide.background': '#1a1a2e',
        }
    });

    editor = monaco.editor.create(document.getElementById('editor'), {
        value: TEMPLATES.erc20,
        language: 'solidity',
        theme: 'novamoney-dark',
        fontSize: 14,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        automaticLayout: true,
        tabSize: 4,
        wordWrap: 'on',
        lineNumbers: 'on',
        renderLineHighlight: 'line',
        padding: { top: 10, bottom: 10 },
    });

    // Ctrl+S to compile
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => compile());
});

// ─── Load Solidity Compiler via Web Worker ───
let compilerWorker = null;
let compilerResolve = null;

function initCompiler() {
    compilerLoading = true;
    log('Downloading Solidity compiler (~8MB)...', 'info');

    const workerCode = `
        importScripts('${location.origin}/vendor/soljson-v0.8.39.js');  // blob: workers cannot resolve '/…'
        self.onmessage = function(e) {
            if (e.data.type === 'compile') {
                try {
                    var compile = Module.cwrap('solidity_compile', 'string', ['string', 'number', 'number']);
                    var result = compile(e.data.input, 0, 0);
                    self.postMessage({ type: 'compiled', result: result });
                } catch(err) {
                    self.postMessage({ type: 'error', message: err.message });
                }
            } else if (e.data.type === 'version') {
                try {
                    var ver = Module.cwrap('solidity_version', 'string', [])();
                    self.postMessage({ type: 'version', result: ver });
                } catch(err) {
                    self.postMessage({ type: 'error', message: err.message });
                }
            }
        };
        // Signal ready
        try {
            // Wait for Module to initialize
            function checkReady() {
                if (typeof Module !== 'undefined' && typeof Module.cwrap === 'function') {
                    var ver = Module.cwrap('solidity_version', 'string', [])();
                    self.postMessage({ type: 'ready', version: ver });
                } else if (typeof Module !== 'undefined' && Module.onRuntimeInitialized !== undefined) {
                    Module.onRuntimeInitialized = function() {
                        var ver = Module.cwrap('solidity_version', 'string', [])();
                        self.postMessage({ type: 'ready', version: ver });
                    };
                } else {
                    setTimeout(checkReady, 500);
                }
            }
            checkReady();
        } catch(err) {
            self.postMessage({ type: 'error', message: 'Init: ' + err.message });
        }
    `;

    const blob = new Blob([workerCode], { type: 'application/javascript' });
    compilerWorker = new Worker(URL.createObjectURL(blob));

    compilerWorker.onmessage = function(e) {
        const data = e.data;
        if (data.type === 'ready') {
            solc = {
                version: () => data.version,
                compile: function(input) {
                    return new Promise((resolve) => {
                        compilerResolve = resolve;
                        compilerWorker.postMessage({ type: 'compile', input: input });
                    });
                }
            };
            compilerLoading = false;
            log('Compiler ready: Solidity ' + data.version, 'success');
        } else if (data.type === 'compiled') {
            if (compilerResolve) {
                compilerResolve(data.result);
                compilerResolve = null;
            }
        } else if (data.type === 'error') {
            log('Compiler error: ' + data.message, 'error');
            if (compilerResolve) {
                compilerResolve(null);
                compilerResolve = null;
            }
        }
    };

    compilerWorker.onerror = function(e) {
        log('Worker error: ' + e.message, 'error');
        compilerLoading = false;
    };
}
initCompiler();

// ─── Console Logging ───
function log(msg, type = 'info') {
    const c = document.getElementById('console');
    const d = document.createElement('div');
    d.className = type;
    d.textContent = `[${new Date().toLocaleTimeString()}] ${msg}`;
    c.appendChild(d);
    c.scrollTop = c.scrollHeight;
}

// ─── Compile ───
async function compile() {
    if (!solc) {
        log('Compiler not ready yet. Please wait (~10s for download)...', 'warn');
        return;
    }

    const source = editor.getValue();
    if (!source.trim()) {
        log('No source code to compile', 'warn');
        return;
    }

    log('Compiling...', 'info');
    switchPanel('compile-out');
    document.getElementById('compileBtn').disabled = true;
    document.getElementById('compileBtn').textContent = 'Compiling...';

    const optimize = document.getElementById('optimize').checked;
    const evmVersion = document.getElementById('evmVersion').value;

    const input = {
        language: 'Solidity',
        sources: { 'Contract.sol': { content: source } },
        settings: {
            optimizer: { enabled: optimize, runs: 200 },
            evmVersion: evmVersion,
            outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object', 'evm.gasEstimates'] } }
        }
    };

    let output;
    try {
        const result = await solc.compile(JSON.stringify(input));
        if (!result) throw new Error('No result from compiler');
        output = JSON.parse(result);
    } catch (e) {
        log('Compilation error: ' + e.message, 'error');
        document.getElementById('compileBtn').disabled = false;
        document.getElementById('compileBtn').textContent = 'Compile';
        return;
    }
    document.getElementById('compileBtn').disabled = false;
    document.getElementById('compileBtn').textContent = 'Compile';

    // Handle errors
    if (output.errors) {
        const errors = output.errors.filter(e => e.severity === 'error');
        const warnings = output.errors.filter(e => e.severity === 'warning');

        if (errors.length > 0) {
            errors.forEach(e => log('ERROR: ' + e.formattedMessage, 'error'));
            document.getElementById('deployBtn').disabled = true;
            document.getElementById('deployBtn2').disabled = true;
            return;
        }

        if (warnings.length > 0) {
            document.getElementById('warningsSection').style.display = 'block';
            document.getElementById('warningCount').textContent = `(${warnings.length})`;
            document.getElementById('warningsList').textContent = warnings.map(w => w.formattedMessage).join('\n');
        } else {
            document.getElementById('warningsSection').style.display = 'none';
        }
    } else {
        document.getElementById('warningsSection').style.display = 'none';
    }

    // Process compiled contracts
    compiledContracts = {};
    const contracts = output.contracts?.['Contract.sol'];
    if (!contracts || Object.keys(contracts).length === 0) {
        log('No contracts found in source', 'error');
        return;
    }

    const select = document.getElementById('contractSelect');
    select.innerHTML = '';
    for (const [name, data] of Object.entries(contracts)) {
        compiledContracts[name] = {
            abi: data.abi,
            bytecode: '0x' + data.evm.bytecode.object,
            gasEstimates: data.evm.gasEstimates
        };
        const opt = document.createElement('option');
        opt.value = name;
        opt.textContent = name;
        select.appendChild(opt);
        log(`Compiled: ${name} (${data.abi.length} functions, ${Math.ceil(data.evm.bytecode.object.length/2)} bytes)`, 'success');
    }

    selectedContract = Object.keys(compiledContracts)[0];
    select.onchange = () => {
        selectedContract = select.value;
        updateConstructorInputs();
        updateABIDisplay();
    };

    updateConstructorInputs();
    updateABIDisplay();

    document.getElementById('deployBtn').disabled = false;
    document.getElementById('deployBtn2').disabled = false;

    log('Compilation successful!', 'success');
}

// ─── Update constructor inputs ───
function updateConstructorInputs() {
    const container = document.getElementById('constructorArgs');
    container.innerHTML = '';
    if (!selectedContract || !compiledContracts[selectedContract]) return;

    const abi = compiledContracts[selectedContract].abi;
    const ctor = abi.find(f => f.type === 'constructor');
    if (!ctor || !ctor.inputs || ctor.inputs.length === 0) return;

    const title = document.createElement('div');
    title.style.cssText = 'font-size:12px;color:var(--text2);margin-bottom:8px;font-weight:600;';
    title.textContent = 'Constructor Arguments:';
    container.appendChild(title);

    ctor.inputs.forEach((inp, i) => {
        const row = document.createElement('div');
        row.className = 'deploy-input';
        const label = document.createElement('label');
        label.textContent = (inp.name || 'arg' + i) + ' ';
        const typeSpan = document.createElement('span');
        typeSpan.style.cssText = 'color:var(--text2);font-size:10px';
        typeSpan.textContent = '(' + inp.type + ')';
        label.appendChild(typeSpan);
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'ctor-arg';
        input.dataset.index = i;
        input.dataset.type = inp.type;
        input.placeholder = inp.type;
        row.appendChild(label);
        row.appendChild(input);
        container.appendChild(row);
    });
}

// ─── Update ABI display ───
function updateABIDisplay() {
    if (!selectedContract || !compiledContracts[selectedContract]) return;
    document.getElementById('abiDisplay').value = JSON.stringify(compiledContracts[selectedContract].abi, null, 2);
    document.getElementById('bytecodeDisplay').value = compiledContracts[selectedContract].bytecode;
}

// ─── Wallet ───
async function connectWallet() {
    if (!window.ethereum) {
        log('MetaMask not detected. Please install MetaMask.', 'error');
        return;
    }

    try {
        accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
        const chainId = await window.ethereum.request({ method: 'eth_chainId' });
        const expectedChainId = '0x' + CHAIN_ID.toString(16);

        if (chainId !== expectedChainId) {
            try {
                await window.ethereum.request({
                    method: 'wallet_switchEthereumChain',
                    params: [{ chainId: expectedChainId }]
                });
            } catch (switchError) {
                if (switchError.code === 4902) {
                    await window.ethereum.request({
                        method: 'wallet_addEthereumChain',
                        params: [{
                            chainId: expectedChainId,
                            chainName: 'NovaMoney',
                            nativeCurrency: { name: 'NovaMoney', symbol: 'NVM', decimals: 18 },
                            rpcUrls: [RPC],
                            blockExplorerUrls: [EXPLORER_BASE]
                        }]
                    });
                } else {
                    throw switchError;
                }
            }
        }

        accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
        const addr = accounts[0];
        document.getElementById('walletInfo').textContent = addr.slice(0, 6) + '...' + addr.slice(-4);
        document.getElementById('connectBtn').textContent = 'Connected';
        document.getElementById('connectBtn').classList.add('connected');
        log('Wallet connected: ' + addr, 'success');
    } catch (e) {
        log('Wallet connection failed: ' + e.message, 'error');
    }
}

// Listen for account changes
if (window.ethereum) {
    window.ethereum.on('accountsChanged', (accs) => {
        accounts = accs;
        if (accs.length > 0) {
            document.getElementById('walletInfo').textContent = accs[0].slice(0, 6) + '...' + accs[0].slice(-4);
        } else {
            document.getElementById('walletInfo').textContent = '';
            document.getElementById('connectBtn').textContent = 'Connect Wallet';
            document.getElementById('connectBtn').classList.remove('connected');
        }
    });
}

// ─── Deploy ───
async function deploy() {
    if (!selectedContract || !compiledContracts[selectedContract]) {
        log('No compiled contract. Compile first.', 'warn');
        return;
    }

    if (!accounts || accounts.length === 0) {
        await connectWallet();
        if (!accounts || accounts.length === 0) return;
    }

    switchPanel('deploy-out');
    log('Deploying ' + selectedContract + '...', 'info');

    const contract = compiledContracts[selectedContract];
    const abi = contract.abi;
    const bytecode = contract.bytecode;

    // Encode constructor args
    let encodedArgs = '';
    const ctor = abi.find(f => f.type === 'constructor');
    if (ctor && ctor.inputs && ctor.inputs.length > 0) {
        const argInputs = document.querySelectorAll('.ctor-arg');
        const args = [];
        for (const inp of argInputs) {
            let val = inp.value.trim();
            const type = inp.dataset.type;
            if (!val) {
                log('Missing constructor argument: ' + (inp.previousElementSibling?.textContent || 'arg'), 'error');
                return;
            }
            args.push({ type, value: val });
        }
        try {
            encodedArgs = encodeConstructorArgs(ctor.inputs, args);
        } catch (e) {
            log('Error encoding args: ' + e.message, 'error');
            return;
        }
    }

    const data = bytecode + encodedArgs;
    const gasLimit = '0x' + parseInt(document.getElementById('gasLimit').value || '3000000').toString(16);
    const gasPriceGwei = document.getElementById('gasPrice').value || '20';
    const gasPriceWei = '0x' + (BigInt(gasPriceGwei) * BigInt(1e9)).toString(16);
    const valueNVM = document.getElementById('deployValue').value || '0';
    const valueWei = valueNVM === '0' ? '0x0' : '0x' + (BigInt(Math.floor(parseFloat(valueNVM) * 1e18))).toString(16);

    try {
        // Get correct nonce from node to avoid MetaMask nonce mismatch
        const currentNonce = await rpcCall('eth_getTransactionCount', [accounts[0], 'latest']);
        log('Using nonce: ' + parseInt(currentNonce, 16), 'info');

        const txHash = await window.ethereum.request({
            method: 'eth_sendTransaction',
            params: [{
                from: accounts[0],
                data: data,
                gas: gasLimit,
                gasPrice: gasPriceWei,
                value: valueWei,
                nonce: currentNonce
            }]
        });

        log('Transaction sent: ' + txHash, 'success');
        log('Waiting for confirmation...', 'info');

        // Poll for receipt
        const receipt = await waitForReceipt(txHash);

        if (receipt && receipt.contractAddress) {
            const addr = receipt.contractAddress;
            log('Contract deployed at: ' + addr, 'success');
            log('Gas used: ' + parseInt(receipt.gasUsed, 16), 'info');

            const deployResultDiv = document.getElementById('deployResult');
            deployResultDiv.innerHTML = '';
            const dCard = document.createElement('div');
            dCard.className = 'deployed-addr';
            const dTitle = document.createElement('div');
            dTitle.style.cssText = 'font-weight:600;margin-bottom:6px;color:var(--green);';
            dTitle.textContent = 'Contract Deployed!';
            const dAddr = document.createElement('div');
            const addrLink = document.createElement('a');
            addrLink.href = EXPLORER_BASE + '/address/' + sanitizeHex(addr);
            addrLink.target = '_blank';
            addrLink.textContent = sanitizeHex(addr);
            dAddr.appendChild(document.createTextNode('Address: '));
            dAddr.appendChild(addrLink);
            const dTx = document.createElement('div');
            dTx.style.cssText = 'margin-top:4px;font-size:11px;color:var(--text2);';
            const txLink = document.createElement('a');
            txLink.href = EXPLORER_BASE + '/tx/' + sanitizeHex(txHash);
            txLink.target = '_blank';
            txLink.textContent = sanitizeHex(txHash).slice(0,20) + '...';
            dTx.appendChild(document.createTextNode('Tx: '));
            dTx.appendChild(txLink);
            dCard.appendChild(dTitle);
            dCard.appendChild(dAddr);
            dCard.appendChild(dTx);
            deployResultDiv.appendChild(dCard);

            // Auto-set interact address
            document.getElementById('interactAddr').value = addr;

            // Auto-verify the contract
            autoVerify(addr, selectedContract, contract.abi);

            // Load interact panel
            loadInteractFromABI(addr, contract.abi);
        } else if (receipt && receipt.status === '0x0') {
            log('Transaction REVERTED. Check constructor arguments and value.', 'error');
        } else {
            log('Contract address not found in receipt', 'warn');
        }
    } catch (e) {
        log('Deploy failed: ' + e.message, 'error');
    }
}

// ─── Wait for receipt ───
async function waitForReceipt(txHash, retries = 60) {
    for (let i = 0; i < retries; i++) {
        try {
            const receipt = await rpcCall('eth_getTransactionReceipt', [txHash]);
            if (receipt) return receipt;
        } catch (e) {}
        await new Promise(r => setTimeout(r, 2000));
    }
    log('Timeout waiting for receipt', 'warn');
    return null;
}

// ─── RPC helper ───
async function rpcCall(method, params = []) {
    const res = await fetch(RPC, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
    });
    const json = await res.json();
    if (json.error) throw new Error(json.error.message);
    return json.result;
}

// ─── ABI Encoding helpers ───
function encodeConstructorArgs(inputs, args) {
    let encoded = '';
    for (let i = 0; i < inputs.length; i++) {
        const type = inputs[i].type;
        const val = args[i].value;
        encoded += encodeParam(type, val);
    }
    return encoded;
}

function encodeParam(type, value) {
    if (type === 'address') {
        return value.replace('0x', '').toLowerCase().padStart(64, '0');
    }
    if (type.startsWith('uint') || type.startsWith('int')) {
        const n = BigInt(value);
        if (type.startsWith('int') && n < 0n) {
            const bits = parseInt(type.replace('int', '') || '256');
            const max = (1n << BigInt(bits)) + n;
            return max.toString(16).padStart(64, 'f');
        }
        return n.toString(16).padStart(64, '0');
    }
    if (type === 'bool') {
        return (value === 'true' || value === '1' ? '1' : '0').padStart(64, '0');
    }
    if (type === 'string' || type === 'bytes') {
        const hex = stringToHex(value);
        const len = (hex.length / 2).toString(16).padStart(64, '0');
        const padded = hex.padEnd(Math.ceil(hex.length / 64) * 64, '0');
        // For dynamic types we need offset pointer, but for constructor it's direct
        // This is simplified — for complex cases use ethers.js
        const offset = (inputs_count_global * 32).toString(16).padStart(64, '0');
        return len + padded;
    }
    // Arrays and complex types — fallback to simple encoding
    return value.replace('0x', '').padStart(64, '0');
}

// Handle dynamic types in constructor
let inputs_count_global = 0;

function encodeConstructorArgs(inputs, args) {
    inputs_count_global = inputs.length;

    // Separate static and dynamic types
    const isDynamic = (type) => type === 'string' || type === 'bytes' || type.endsWith('[]');
    const hasDynamic = inputs.some((inp) => isDynamic(inp.type));

    if (!hasDynamic) {
        // All static — simple concatenation
        let encoded = '';
        for (let i = 0; i < inputs.length; i++) {
            encoded += encodeParam(inputs[i].type, args[i].value);
        }
        return encoded;
    }

    // Has dynamic types — need head/tail encoding
    let head = '';
    let tail = '';
    let tailOffset = inputs.length * 32;

    for (let i = 0; i < inputs.length; i++) {
        const type = inputs[i].type;
        const val = args[i].value;

        if (isDynamic(type)) {
            // Head = offset pointer
            head += (tailOffset + tail.length / 2).toString(16).padStart(64, '0');
            // Tail = length + data
            if (type === 'string') {
                const hexStr = stringToHex(val);
                const byteLen = hexStr.length / 2;
                tail += byteLen.toString(16).padStart(64, '0');
                tail += hexStr.padEnd(Math.ceil(hexStr.length / 64) * 64, '0');
            } else if (type.endsWith('[]')) {
                // Simple array encoding
                const items = val.split(',').map(s => s.trim());
                tail += items.length.toString(16).padStart(64, '0');
                const baseType = type.replace('[]', '');
                items.forEach(item => {
                    tail += encodeParam(baseType, item);
                });
            }
        } else {
            head += encodeParam(type, val);
        }
    }

    return head + tail;
}

function stringToHex(str) {
    let hex = '';
    for (let i = 0; i < str.length; i++) {
        hex += str.charCodeAt(i).toString(16).padStart(2, '0');
    }
    return hex;
}

function hexToString(hex) {
    let str = '';
    hex = hex.replace('0x', '');
    for (let i = 0; i < hex.length; i += 2) {
        const code = parseInt(hex.substr(i, 2), 16);
        if (code === 0) break;
        str += String.fromCharCode(code);
    }
    return str;
}

// ─── Auto Verify ───
async function autoVerify(address, contractName, abi) {
    const addr = address.toLowerCase();
    // Exactly the settings compile() used, so the server can reproduce the bytecode.
    const data = {
        address: addr,
        source: editor.getValue(),
        name: contractName,
        compiler: document.getElementById('compilerVersion').value,
        optimizer: document.getElementById('optimize').checked,
        runs: 200,
        evmVersion: document.getElementById('evmVersion').value
    };

    // Verify on the explorer: the server recompiles and compares the bytecode.
    try {
        const res = await fetch(VERIFY_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        const json = await res.json().catch(() => ({}));
        if (res.ok && json.ok) {
            log('Contract verified on the explorer (bytecode ' + (json.match === 'full' ? 'exact match' : 'match') + ').', 'success');
        } else {
            log('Verification failed: ' + (json.error || ('HTTP ' + res.status)), 'warn');
        }
    } catch (e) {
        log('Verification failed: ' + e.message, 'warn');
    }
}

// ─── Interact ───
function loadInteract() {
    const addr = document.getElementById('interactAddr').value.trim();
    if (!addr) return;

    if (selectedContract && compiledContracts[selectedContract]) {
        loadInteractFromABI(addr, compiledContracts[selectedContract].abi);
    } else {
        log('Compile a contract first or load ABI', 'warn');
    }
}

function loadInteractFromABI(address, abi) {
    const container = document.getElementById('interactFunctions');
    container.innerHTML = '';
    switchPanel('interact-out');

    // Group functions by type
    const readFns = abi.filter(f => f.type === 'function' && (f.stateMutability === 'view' || f.stateMutability === 'pure'));
    const writeFns = abi.filter(f => f.type === 'function' && f.stateMutability === 'nonpayable');
    const payableFns = abi.filter(f => f.type === 'function' && f.stateMutability === 'payable');

    function addSectionLabel(text, color) {
        const label = document.createElement('div');
        label.style.cssText = `font-size:11px;color:var(--${color});margin:8px 0 4px;font-weight:600;`;
        label.textContent = text;
        container.appendChild(label);
    }

    if (readFns.length > 0) {
        addSectionLabel('READ FUNCTIONS', 'blue');
        readFns.forEach(fn => container.appendChild(createFnCard(fn, address, 'read')));
    }
    if (writeFns.length > 0) {
        addSectionLabel('WRITE FUNCTIONS', 'orange');
        writeFns.forEach(fn => container.appendChild(createFnCard(fn, address, 'write')));
    }
    if (payableFns.length > 0) {
        addSectionLabel('PAYABLE FUNCTIONS', 'green');
        payableFns.forEach(fn => container.appendChild(createFnCard(fn, address, 'payable')));
    }

    document.getElementById('interactAddr').value = address;
    log('Loaded ' + abi.filter(f => f.type === 'function').length + ' functions for ' + address.slice(0, 10) + '...', 'info');
}

function createFnCard(fn, address, type) {
    const card = document.createElement('div');
    card.className = 'fn-card';

    const header = document.createElement('div');
    header.className = 'fn-header';
    const badge = document.createElement('span');
    badge.className = 'fn-badge ' + type;
    badge.textContent = type;
    const fnName = document.createElement('span');
    fnName.className = 'fn-name';
    fnName.textContent = fn.name;
    header.appendChild(badge);
    header.appendChild(document.createTextNode(' '));
    header.appendChild(fnName);
    card.appendChild(header);

    const body = document.createElement('div');
    body.className = 'fn-body';

    // Inputs
    (fn.inputs || []).forEach((inp, i) => {
        const row = document.createElement('div');
        row.className = 'fn-input';
        const label = document.createElement('label');
        label.textContent = (inp.name || 'arg' + i) + ' ';
        const typeSpan = document.createElement('span');
        typeSpan.style.cssText = 'font-size:10px;color:var(--text2)';
        typeSpan.textContent = inp.type;
        label.appendChild(typeSpan);
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'fn-arg-' + fn.name;
        input.dataset.index = i;
        input.dataset.type = inp.type;
        input.placeholder = inp.type;
        row.appendChild(label);
        row.appendChild(input);
        body.appendChild(row);
    });

    // Value input for payable
    if (type === 'payable') {
        const vrow = document.createElement('div');
        vrow.className = 'fn-input';
        const vlabel = document.createElement('label');
        vlabel.textContent = 'value ';
        const vspan = document.createElement('span');
        vspan.style.cssText = 'font-size:10px;color:var(--text2)';
        vspan.textContent = 'NVM';
        vlabel.appendChild(vspan);
        const vinput = document.createElement('input');
        vinput.type = 'text';
        vinput.className = 'fn-value-' + fn.name;
        vinput.placeholder = '0';
        vrow.appendChild(vlabel);
        vrow.appendChild(vinput);
        body.appendChild(vrow);
    }

    // Button row
    const btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:flex;gap:6px;align-items:center;margin-top:6px;';

    const btn = document.createElement('button');
    btn.className = `fn-btn ${type}-btn`;
    btn.textContent = type === 'read' ? 'Query' : 'Transact';
    btn.onclick = () => callFunction(fn, address, type, card);
    btnRow.appendChild(btn);

    body.appendChild(btnRow);

    // Result
    const result = document.createElement('div');
    result.className = 'fn-result';
    body.appendChild(result);

    card.appendChild(body);
    return card;
}

async function callFunction(fn, address, type, card) {
    const argInputs = card.querySelectorAll(`.fn-arg-${fn.name}`);
    const args = [];
    for (const inp of argInputs) {
        args.push({ type: inp.dataset.type, value: inp.value.trim() });
    }

    // Encode function call
    const selector = functionSelector(fn.name, fn.inputs.map(i => i.type));
    let data = selector;
    for (const arg of args) {
        data += encodeParam(arg.type, arg.value);
    }

    const resultDiv = card.querySelector('.fn-result');
    resultDiv.style.display = 'block';

    if (type === 'read') {
        try {
            const result = await rpcCall('eth_call', [{ to: address, data: '0x' + data }, 'latest']);
            const decoded = decodeResult(fn.outputs, result);
            resultDiv.textContent = decoded;
            resultDiv.style.color = 'var(--green)';
        } catch (e) {
            resultDiv.textContent = 'Error: ' + e.message;
            resultDiv.style.color = 'var(--red)';
        }
    } else {
        if (!accounts || accounts.length === 0) {
            await connectWallet();
            if (!accounts || accounts.length === 0) return;
        }

        // Get correct nonce from node
        const writeNonce = await rpcCall('eth_getTransactionCount', [accounts[0], 'latest']);
        const txParams = {
            from: accounts[0],
            to: address,
            data: '0x' + data,
            gas: '0x' + (300000).toString(16),
            gasPrice: '0x' + (BigInt(20) * BigInt(1e9)).toString(16),
            nonce: writeNonce
        };

        if (type === 'payable') {
            const valueInput = card.querySelector(`.fn-value-${fn.name}`);
            const val = valueInput ? valueInput.value : '0';
            if (val && val !== '0') {
                txParams.value = '0x' + (BigInt(Math.floor(parseFloat(val) * 1e18))).toString(16);
            }
        }

        try {
            const txHash = await window.ethereum.request({
                method: 'eth_sendTransaction',
                params: [txParams]
            });
            resultDiv.textContent = '';
            const txLinkEl = document.createElement('a');
            txLinkEl.href = EXPLORER_BASE + '/tx/' + sanitizeHex(txHash);
            txLinkEl.target = '_blank';
            txLinkEl.style.color = 'var(--green)';
            txLinkEl.textContent = sanitizeHex(txHash).slice(0,20) + '...';
            resultDiv.appendChild(document.createTextNode('Tx: '));
            resultDiv.appendChild(txLinkEl);
            resultDiv.style.color = 'var(--green)';
            log(`${fn.name}() tx: ${txHash}`, 'success');
        } catch (e) {
            resultDiv.textContent = 'Error: ' + e.message;
            resultDiv.style.color = 'var(--red)';
        }
    }
}

function functionSelector(name, types) {
    const sig = name + '(' + types.join(',') + ')';
    // Use js-sha3 library for reliable keccak256
    return keccak_256(sig).slice(0, 8);
}


// ─── Decode result ───
function decodeResult(outputs, data) {
    if (!data || data === '0x' || !outputs || outputs.length === 0) return '(empty)';
    data = data.replace('0x', '');

    const results = [];
    let offset = 0;
    for (const out of outputs) {
        const chunk = data.slice(offset, offset + 64);
        offset += 64;

        if (out.type === 'address') {
            results.push('0x' + chunk.slice(24));
        } else if (out.type === 'bool') {
            results.push(parseInt(chunk, 16) ? 'true' : 'false');
        } else if (out.type === 'string') {
            // Dynamic — read offset, then length, then data
            const strOffset = parseInt(chunk, 16) * 2;
            const strLen = parseInt(data.slice(strOffset, strOffset + 64), 16);
            const strData = data.slice(strOffset + 64, strOffset + 64 + strLen * 2);
            results.push(hexToString(strData));
        } else if (out.type.startsWith('uint') || out.type.startsWith('int')) {
            const n = BigInt('0x' + (chunk || '0'));
            results.push(n.toString());
        } else if (out.type.startsWith('bytes')) {
            results.push('0x' + chunk);
        } else {
            results.push('0x' + chunk);
        }
    }

    if (results.length === 1) return results[0];
    return outputs.map((o, i) => `${o.name || o.type}: ${results[i]}`).join('\n');
}

// ─── Panel switching ───
function switchPanel(id) {
    document.querySelectorAll('.panel-section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.panel-tab').forEach(t => t.classList.remove('active'));
    document.getElementById(id).classList.add('active');
    // Activate corresponding tab
    const tabs = document.querySelectorAll('.panel-tab');
    const panelIndex = ['compile-out', 'deploy-out', 'interact-out', 'abi-out'].indexOf(id);
    if (panelIndex >= 0 && tabs[panelIndex]) tabs[panelIndex].classList.add('active');
}

// ─── Templates ───
function loadTemplate(name) {
    if (TEMPLATES[name] && editor) {
        editor.setValue(TEMPLATES[name]);
        compiledContracts = {};
        selectedContract = null;
        document.getElementById('deployBtn').disabled = true;
        document.getElementById('deployBtn2').disabled = true;
        document.getElementById('contractSelect').innerHTML = '';
        document.getElementById('constructorArgs').innerHTML = '';
        document.getElementById('abiDisplay').value = '';
        document.getElementById('bytecodeDisplay').value = '';
        log('Template loaded: ' + name, 'info');
    }
}

// ─── Copy helpers ───
function copyABI() {
    const text = document.getElementById('abiDisplay').value;
    navigator.clipboard.writeText(text).then(() => log('ABI copied!', 'success'));
}
function copyBytecode() {
    const text = document.getElementById('bytecodeDisplay').value;
    navigator.clipboard.writeText(text).then(() => log('Bytecode copied!', 'success'));
}
