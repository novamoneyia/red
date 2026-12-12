> **Nota de migracion (junio 2026):** la red NovaMoney en produccion ya no corre la implementacion Rust descrita en este documento. El testnet vivo corre sobre **Cosmos SDK + CometBFT con modulo EVM (evmosd)**: bloques ~3s, finalidad BFT instantanea, staking/jail/slashing reales, state-sync. Chain ID `7575757` y JSON-RPC `:8545` se mantienen. Este documento se conserva como referencia de la implementacion Rust original.

# NovaMoney Smart Contract IDE — User Guide

## Overview

The NovaMoney Smart Contract IDE is a browser-based development environment for writing, compiling, deploying, and interacting with Solidity smart contracts on the NovaMoney blockchain.

**URL:** [https://ide.testnet.novamoney.io](https://ide.testnet.novamoney.io)

No installation required. Works directly in your browser with MetaMask.

---

## Requirements

- **Browser:** Chrome, Firefox, Brave, or Edge (modern version)
- **Wallet:** MetaMask extension installed
- **NVM Balance:** Sufficient NVM tokens to pay gas fees for deployment and transactions

### NovaMoney Network Configuration (MetaMask)

| Field | Value |
|-------|-------|
| Network Name | NovaMoney |
| RPC URL | https://rpc.testnet.novamoney.io |
| Chain ID | 7575757 |
| Currency Symbol | NVM |
| Block Explorer | https://explorer.testnet.novamoney.io |

> The IDE will automatically prompt you to add the NovaMoney network if it's not configured.

---

## Interface Layout

```
+------------------------------------------+------------------+
|              HEADER                       |  Connect Wallet  |
+------------------------------------------+------------------+
|  TOOLBAR: Compiler | EVM | Optimize | Compile | Deploy      |
|  TEMPLATES: ERC-20 | ERC-721 | Storage | MultiSig | Stable  |
+------------------------------------------+------------------+
|                              |  Output  | Deploy | Interact | ABI |
|                              |-----------------------------------|
|       CODE EDITOR            |                                   |
|       (Monaco Editor)        |         RIGHT PANEL               |
|                              |    (context-dependent content)    |
|                              |                                   |
+------------------------------+-----------------------------------+
```

### Left Panel — Code Editor
- Full Solidity syntax highlighting
- Auto-completion and bracket matching
- Line numbers and error indicators
- **Ctrl+S** shortcut to compile

### Right Panel — 4 Tabs
1. **Output** — Compilation logs, errors, and warnings
2. **Deploy** — Contract selection, constructor args, gas settings
3. **Interact** — Read and write functions of deployed contracts
4. **ABI** — Generated ABI and bytecode with copy buttons

---

## Step-by-Step Guide

### 1. Connect Your Wallet

1. Click **Connect Wallet** (top right)
2. MetaMask will prompt you to connect
3. If NovaMoney network is not added, accept the prompt to add it
4. Your address will appear in the header when connected

### 2. Write or Load a Contract

**Option A — Write from scratch:**
Type your Solidity code directly in the editor.

**Option B — Use a template:**
Click one of the template buttons:

| Template | Description |
|----------|-------------|
| **ERC-20 Token** | Standard fungible token with name, symbol, mint |
| **ERC-721 NFT** | Non-fungible token with mint and tokenURI |
| **Simple Storage** | Basic get/set value contract |
| **MultiSig Wallet** | Multi-signature wallet with confirmations |
| **Stablecoin** | ERC-20 with mint, burn, and minter roles |

### 3. Configure Compiler

| Setting | Options | Recommended |
|---------|---------|-------------|
| Compiler | v0.8.39 | v0.8.39 |
| EVM Version | Shanghai, Paris, London | **Shanghai** (maximum supported; Cancun/Prague/Osaka opcodes such as `MCOPY`/`TSTORE` fail with "invalid opcode") |
| Optimize | Checkbox | Enabled (reduces gas) |

### 4. Compile

1. Click **Compile** (or press **Ctrl+S**)
2. Wait for compilation (~1-3 seconds)
3. Check the **Output** tab for results:
   - **Green messages** = success
   - **Red messages** = errors (fix your code)
   - **Yellow section** = warnings (usually safe to ignore)
4. On success, the **Deploy** button becomes active

### 5. Deploy

1. Go to the **Deploy** tab
2. Select the contract (if your file has multiple contracts)
3. Fill in **Constructor Arguments** (if any):
   - String arguments: enter text directly (e.g., `MyToken`)
   - Number arguments: enter the value (e.g., `1000000`)
   - Address arguments: enter full address (e.g., `0x1234...`)
4. Set **Value** to `0` (unless constructor is payable)
5. Adjust **Gas Settings** if needed:
   - Gas Limit: `3000000` (default, sufficient for most contracts)
   - Gas Price: `20` Gwei (default)
6. Click **Deploy Contract**
7. Confirm the transaction in MetaMask
8. Wait for block confirmation (~4 seconds)
9. The contract address will appear in green

> **Important:** After deployment, the contract is automatically verified on the NovaMoney Explorer. Anyone can view the source code.

### 6. Interact with Functions

After deployment, the **Interact** tab loads automatically with all contract functions.

#### Loading an Existing Contract
1. Go to **Interact** tab
2. Paste the contract address
3. Make sure the contract ABI is loaded (compile the same source code first)
4. Click **Load**

#### Function Types

| Badge | Color | Description | Action |
|-------|-------|-------------|--------|
| **READ** | Blue | View functions (free, no gas) | Click **Query** |
| **WRITE** | Orange | State-changing functions (requires gas) | Click **Transact** |
| **PAYABLE** | Green | Accepts NVM with the call | Click **Transact** + set Value |

#### Calling a Read Function
1. Fill in any required parameters
2. Click **Query**
3. Result appears in green below the button

#### Calling a Write Function
1. Fill in the required parameters
2. Click **Transact**
3. Confirm in MetaMask
4. Transaction hash appears as a link to the explorer

### 7. Copy ABI / Bytecode

1. Go to the **ABI** tab
2. Click **Copy ABI** to copy the full ABI JSON
3. Click **Copy Bytecode** to copy the deployment bytecode

Useful for:
- Integrating with ethers.js or web3.js
- Verifying on other tools
- Building frontends for your contract

---

## Templates Reference

### ERC-20 Token
Standard fungible token implementation.

**Constructor:**
```
_name (string): Token name
_symbol (string): Token symbol  
_initialSupply (uint256): Initial supply (without decimals)
```

**Example:** Name: `"NovaSol"`, Symbol: `"NSOL"`, Initial Supply: `100000000`

**Key Functions:**
- `transfer(to, amount)` — Send tokens
- `approve(spender, amount)` — Allow another address to spend
- `transferFrom(from, to, amount)` — Spend approved tokens
- `balanceOf(account)` — Check balance

---

### ERC-721 NFT
Non-fungible token for unique digital assets.

**Constructor:**
```
_name (string): Collection name
_symbol (string): Collection symbol
```

**Key Functions:**
- `mint(to, tokenURI)` — Create new NFT (owner only)
- `transferFrom(from, to, tokenId)` — Transfer NFT
- `tokenURI(tokenId)` — Get metadata URL
- `ownerOf(tokenId)` — Check NFT owner

---

### Simple Storage
Minimal contract for learning.

**Constructor:**
```
_initialValue (uint256): Starting value
```

**Key Functions:**
- `set(value)` — Store a new value
- `get()` — Read the stored value

---

### MultiSig Wallet
Multi-signature wallet requiring multiple approvals.

**Constructor:**
```
_owners (address[]): Array of owner addresses
_required (uint256): Number of confirmations needed
```

**Example:** Owners: `0xABC...,0xDEF...`, Required: `2`

**Key Functions:**
- `submit(to, value, data)` — Propose a transaction
- `confirm(txId)` — Approve a transaction
- `execute(txId)` — Execute after enough confirmations

---

### Stablecoin
ERC-20 with mint/burn capabilities and minter roles.

**Constructor:**
```
_name (string): Token name
_symbol (string): Token symbol
_initialSupply (uint256): Initial supply (0 for none)
```

**Key Functions:**
- `mint(to, amount)` — Create new tokens (minter only)
- `burn(amount)` — Destroy your tokens
- `addMinter(address)` — Authorize new minter (owner only)
- `removeMinter(address)` — Revoke minter role (owner only)

---

## Gas Guide

| Operation | Estimated Gas | Estimated Cost (20 Gwei) |
|-----------|--------------|--------------------------|
| Simple transfer | ~21,000 | 0.00042 NVM |
| ERC-20 deploy | ~800,000 | 0.016 NVM |
| ERC-721 deploy | ~1,200,000 | 0.024 NVM |
| Complex contract deploy | ~2,000,000+ | 0.04+ NVM |
| Token transfer | ~65,000 | 0.0013 NVM |
| Approve | ~46,000 | 0.00092 NVM |
| Mint | ~70,000 | 0.0014 NVM |

> Gas prices on NovaMoney are very low. A typical contract deployment costs less than 0.05 NVM.

---

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| **Ctrl+S** | Compile current code |
| **Ctrl+Z** | Undo |
| **Ctrl+Shift+Z** | Redo |
| **Ctrl+F** | Find |
| **Ctrl+H** | Find and replace |
| **Ctrl+/** | Toggle comment |
| **Tab** | Indent |
| **Shift+Tab** | Unindent |

---

## Troubleshooting

### Compiler says "not ready yet"
The Solidity compiler (~8MB) is downloading in the background. Wait 10-15 seconds after page load. You'll see "Compiler ready" in the Output panel.

### MetaMask shows "gas price too low to replace"
A previous transaction is stuck. Go to MetaMask → **Settings → Advanced → Clear activity tab data**, then retry.

### Deploy fails with "insufficient funds"
Your wallet doesn't have enough NVM to cover gas. You need at least 0.1 NVM for most deployments.

### Deploy transaction stuck as "pending"
1. Make sure Gas Price is at least **20 Gwei**
2. Make sure Gas Limit is at least **3,000,000** for contract deployments
3. Clear MetaMask activity data and retry

### Query returns "(empty)"
- The contract address may be wrong
- The contract may not have been deployed successfully
- Make sure you compiled the same source code before loading

### Write transaction reverts
- Check that you're calling with the correct account (e.g., owner-only functions)
- Verify parameter types match (addresses must start with 0x)
- Check if the contract is paused

---

## Useful Links

| Resource | URL |
|----------|-----|
| IDE | [https://ide.testnet.novamoney.io](https://ide.testnet.novamoney.io) |
| Block Explorer | [https://explorer.testnet.novamoney.io](https://explorer.testnet.novamoney.io) |
| Dashboard | [https://explorer.testnet.novamoney.io/dashboard.html](https://explorer.testnet.novamoney.io/dashboard.html) |
| RPC Endpoint | https://rpc.testnet.novamoney.io |
| API Docs | [https://testnet.novamoney.io/api-docs.html](https://testnet.novamoney.io/api-docs.html) |
| GitHub | [https://github.com/SucrePro/redcripto](https://github.com/SucrePro/redcripto) |

---

## Security Notes

- **Never share your private keys.** The IDE only interacts with MetaMask; it never has access to your keys.
- **Review constructor arguments carefully** before deploying. Deployed contracts cannot be modified.
- **Test on small amounts first.** Deploy and test with minimal values before going to production.
- **Verify contracts.** The IDE auto-verifies deployed contracts on the explorer so anyone can audit the code.
- **Owner functions are powerful.** Functions like `mint`, `pause`, and `blacklist` should only be accessible to trusted addresses.
