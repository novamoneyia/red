> **Nota de migracion (junio 2026):** la red NovaMoney en produccion ya no corre la implementacion Rust descrita en este documento. El testnet vivo corre sobre **Cosmos SDK + CometBFT con modulo EVM (evmosd)**: bloques ~3s, finalidad BFT instantanea, staking/jail/slashing reales, state-sync. Chain ID `7575757` y JSON-RPC `:8545` se mantienen. Este documento se conserva como referencia de la implementacion Rust original.

# NovaMoney Developer Guide

Complete guide for developers building on the NovaMoney blockchain.

> **Production URLs:**
> - **JSON-RPC**: `https://rpc.testnet.novamoney.io`
> - **REST / GraphQL / Oracle / Indexer APIs**: `https://api.testnet.novamoney.io`
> - **Block Explorer**: `https://explorer.testnet.novamoney.io`
> - **Website**: `https://testnet.novamoney.io`
>
> For local development, use `http://localhost:8545` (RPC) and `http://localhost:8546` (APIs). See [Section 10](#10-testing--development).

---

## Table of Contents

1. [Quick Start](#1-quick-start)
2. [Connecting to NovaMoney](#2-connecting-to-novamoney)
3. [Reading Blockchain Data](#3-reading-blockchain-data)
4. [Sending Transactions](#4-sending-transactions)
5. [Smart Contracts](#5-smart-contracts)
6. [Building a dApp](#6-building-a-dapp)
7. [MetaMask Integration](#7-metamask-integration)
8. [Token Standards (ERC-20, ERC-721)](#8-token-standards)
9. [Using the APIs](#9-using-the-apis)
10. [Testing & Development](#10-testing--development)
11. [Security Best Practices](#11-security-best-practices)
12. [Troubleshooting](#12-troubleshooting)

---

## 1. Quick Start

### Network Configuration

| Parameter | Value |
|-----------|-------|
| **RPC URL** | `https://rpc.testnet.novamoney.io` |
| **Chain ID** | `7575757` (`0x73A04D`) |
| **Currency Symbol** | `NVM` |
| **Decimals** | `18` |
| **Block Time** | `~4 seconds` |
| **Gas Limit** | `30,000,000` |
| **Consensus** | Proof of Stake |
| **VM** | EVM (Solidity compatible) |

### Supported Libraries

| Library | Language | Install |
|---------|----------|---------|
| ethers.js v6 | JavaScript/TS | `npm install ethers` |
| web3.js | JavaScript | `npm install web3` |
| viem | TypeScript | `npm install viem` |
| web3.py | Python | `pip install web3` |
| ethers-rs | Rust | `cargo add ethers` |
| go-ethereum | Go | `go get github.com/ethereum/go-ethereum` |

---

## 2. Connecting to NovaMoney

### ethers.js (Recommended)

```javascript
import { ethers } from 'ethers';

// Read-only connection (no wallet needed)
const provider = new ethers.JsonRpcProvider('https://rpc.testnet.novamoney.io');

// With wallet (for sending transactions)
const privateKey = '0xYOUR_PRIVATE_KEY';
const wallet = new ethers.Wallet(privateKey, provider);

// Verify connection
const network = await provider.getNetwork();
console.log('Chain ID:', network.chainId);  // 7575757n
console.log('Connected to NovaMoney!');
```

### web3.js

```javascript
import Web3 from 'web3';

const web3 = new Web3('https://rpc.testnet.novamoney.io');

const chainId = await web3.eth.getChainId();
console.log('Chain ID:', chainId);  // 7575757n
```

### viem

```typescript
import { createPublicClient, createWalletClient, http } from 'viem';
import { defineChain } from 'viem/chains';

// Define NovaMoney chain
const novamoney = defineChain({
    id: 7575757,
    name: 'NovaMoney',
    nativeCurrency: { name: 'NovaMoney', symbol: 'NVM', decimals: 18 },
    rpcUrls: {
        default: { http: ['https://rpc.testnet.novamoney.io'] }
    }
});

// Read-only client
const publicClient = createPublicClient({
    chain: novamoney,
    transport: http()
});

// Wallet client (for transactions)
const walletClient = createWalletClient({
    chain: novamoney,
    transport: http(),
    account: privateKeyToAccount('0xYOUR_PRIVATE_KEY')
});

const blockNumber = await publicClient.getBlockNumber();
console.log('Block:', blockNumber);
```

### Python (web3.py)

```python
from web3 import Web3

w3 = Web3(Web3.HTTPProvider('https://rpc.testnet.novamoney.io'))

print('Connected:', w3.is_connected())
print('Chain ID:', w3.eth.chain_id)  # 7575757
print('Block:', w3.eth.block_number)
```

### Rust (ethers-rs)

```rust
use ethers::prelude::*;

#[tokio::main]
async fn main() {
    let provider = Provider::<Http>::try_from("https://rpc.testnet.novamoney.io").unwrap();
    let block = provider.get_block_number().await.unwrap();
    println!("Block: {}", block);
}
```

### Go

```go
package main

import (
    "context"
    "fmt"
    "github.com/ethereum/go-ethereum/ethclient"
)

func main() {
    client, _ := ethclient.Dial("https://rpc.testnet.novamoney.io")
    blockNumber, _ := client.BlockNumber(context.Background())
    fmt.Println("Block:", blockNumber)
}
```

---

## 3. Reading Blockchain Data

### Get Balance

```javascript
// ethers.js
const balance = await provider.getBalance('0xAddress...');
console.log('Balance:', ethers.formatEther(balance), 'NVM');
// Output: "Balance: 50000.0 NVM"
```

### Get Block

```javascript
// Latest block
const block = await provider.getBlock('latest');
console.log({
    number: block.number,
    hash: block.hash,
    timestamp: new Date(block.timestamp * 1000),
    transactions: block.transactions.length,
    gasUsed: block.gasUsed.toString(),
    miner: block.miner  // validator who produced this block
});

// Block by number
const block100 = await provider.getBlock(100);

// Block with full transaction objects
const blockFull = await provider.getBlock('latest', true);
for (const tx of blockFull.prefetchedTransactions) {
    console.log(`${tx.from} → ${tx.to}: ${ethers.formatEther(tx.value)} NVM`);
}
```

### Get Transaction

```javascript
// By hash
const tx = await provider.getTransaction('0xTxHash...');
console.log({
    from: tx.from,
    to: tx.to,
    value: ethers.formatEther(tx.value),
    gasPrice: ethers.formatUnits(tx.gasPrice, 'gwei'),
    nonce: tx.nonce,
    data: tx.data  // contract call data (if any)
});

// Receipt (after confirmation)
const receipt = await provider.getTransactionReceipt('0xTxHash...');
console.log({
    status: receipt.status,         // 1 = success, 0 = failed
    gasUsed: receipt.gasUsed,
    blockNumber: receipt.blockNumber,
    contractAddress: receipt.contractAddress,  // if contract deployment
    logs: receipt.logs                         // emitted events
});
```

### Get Transaction Count (Nonce)

```javascript
const nonce = await provider.getTransactionCount('0xAddress...');
console.log('Nonce:', nonce);
```

### Get Gas Price

```javascript
const feeData = await provider.getFeeData();
console.log('Gas Price:', ethers.formatUnits(feeData.gasPrice, 'gwei'), 'Gwei');
// Output: "Gas Price: 20.0 Gwei"
```

---

## 4. Sending Transactions

### Simple NVM Transfer

```javascript
const wallet = new ethers.Wallet('0xPRIVATE_KEY', provider);

const tx = await wallet.sendTransaction({
    to: '0xRecipient...',
    value: ethers.parseEther('10.0'),  // 10 NVM
});

console.log('TX Hash:', tx.hash);

// Wait for confirmation
const receipt = await tx.wait();
console.log('Confirmed in block:', receipt.blockNumber);
console.log('Status:', receipt.status === 1 ? 'SUCCESS' : 'FAILED');
console.log('Gas used:', receipt.gasUsed.toString());
```

### Transfer with Custom Gas

```javascript
const tx = await wallet.sendTransaction({
    to: '0xRecipient...',
    value: ethers.parseEther('5.0'),
    gasLimit: 21000,                           // exact gas for simple transfer
    gasPrice: ethers.parseUnits('25', 'gwei'), // custom gas price
});
```

### EIP-1559 Transaction (Type 2)

```javascript
const tx = await wallet.sendTransaction({
    to: '0xRecipient...',
    value: ethers.parseEther('5.0'),
    type: 2,
    maxFeePerGas: ethers.parseUnits('30', 'gwei'),
    maxPriorityFeePerGas: ethers.parseUnits('2', 'gwei'),
});
```

### Estimate Gas Before Sending

```javascript
const gasEstimate = await provider.estimateGas({
    from: wallet.address,
    to: '0xRecipient...',
    value: ethers.parseEther('10.0'),
});
console.log('Estimated gas:', gasEstimate.toString());
// Simple transfer = 21,000
// Contract call = varies
```

### Calculate Transaction Cost

```javascript
const gasPrice = (await provider.getFeeData()).gasPrice;
const gasLimit = 21000n;
const cost = gasPrice * gasLimit;
console.log('TX cost:', ethers.formatEther(cost), 'NVM');
// At 20 Gwei: 0.00042 NVM per transfer
```

---

## 5. Smart Contracts

### Deploy a Contract

```solidity
// SimpleStorage.sol
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract SimpleStorage {
    uint256 private value;
    address public owner;

    event ValueChanged(uint256 newValue, address changedBy);

    constructor(uint256 initialValue) {
        value = initialValue;
        owner = msg.sender;
    }

    function set(uint256 newValue) public {
        value = newValue;
        emit ValueChanged(newValue, msg.sender);
    }

    function get() public view returns (uint256) {
        return value;
    }
}
```

#### Deploy with ethers.js

```javascript
// After compiling with solc or Hardhat
const abi = [...];      // Contract ABI
const bytecode = '0x...'; // Contract bytecode

const factory = new ethers.ContractFactory(abi, bytecode, wallet);
const contract = await factory.deploy(42);  // constructor arg: initialValue = 42
await contract.waitForDeployment();

const address = await contract.getAddress();
console.log('Contract deployed at:', address);
```

#### Deploy with Hardhat

```javascript
// hardhat.config.js
module.exports = {
    solidity: "0.8.19",
    networks: {
        novamoney: {
            url: "https://rpc.testnet.novamoney.io",
            chainId: 7575757,
            accounts: ["0xYOUR_PRIVATE_KEY"]
        }
    }
};
```

```bash
npx hardhat run scripts/deploy.js --network novamoney
```

#### Deploy with Foundry (Forge)

```bash
forge create --rpc-url https://rpc.testnet.novamoney.io \
    --private-key 0xYOUR_PRIVATE_KEY \
    src/SimpleStorage.sol:SimpleStorage \
    --constructor-args 42
```

### Interact with a Contract

```javascript
// Connect to existing contract
const contract = new ethers.Contract('0xContractAddress', abi, wallet);

// Read (free, no gas)
const value = await contract.get();
console.log('Value:', value.toString());

// Write (costs gas)
const tx = await contract.set(100);
const receipt = await tx.wait();
console.log('Value updated in block:', receipt.blockNumber);

// Listen to events
contract.on('ValueChanged', (newValue, changedBy) => {
    console.log(`Value changed to ${newValue} by ${changedBy}`);
});
```

### Call vs Send

```javascript
// CALL (read-only, free, no gas, instant)
const result = await contract.get();

// SEND (write, costs gas, needs confirmation)
const tx = await contract.set(100);
await tx.wait();  // wait for block inclusion
```

### Deploying on NovaMoney (Step by Step)

#### Requirements

| Requirement | Purpose |
|-------------|---------|
| Wallet with NVM | Pay deploy gas fees |
| MetaMask configured | Connected to NovaMoney network |
| Compiled contract | Bytecode + ABI from Solidity compiler |
| ~0.05-0.1 NVM | Gas for a typical contract deployment |

#### Option 1: Remix IDE (Easiest, Browser-Based)

This is the fastest way to deploy if you have no tooling installed.

1. Open [https://remix.ethereum.org](https://remix.ethereum.org) in your browser
2. Create a new file (e.g. `MyContract.sol`) and write or paste your Solidity contract
3. Go to the **Solidity Compiler** tab (left sidebar) and click **Compile**
4. Go to the **Deploy & Run Transactions** tab
5. In the **Environment** dropdown, select **"Injected Provider - MetaMask"**
6. MetaMask must be connected to NovaMoney with these settings:
   - **RPC URL**: `https://rpc.testnet.novamoney.io`
   - **Chain ID**: `7575757`
   - **Currency Symbol**: `NVM`
7. Select your contract, fill in constructor arguments (if any), and click **Deploy**
8. MetaMask will pop up asking you to confirm the transaction -- click **Confirm**
9. Wait a few seconds for the block to be mined (~4s block time)
10. Your contract address will appear in the **Deployed Contracts** section
11. You can also find it on the explorer: [https://explorer.testnet.novamoney.io](https://explorer.testnet.novamoney.io)

#### Option 2: Hardhat

```javascript
// hardhat.config.js
module.exports = {
    solidity: "0.8.19",
    networks: {
        novamoney: {
            url: "https://rpc.testnet.novamoney.io",
            chainId: 7575757,
            accounts: [process.env.PRIVATE_KEY]
        }
    }
};
```

```javascript
// scripts/deploy.js
const hre = require("hardhat");

async function main() {
    const Contract = await hre.ethers.getContractFactory("SimpleStorage");
    const contract = await Contract.deploy(42); // constructor arg
    await contract.waitForDeployment();
    console.log("Deployed to:", await contract.getAddress());
}

main().catch(console.error);
```

```bash
# Set your key and deploy
export PRIVATE_KEY=0xYOUR_PRIVATE_KEY
npx hardhat run scripts/deploy.js --network novamoney
```

#### Option 3: Foundry (Forge)

```bash
# Deploy a contract directly
forge create --rpc-url https://rpc.testnet.novamoney.io \
    --private-key 0xYOUR_PRIVATE_KEY \
    src/SimpleStorage.sol:SimpleStorage \
    --constructor-args 42

# Or use a deploy script
forge script script/Deploy.s.sol \
    --rpc-url https://rpc.testnet.novamoney.io \
    --private-key 0xYOUR_PRIVATE_KEY \
    --broadcast
```

#### Option 4: ethers.js Direct (No Framework)

Deploy a contract using only ethers.js -- no Hardhat or Foundry needed.

```javascript
import { ethers } from 'ethers';
import fs from 'fs';

// 1. Connect to NovaMoney
const provider = new ethers.JsonRpcProvider('https://rpc.testnet.novamoney.io');
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);

// 2. Load compiled contract (ABI + bytecode)
//    Compile with: solc --abi --bin MyContract.sol -o build/
const abi = JSON.parse(fs.readFileSync('build/MyContract.abi', 'utf8'));
const bytecode = fs.readFileSync('build/MyContract.bin', 'utf8');

// 3. Deploy
const factory = new ethers.ContractFactory(abi, bytecode, wallet);
const contract = await factory.deploy(42); // constructor args
console.log('TX hash:', contract.deploymentTransaction().hash);

// 4. Wait for confirmation
await contract.waitForDeployment();
const address = await contract.getAddress();
console.log('Contract deployed at:', address);
console.log('View on explorer: https://explorer.testnet.novamoney.io/address/' + address);
```

To compile your Solidity file without Hardhat:

```bash
# Install solc
npm install -g solc

# Compile (produces .abi and .bin files)
solcjs --abi --bin MyContract.sol -o build/
```

#### Contract Verification in Explorer

After deploying, you can verify your contract source code so others can read and trust it:

1. Go to [https://explorer.testnet.novamoney.io](https://explorer.testnet.novamoney.io)
2. Search for your contract address in the search bar
3. Click on the **"Verify Contract"** button
4. Fill in the form:
   - **Contract Address**: auto-filled from the page
   - **Contract Name**: the exact name from your Solidity file (e.g. `SimpleStorage`)
   - **Compiler Version**: the Solidity version you used (e.g. `0.8.19`)
   - **Source Code**: paste the full Solidity source code
5. Click **Submit**
6. Once verified, the contract source code is visible to everyone on the explorer
7. Users can now read the contract code and interact with verified functions directly from the explorer

---

## 6. Building a dApp

### Minimal dApp (HTML + ethers.js)

```html
<!DOCTYPE html>
<html>
<head>
    <title>My NovaMoney dApp</title>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/ethers/6.7.0/ethers.umd.min.js"></script>
</head>
<body>
    <h1>NovaMoney dApp</h1>
    <p>Account: <span id="account">Not connected</span></p>
    <p>Balance: <span id="balance">-</span> NVM</p>
    <button onclick="connect()">Connect Wallet</button>

    <hr>
    <h2>Send NVM</h2>
    <input id="to" placeholder="Recipient address (0x...)" size="50">
    <input id="amount" placeholder="Amount (NVM)" size="10">
    <button onclick="send()">Send</button>
    <p id="status"></p>

    <script>
    let provider, signer;

    async function connect() {
        if (!window.ethereum) {
            alert('Install MetaMask!');
            return;
        }

        provider = new ethers.BrowserProvider(window.ethereum);

        // Request account access
        const accounts = await provider.send('eth_requestAccounts', []);
        signer = await provider.getSigner();

        document.getElementById('account').textContent = accounts[0];

        // Show balance
        const balance = await provider.getBalance(accounts[0]);
        document.getElementById('balance').textContent = ethers.formatEther(balance);

        // Auto-add NovaMoney network if needed
        const network = await provider.getNetwork();
        if (network.chainId !== 7575757n) {
            await window.ethereum.request({
                method: 'wallet_addEthereumChain',
                params: [{
                    chainId: '0x73A04D',
                    chainName: 'NovaMoney',
                    nativeCurrency: { name: 'NovaMoney', symbol: 'NVM', decimals: 18 },
                    rpcUrls: ['https://rpc.testnet.novamoney.io']
                }]
            });
        }
    }

    async function send() {
        const to = document.getElementById('to').value;
        const amount = document.getElementById('amount').value;
        const status = document.getElementById('status');

        try {
            status.textContent = 'Sending...';
            const tx = await signer.sendTransaction({
                to: to,
                value: ethers.parseEther(amount)
            });
            status.textContent = 'Waiting for confirmation...';
            const receipt = await tx.wait();
            status.textContent = `Success! Block #${receipt.blockNumber}, TX: ${tx.hash}`;
        } catch (e) {
            status.textContent = 'Error: ' + e.message;
        }
    }
    </script>
</body>
</html>
```

### React dApp with wagmi + RainbowKit

```bash
npm create wagmi@latest my-novamoney-dapp
cd my-novamoney-dapp
npm install @rainbow-me/rainbowkit
```

```typescript
// wagmi.config.ts
import { defineChain } from 'viem';

export const novamoney = defineChain({
    id: 7575757,
    name: 'NovaMoney',
    nativeCurrency: { name: 'NovaMoney', symbol: 'NVM', decimals: 18 },
    rpcUrls: {
        default: { http: ['https://rpc.testnet.novamoney.io'] }
    },
    blockExplorers: {
        default: { name: 'NovaMoney Explorer', url: 'https://explorer.testnet.novamoney.io' }
    }
});
```

```tsx
// App.tsx
import { useAccount, useBalance, useSendTransaction } from 'wagmi';
import { parseEther } from 'viem';

function App() {
    const { address, isConnected } = useAccount();
    const { data: balance } = useBalance({ address });
    const { sendTransaction } = useSendTransaction();

    const send = () => {
        sendTransaction({
            to: '0xRecipient...',
            value: parseEther('1.0'),
        });
    };

    return (
        <div>
            {isConnected ? (
                <>
                    <p>Account: {address}</p>
                    <p>Balance: {balance?.formatted} NVM</p>
                    <button onClick={send}>Send 1 NVM</button>
                </>
            ) : (
                <ConnectButton />
            )}
        </div>
    );
}
```

---

## 7. MetaMask Integration

### Add NovaMoney Network Programmatically

```javascript
async function addNovaMoneyNetwork() {
    try {
        await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [{
                chainId: '0x73A04D',          // 7575757 in hex
                chainName: 'NovaMoney',
                nativeCurrency: {
                    name: 'NovaMoney',
                    symbol: 'NVM',
                    decimals: 18
                },
                rpcUrls: ['https://rpc.testnet.novamoney.io'],
                blockExplorerUrls: ['https://explorer.testnet.novamoney.io']
            }]
        });
        console.log('NovaMoney network added!');
    } catch (error) {
        console.error('Failed to add network:', error);
    }
}
```

### Switch to NovaMoney Network

```javascript
async function switchToNovaMoney() {
    try {
        await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: '0x73A04D' }]
        });
    } catch (error) {
        if (error.code === 4902) {
            // Network not added yet, add it
            await addNovaMoneyNetwork();
        }
    }
}
```

### Watch for Account/Network Changes

```javascript
// Account changed
window.ethereum.on('accountsChanged', (accounts) => {
    console.log('New account:', accounts[0]);
    updateUI();
});

// Network changed
window.ethereum.on('chainChanged', (chainId) => {
    console.log('New chain:', parseInt(chainId, 16));
    window.location.reload();
});
```

### Add Custom Token to MetaMask

```javascript
// Show user a prompt to add your ERC-20 token
async function addTokenToMetaMask(tokenAddress, tokenSymbol, tokenDecimals) {
    await window.ethereum.request({
        method: 'wallet_watchAsset',
        params: {
            type: 'ERC20',
            options: {
                address: tokenAddress,
                symbol: tokenSymbol,
                decimals: tokenDecimals,
            }
        }
    });
}

// Example: add a "GOLD" token
addTokenToMetaMask('0xContractAddress...', 'GOLD', 18);
```

---

## 8. Token Standards

### ERC-20 (Fungible Token)

Deploy your own token on NovaMoney:

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract MyToken {
    string public name;
    string public symbol;
    uint8 public decimals = 18;
    uint256 public totalSupply;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    constructor(string memory _name, string memory _symbol, uint256 _supply) {
        name = _name;
        symbol = _symbol;
        totalSupply = _supply * 10 ** decimals;
        balanceOf[msg.sender] = totalSupply;
        emit Transfer(address(0), msg.sender, totalSupply);
    }

    function transfer(address to, uint256 amount) public returns (bool) {
        require(balanceOf[msg.sender] >= amount, "Insufficient balance");
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        emit Transfer(msg.sender, to, amount);
        return true;
    }

    function approve(address spender, uint256 amount) public returns (bool) {
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) public returns (bool) {
        require(balanceOf[from] >= amount, "Insufficient balance");
        require(allowance[from][msg.sender] >= amount, "Insufficient allowance");
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        allowance[from][msg.sender] -= amount;
        emit Transfer(from, to, amount);
        return true;
    }
}
```

#### Interact with ERC-20

```javascript
const ERC20_ABI = [
    "function name() view returns (string)",
    "function symbol() view returns (string)",
    "function decimals() view returns (uint8)",
    "function totalSupply() view returns (uint256)",
    "function balanceOf(address) view returns (uint256)",
    "function transfer(address to, uint256 amount) returns (bool)",
    "function approve(address spender, uint256 amount) returns (bool)",
    "function allowance(address owner, address spender) view returns (uint256)",
    "event Transfer(address indexed from, address indexed to, uint256 value)"
];

const token = new ethers.Contract('0xTokenAddress', ERC20_ABI, wallet);

// Read token info
const name = await token.name();           // "MyToken"
const symbol = await token.symbol();       // "MTK"
const supply = await token.totalSupply();  // 1000000000000000000000000n

// Check balance
const balance = await token.balanceOf(wallet.address);
console.log('Balance:', ethers.formatEther(balance), symbol);

// Transfer tokens
const tx = await token.transfer('0xRecipient...', ethers.parseEther('100'));
await tx.wait();

// Approve + TransferFrom (for DEX/DeFi)
await (await token.approve('0xSpender...', ethers.parseEther('500'))).wait();
```

### ERC-721 (NFT)

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract MyNFT {
    string public name;
    string public symbol;
    uint256 private _tokenIdCounter;

    mapping(uint256 => address) public ownerOf;
    mapping(address => uint256) public balanceOf;
    mapping(uint256 => string) public tokenURI;
    mapping(uint256 => address) public getApproved;

    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);

    constructor(string memory _name, string memory _symbol) {
        name = _name;
        symbol = _symbol;
    }

    function mint(address to, string memory uri) public returns (uint256) {
        uint256 tokenId = _tokenIdCounter++;
        ownerOf[tokenId] = to;
        balanceOf[to]++;
        tokenURI[tokenId] = uri;
        emit Transfer(address(0), to, tokenId);
        return tokenId;
    }

    function transferFrom(address from, address to, uint256 tokenId) public {
        require(ownerOf[tokenId] == from, "Not owner");
        require(
            msg.sender == from || msg.sender == getApproved[tokenId],
            "Not authorized"
        );
        ownerOf[tokenId] = to;
        balanceOf[from]--;
        balanceOf[to]++;
        delete getApproved[tokenId];
        emit Transfer(from, to, tokenId);
    }

    function approve(address to, uint256 tokenId) public {
        require(ownerOf[tokenId] == msg.sender, "Not owner");
        getApproved[tokenId] = to;
    }
}
```

#### Interact with NFT

```javascript
const NFT_ABI = [
    "function mint(address to, string uri) returns (uint256)",
    "function ownerOf(uint256 tokenId) view returns (address)",
    "function tokenURI(uint256 tokenId) view returns (string)",
    "function transferFrom(address from, address to, uint256 tokenId)",
    "event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)"
];

const nft = new ethers.Contract('0xNFTAddress', NFT_ABI, wallet);

// Mint an NFT
const tx = await nft.mint(wallet.address, 'ipfs://QmHash.../metadata.json');
const receipt = await tx.wait();
console.log('NFT minted!');

// Read NFT owner
const owner = await nft.ownerOf(0);
console.log('Owner of NFT #0:', owner);
```

---

## 9. Using the APIs

NovaMoney provides 5 APIs for different use cases.

### JSON-RPC (Port 8545)

Standard Ethereum JSON-RPC. Use any Ethereum library.

```bash
# curl example
curl -X POST https://rpc.testnet.novamoney.io \
    -H "Content-Type: application/json" \
    -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}'
```

### REST API (Port 8546)

Developer-friendly HTTP endpoints.

```javascript
// Get network info
const info = await fetch('https://api.testnet.novamoney.io/api/v1/info').then(r => r.json());
// { chain_id: 7575757, latest_block: 42, gas_price: "20000000000", ... }

// Get block
const block = await fetch('https://api.testnet.novamoney.io/api/v1/blocks/42').then(r => r.json());

// Get address info
const addr = await fetch('https://api.testnet.novamoney.io/api/v1/addresses/0x...').then(r => r.json());
// { address, balance, nonce, is_contract }

// Get transaction
const tx = await fetch('https://api.testnet.novamoney.io/api/v1/transactions/0x...').then(r => r.json());

// Get pending transactions
const pending = await fetch('https://api.testnet.novamoney.io/api/v1/pending').then(r => r.json());
```

### GraphQL API (Port 8546)

Complex queries in a single request.

```graphql
# Get block with all transaction details
{
    block(number: 42) {
        number
        hash
        timestamp
        transactions {
            hash
            from
            to
            value
            gasUsed
        }
    }
}
```

```javascript
// JavaScript
const query = `{ block(number: 42) { number hash transactions { hash from to value } } }`;
const result = await fetch('https://api.testnet.novamoney.io/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query })
}).then(r => r.json());
```

### Oracle API (Port 8546)

Price feeds for smart contracts.

```javascript
// Get all prices
const prices = await fetch('https://api.testnet.novamoney.io/api/v1/oracle/prices').then(r => r.json());
// { NVM_USD: 0.10, ETH_USD: 3500, BTC_USD: 65000, ... }

// Get specific pair
const nvm = await fetch('https://api.testnet.novamoney.io/api/v1/oracle/price/NVM_USD').then(r => r.json());
```

### Indexer API (Port 8546)

Search events, contracts, and token transfers.

```javascript
// Get all contracts
const contracts = await fetch('https://api.testnet.novamoney.io/api/v1/indexer/contracts').then(r => r.json());

// Get ERC-20 transfers
const transfers = await fetch('https://api.testnet.novamoney.io/api/v1/indexer/transfers?token=0x...').then(r => r.json());

// Get events by contract
const events = await fetch('https://api.testnet.novamoney.io/api/v1/indexer/events?address=0x...&from=0&to=100').then(r => r.json());
```

---

## 10. Testing & Development

### Local Development Setup

```bash
# 1. Clone the repository
git clone https://github.com/SucrePro/redcripto.git
cd redcripto

# 2. Build the node
cargo build

# 3. Start a local node
./target/debug/redcripto --datadir data \
    --rpc-port 8545 --p2p-port 30303 \
    --genesis genesis.json \
    --validator-key REDACTED_PRIVATE_KEY \
    --block-time 4

# 4. Run tests
cargo test --workspace
```

### Test Accounts (Hardhat standard, DO NOT use in production)

| Account | Address | Balance |
|---------|---------|---------|
| Validator 1 | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` | 4,000,000 NVM |
| Validator 2 | `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` | 2,000,000 NVM |
| Faucet | `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` | 2,500,000 NVM |
| Team | `0x90F79bf6EB2c4f870365E785982E1f101E93b906` | 1,000,000 NVM |
| Reserve | `0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65` | 500,000 NVM |

### Hardhat Configuration

```javascript
// hardhat.config.js
require("@nomicfoundation/hardhat-toolbox");

module.exports = {
    solidity: "0.8.19",
    networks: {
        novamoney: {
            url: "http://localhost:8545",
            chainId: 7575757,
            accounts: [
                "0xREDACTED_PRIVATE_KEY",
                "0xREDACTED_PRIVATE_KEY"
            ]
        }
    }
};
```

### Foundry Configuration

```toml
# foundry.toml
[profile.default]
src = "src"
out = "out"
libs = ["lib"]
solc_version = "0.8.19"

[rpc_endpoints]
novamoney = "http://localhost:8545"
```

```bash
# Deploy with Foundry
forge script script/Deploy.s.sol --rpc-url novamoney --broadcast
```

---

## 11. Security Best Practices

### Private Keys

```
NEVER hardcode private keys in source code
NEVER commit private keys to git
NEVER share private keys in chat/email

DO use environment variables:
    export PRIVATE_KEY=0x...

DO use .env files (add to .gitignore):
    PRIVATE_KEY=0x...

DO use hardware wallets for production
```

### Smart Contract Security

```solidity
// USE reentrancy guards
bool private locked;
modifier noReentrancy() {
    require(!locked, "Reentrant call");
    locked = true;
    _;
    locked = false;
}

// USE SafeMath (built-in since Solidity 0.8)
// Overflow/underflow is checked automatically

// USE access control
modifier onlyOwner() {
    require(msg.sender == owner, "Not owner");
    _;
}

// VALIDATE all inputs
function transfer(address to, uint256 amount) public {
    require(to != address(0), "Invalid address");
    require(amount > 0, "Amount must be positive");
    require(balanceOf[msg.sender] >= amount, "Insufficient balance");
    // ...
}
```

### RPC Security

```
For production:
- Use HTTPS (SSL/TLS) for RPC endpoint
- Enable rate limiting
- Use firewall (only expose needed ports)
- Consider IP whitelisting for admin endpoints
- Never expose private keys via RPC
```

---

## 12. Troubleshooting

### Common Issues

| Problem | Solution |
|---------|----------|
| MetaMask "wrong chain" | Switch to chain ID 7575757 or add NovaMoney network |
| Transaction pending forever | Check if node is producing blocks (`eth_blockNumber`) |
| Nonce too low | Reset MetaMask: Settings → Advanced → Clear activity tab data |
| Nonce too high | Restart node with fresh data or wait for correct nonce |
| Contract deploy fails | Check gas limit (increase to 2M+), verify bytecode |
| "insufficient funds" | Check balance covers value + gas (gasPrice * gasLimit) |
| Connection refused | Verify node is running, check port 8545 is open |
| CORS error in browser | Node needs CORS headers (built-in for NovaMoney RPC) |

### Useful Debug Commands

```bash
# Check if node is alive
curl -s https://rpc.testnet.novamoney.io -X POST \
    -H "Content-Type: application/json" \
    -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}'

# Check account balance
curl -s https://rpc.testnet.novamoney.io -X POST \
    -H "Content-Type: application/json" \
    -d '{"jsonrpc":"2.0","method":"eth_getBalance","params":["0xYourAddress","latest"],"id":1}'

# Check pending transactions
curl -s https://api.testnet.novamoney.io/api/v1/pending

# Node health
curl -s https://api.testnet.novamoney.io/api/v1/health
```

---

## Quick Reference Card

```
┌─────────────────────────────────────────────────────┐
│                NovaMoney Quick Ref                   │
├─────────────────────────────────────────────────────┤
│ RPC:       https://rpc.testnet.novamoney.io                │
│ REST:      https://api.testnet.novamoney.io/api/v1/        │
│ GraphQL:   https://api.testnet.novamoney.io/graphql        │
│ Oracle:    https://api.testnet.novamoney.io/api/v1/oracle/ │
│ Indexer:   https://api.testnet.novamoney.io/api/v1/indexer/│
│ Explorer:  https://explorer.testnet.novamoney.io           │
│ Website:   https://testnet.novamoney.io                    │
├─────────────────────────────────────────────────────┤
│ Chain ID:  7575757 (0x73A04D)                │
│ Symbol:    NVM                         │
│ Decimals:  18                          │
│ Block:     ~4 seconds                  │
│ Gas Price: ~20 Gwei                    │
│ Transfer:  ~0.00042 NVM cost           │
├────────────────────────────────────────┤
│ ethers.js: npm install ethers          │
│ web3.js:   npm install web3            │
│ viem:      npm install viem            │
│ web3.py:   pip install web3            │
│ Hardhat:   npx hardhat                 │
│ Foundry:   forge build                 │
└────────────────────────────────────────┘
```

---

*NovaMoney — Built on Rust, Powered by EVM, Secured by PoS*
