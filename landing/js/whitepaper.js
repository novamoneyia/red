/* Moved out of whitepaper.html for a strict CSP (CN-005b). */
// Back to top button
window.addEventListener('scroll', () => {
    document.getElementById('backTop').classList.toggle('show', window.scrollY > 300);
});

// Chart defaults
Chart.defaults.color = '#94a3b8';
Chart.defaults.borderColor = '#1c3252';
Chart.defaults.font.family = "'Segoe UI', system-ui, sans-serif";

// Genesis Distribution - Donut Chart
const genesisCtx = document.getElementById('genesisChart').getContext('2d');
new Chart(genesisCtx, {
    type: 'doughnut',
    data: {
        labels: ['Future Emission (95.24%)', 'Faucet (1.43%)', 'Team (1.43%)', 'Strategic Reserve (0.95%)', 'Initial Validators (0.95%)'],
        datasets: [{
            data: [200000000, 3000000, 3000000, 2000000, 2000000],
            backgroundColor: ['#F5B82E', '#06b6d4', '#22c55e', '#eab308', '#3b82f6', '#ef4444'],
            borderColor: '#142B4A',
            borderWidth: 3
        }]
    },
    options: {
        responsive: true,
        plugins: {
            legend: { position: 'bottom', labels: { padding: 16, usePointStyle: true } }
        },
        cutout: '55%'
    }
});

// Emission Schedule - Line Chart
const emissionCtx = document.getElementById('emissionChart').getContext('2d');
// Projection from the live x/inflation params (a=11826000, r=0.019710868257983878, c=0), emission start 2026-11-04
const years = [2026,2027,2031,2036,2051,2076,2126,2176,2226,2326,2426];
const circulating = [10.0,13.95,28.96,46.11,88.42,136.09,182.68,199.90,206.27,209.49,209.93];
const maxLine = years.map(() => 210);
new Chart(emissionCtx, {
    type: 'line',
    data: {
        labels: years.map(y => String(y)),
        datasets: [
            {
                label: 'Circulating Supply (M NVM)',
                data: circulating,
                borderColor: '#F5B82E',
                backgroundColor: 'rgba(245,184,46,0.1)',
                fill: true,
                tension: 0.3,
                pointRadius: 4,
                pointBackgroundColor: '#F5B82E'
            },
            {
                label: 'Max Supply (210M)',
                data: maxLine,
                borderColor: '#ef4444',
                borderDash: [8, 4],
                pointRadius: 0,
                fill: false
            }
        ]
    },
    options: {
        responsive: true,
        scales: {
            y: {
                title: { display: true, text: 'NVM (Millions)' },
                min: 0, max: 230,
                grid: { color: '#1c3252' }
            },
            x: { grid: { color: '#1c3252' } }
        },
        plugins: {
            legend: { position: 'bottom' }
        }
    }
});

// Production Rate - Bar Chart
const prodCtx = document.getElementById('productionChart').getContext('2d');
new Chart(prodCtx, {
    type: 'bar',
    data: {
        labels: ['Per Hour', 'Per Day', 'Per Week', 'Per Month', 'Per Year'],
        datasets: [{
            label: 'NVM emitted (year 1, live)',
            data: [450, 10800, 75600, 324000, 3942000],
            backgroundColor: ['#06b6d4', '#F5B82E', '#3b82f6', '#22c55e', '#eab308'],
            borderRadius: 6
        }]
    },
    options: {
        responsive: true,
        indexAxis: 'y',
        scales: {
            x: {
                title: { display: true, text: 'NVM' },
                grid: { color: '#1c3252' }
            },
            y: { grid: { display: false } }
        },
        plugins: {
            legend: { display: false }
        }
    }
});

// =============================================
// BILINGUAL TRANSLATION SYSTEM (EN / ES)
// =============================================
let currentLang = localStorage.getItem('wp-lang') || 'en';

const translations = {
    en: {
        // Header
        subtitle: 'A High-Performance EVM-Compatible Proof-of-Stake Blockchain',
        version: 'Whitepaper v2.1 &mdash; November 2026',
        badge_rust: 'Cosmos SDK',
        badge_evm: 'EVM Compatible',
        badge_pos: 'Proof of Stake',
        badge_supply: '210M Max Supply',
        badge_blocks: '~3s Blocks',

        // Nav
        nav_abstract: 'Abstract',
        nav_introduction: 'Introduction',
        nav_design: 'Design',
        nav_architecture: 'Architecture',
        nav_consensus: 'Consensus',
        nav_tokenomics: 'Tokenomics',
        nav_smart_contracts: 'Smart Contracts',
        nav_apis: 'APIs',
        nav_security: 'Security',
        nav_use_cases: 'Use Cases',
        nav_roadmap: 'Roadmap',
        nav_conclusion: 'Conclusion',

        // Stats
        stat_max_supply: 'Max Supply (NVM)',
        stat_block_time: 'Block Time',
        stat_avg_tx: 'Avg TX Cost',
        stat_rust_crates: 'Peak TPS (measured)',
        stat_emission: 'NVM/day Emission (Year 1)',

        // Abstract
        sec_abstract: 'Abstract',
        abstract_p1: 'NovaMoney is a Layer 1 blockchain designed for speed, low cost, and full compatibility with the Ethereum ecosystem. Built on Cosmos SDK with CometBFT &mdash; the BFT consensus stack that secures more than 50 production chains &mdash; and the go-ethereum EVM, NovaMoney offers instant finality in ~3 seconds, negligible transaction fees, and seamless integration with existing Ethereum tooling &mdash; MetaMask, Solidity, Hardhat, ethers.js, and thousands of deployed smart contracts.',
        abstract_p2: 'With a hard maximum supply of 210,000,000 NVM enforced on-chain by a decaying emission curve &mdash; 10,800 NVM per day in the first year, decreasing ~2% per year and converging to the cap without ever exceeding it &mdash; NovaMoney provides a predictable monetary policy that rewards long-term participation while maintaining network security through Proof of Stake consensus.',
        abstract_p3: 'NovaMoney is purpose-built for real-world asset tokenization (RWA), decentralized finance (DeFi), and enterprise applications that demand Ethereum compatibility without Ethereum costs.',

        // Introduction
        sec_introduction: '1. Introduction',
        intro_problem: 'The Problem',
        intro_problem_p1: 'The blockchain industry faces a persistent trilemma: decentralization, security, and scalability. Ethereum, the dominant smart contract platform, achieves strong decentralization and security but suffers from high transaction costs ($5&ndash;50+ per transaction) and 12-second block times that limit its applicability for everyday use cases.',
        intro_problem_p2: 'Alternative Layer 1 chains have emerged &mdash; BSC, Avalanche, Solana &mdash; each making different trade-offs. However, most either sacrifice decentralization for speed, use proprietary virtual machines that fragment the developer ecosystem, or carry the technical debt of rapid development without rigorous engineering.',
        intro_solution: 'The Solution',
        intro_solution_p1: 'NovaMoney takes a different approach: <strong>build on the most battle-tested infrastructure in the industry and get the fundamentals right.</strong>',
        intro_solution_p2: 'Rather than reinventing consensus from scratch, NovaMoney combines Cosmos SDK and CometBFT &mdash; the framework and BFT engine behind Cosmos Hub, Osmosis, dYdX and dozens more &mdash; with the go-ethereum EVM, delivering full Ethereum compatibility on top of proven Byzantine fault-tolerant consensus.',

        // Charts
        chart_tx_cost: 'Transaction Cost Comparison',
        chart_block_time: 'Block Time Comparison',
        cost_expensive: 'Expensive',
        cost_moderate: 'Moderate',
        cost_low: 'Low',
        cost_very_low: 'Very Low',
        cost_near_zero: 'Near Zero',

        // Design
        sec_design: '2. Design Philosophy',
        design_compat: 'Ethereum Compatibility First',
        design_compat_p: 'Every design decision prioritizes compatibility with the Ethereum ecosystem. Same RLP encoding, same transaction format (EIP-155, EIP-1559, EIP-2718), same JSON-RPC API, same EVM opcodes. A developer who knows Ethereum already knows NovaMoney.',
        design_simple: 'Simplicity Over Complexity',
        design_simple_p: 'A modular Cosmos SDK application: each capability &mdash; staking, slashing, EVM, fee market &mdash; is an isolated, audited module. The entire node ships as a single binary. Simplicity reduces attack surface and accelerates auditing.',
        design_perf: 'Performance Through Engineering',
        design_perf_p: 'NovaMoney uses the go-ethereum EVM for execution, CometBFT for consensus and networking, and an IAVL Merkle store with snapshots and state-sync. Every component is production-grade and battle-tested.',
        design_econ: 'Sustainable Economics',
        design_econ_p: 'Designed for the long term. No pre-mines beyond a transparent 10M genesis, no inflationary surprises: since November 2026 the on-chain inflation module emits a fixed, decaying schedule approved by governance and mathematically bounded by the 210M cap. Simple, transparent rules.',

        // Architecture
        sec_architecture: '3. Technical Architecture',
        arch_overview: '3.1 System Overview',
        arch_crypto_desc: 'secp256k1, keccak256, signing',
        arch_core_desc: 'blocks, txs, accounts',
        arch_storage_desc: 'IAVL store, snapshots, pruning',
        arch_vm_desc: 'go-ethereum EVM, EIP-1559',
        arch_consensus_name: 'Consensus',
        arch_consensus_desc: 'CometBFT, staking, slashing',
        arch_network_name: 'Network',
        arch_network_desc: 'CometBFT P2P, gossip, PEX',
        arch_rpc_name: 'RPC Layer',
        arch_rpc_desc: 'JSON-RPC (EVM) | CometBFT RPC | gRPC | REST (Cosmos)',
        arch_crate: '3.2 Module Architecture',
        th_responsibility: 'Responsibility',
        th_dependencies: 'Dependencies',
        crate_crypto_resp: 'BFT consensus: block production, instant finality, P2P gossip',
        crate_core_resp: 'Accounts, bank, staking, slashing, distribution, governance',
        crate_storage_resp: 'Persistent state, IAVL Merkle tree, snapshots, state-sync',
        crate_vm_resp: 'EVM execution, gas metering, full opcode compatibility',
        crate_consensus_resp: 'EIP-1559 dynamic base fee market',
        crate_network_resp: 'Ethereum JSON-RPC layer for MetaMask, ethers.js, Hardhat',
        crate_node_resp: 'Node binary, chain loop, block production',
        arch_tx_lifecycle: '3.3 Transaction Lifecycle',
        tx_lifecycle_code: '1. User signs transaction (MetaMask / ethers.js)\n         |\n2. eth_sendRawTransaction -> JSON-RPC layer -> wrapped as Cosmos tx\n         |\n3. CheckTx validation: nonce (strict order per sender), balance, gas, chain ID\n         |\n4. Mempool, nonce-ordered per sender\n         |\n5. Gossip to peers via CometBFT P2P\n         |\n6. Block proposer includes txs from mempool\n         |\n7. EVM execution (go-ethereum): state transitions, contract calls\n         |\n8. 2/3+ of bonded stake precommits -> block committed\n         |\n9. Committed = FINAL. No confirmations, no reorgs\n         |\n10. Receipts and logs available via eth_getTransactionReceipt',
        arch_state: '3.4 State Management',
        arch_state_p1: 'NovaMoney persists state in a <strong>Merkle-ized IAVL store</strong> whose root hash every validator must agree on, while the EVM layer exposes the standard Ethereum roots:',
        arch_state_li1: '<strong>State Root</strong> &mdash; hash of all account balances, nonces, and storage',
        arch_state_li2: '<strong>Transactions Root</strong> &mdash; hash of all transactions in the block',
        arch_state_li3: '<strong>Receipts Root</strong> &mdash; hash of all execution receipts (logs, gas used, status)',
        arch_state_p2: 'State is persisted in LevelDB with periodic snapshots. New nodes join in minutes via state-sync &mdash; downloading a verified snapshot instead of replaying the whole chain.',

        // Consensus
        sec_consensus: '4. Consensus Mechanism',
        cons_pos: '4.1 Proof of Stake',
        cons_pos_p: 'Validators secure the network by bonding NVM through the on-chain staking module; delegators can stake to existing validators and share their rewards. Proof of Stake eliminates the energy waste of Proof of Work and aligns validator incentives with network health.',
        cons_selection: '4.2 Validator Selection',
        cons_selection_p: 'CometBFT selects block proposers in a deterministic rotation weighted by bonded stake. If a proposer misses its turn, consensus simply moves to the next round and another validator proposes &mdash; the chain never stalls waiting for a single node.',
        cons_finality: '4.3 Instant BFT Finality',
        cons_finality_p: 'A block is <strong>final</strong> the moment validators representing more than 2/3 of the bonded stake precommit it &mdash; every ~3 seconds. There are no confirmations to wait for and no reorganizations, ever. This was verified on the live network with fault-injection tests: with 2/3 of stake online the chain produces at full rate; below that threshold it halts safely instead of forking, and resumes within seconds once quorum returns.',
        cons_fork: '4.4 Fork Choice: Not Needed',
        cons_fork_p: 'CometBFT commits exactly one block per height &mdash; there are no competing chain tips, no uncle blocks and no fork-choice rule. Fork resolution is structurally impossible by design, not a recovery mechanism.',
        cons_slashing: '4.5 Slashing',
        th_offense: 'Offense',
        th_penalty: 'Penalty',
        th_detection: 'Detection',
        slash_double: 'Double signing',
        slash_double_pen: 'Stake slashed + permanent tombstone',
        slash_double_det: 'Two signatures for the same height',
        slash_inactive: 'Downtime',
        slash_inactive_pen: '~1% slash + temporary jail',
        slash_inactive_det: 'Missing too many blocks in a sliding window',
        cons_staking: '4.6 On-Chain Staking',
        cons_staking_p: 'Staking is managed by the Cosmos SDK staking module. Anyone can create a validator or delegate NVM to an existing one; the active set is formed by the top validators by bonded stake. Validators that misbehave are jailed automatically and can rejoin after the jail period with an unjail transaction.',

        // Tokenomics
        sec_tokenomics: '5. Tokenomics',
        token_supply: '5.1 Supply Parameters',
        token_max_supply: 'Max Supply',
        token_block_reward: 'Genesis Supply',
        token_daily_emission: 'NVM/day Emission (Year 1)',
        token_annual_emission: 'Community Tax on Rewards',
        token_genesis: '5.2 Genesis Distribution',
        chart_genesis: 'Genesis Allocation (10,000,000 NVM &mdash; 4.76% of Max Supply)',
        th_allocation: 'Allocation',
        th_amount: 'Amount',
        th_pct_max: '% of Max',
        th_purpose: 'Purpose',
        alloc_staking: 'Initial Validators',
        alloc_staking_purp: 'Bonded stake securing the network',
        alloc_validators: 'Initial Validators (x2)',
        alloc_validators_purp: 'Bootstrap network security',
        alloc_faucet: 'Faucet / Distribution',
        alloc_faucet_purp: 'User onboarding, airdrops',
        alloc_team: 'Team / Development',
        alloc_team_purp: 'Fund ongoing development',
        alloc_reserve: 'Strategic Reserve',
        alloc_reserve_purp: 'Partnerships, listings',
        alloc_total: 'Total Genesis',
        alloc_mining: 'Validator Rewards (Emission)',
        alloc_mining_purp: 'Minted progressively by the on-chain inflation module since Nov 4, 2026',
        token_emission: '5.3 Emission Schedule',
        token_emission_p: 'Emission went live on <strong>November 4, 2026</strong> (governance proposals #1 and #2). The inflation module mints once per day: <strong>10,800 NVM/day</strong> in the first year (~0.42 NVM per block at ~3.4 s blocks), and the yearly amount decreases by ~1.97% every year. There is no halving: unlike Bitcoin, the reward is never cut in half at once; it decreases a little every year, so half of the remaining supply is emitted in about 35 years. Because the curve is geometric, the total that can ever be emitted converges to the remaining ~200M NVM: supply approaches <strong>210,000,000 NVM</strong> but never exceeds it. 100% of emission goes to staking rewards (validators and delegators), minus the 2% community tax.',
        chart_emission: 'Circulating Supply Projection (on-chain parameters)',
        th_year: 'Year (date)',
        th_circulating: 'Circulating NVM',
        th_pct_supply: '% of Max Supply',
        th_mined: 'Emitted (cumulative)',
        year_genesis: '0 (Nov 2026)',
        token_production: '5.4 Live Network Parameters (Testnet)',
        chart_production: 'Emission Rate &mdash; Year 1',
        th_period: 'Parameter',
        th_blocks: 'Value (verified on-chain)',
        th_nvm_produced: 'NVM Produced',
        period_minute: 'Total supply (Nov 4, 2026)',
        period_hour: 'New emission (inflation module enabled)',
        period_day: 'Validator income',
        period_week: 'Community tax on rewards',
        period_month: 'Bonded stake',
        period_year: 'Average block time',
        token_fees: '5.5 Transaction Fees (EIP-1559)',
        token_fees_p: 'NovaMoney implements EIP-1559 dynamic fee pricing. Base fee adjusts automatically based on network utilization. Fees are not burned: the full fee (base + priority) is collected and distributed every block to validators and delegators in proportion to bonded stake, minus the 2% community tax.',
        th_operation: 'Operation',
        th_gas_cost: 'Gas Cost',
        th_fee_20gwei: 'Fee at 20 Gwei',
        th_approx_usd: 'Approx. USD',
        fee_transfer: 'NVM transfer',
        fee_erc20: 'ERC-20 transfer',
        fee_deploy: 'ERC-20 deploy',
        fee_defi: 'Complex DeFi tx',

        // Smart Contracts
        sec_smart_contracts: '6. Smart Contract Platform',
        sc_compat: '6.1 Full EVM Compatibility',
        sc_compat_p: 'NovaMoney executes the exact same bytecode as Ethereum. Any contract compiled with Solidity, Vyper, Huff, or any EVM-targeting language will run identically.',
        th_standard: 'Standard',
        th_support: 'Support',
        th_use_case: 'Use Case',
        support_full: 'Full',
        support_full_721: 'Full',
        support_full_1155: 'Full',
        support_full_4626: 'Full',
        sc_erc20_use: 'Fungible tokens, stablecoins',
        sc_erc721_use: 'NFTs, unique assets',
        sc_erc1155_use: 'Multi-token (gaming, collectibles)',
        sc_erc4626_use: 'Tokenized vaults (DeFi)',
        sc_tooling: '6.2 Developer Tooling',
        sc_tooling_p: 'Every Ethereum development tool works out of the box:',
        tool_metamask: 'Wallet &amp; signing',
        tool_hardhat: 'Test &amp; deploy',
        tool_foundry: 'Fast testing',
        tool_ethers: 'JS/TS integration',
        tool_oz: 'Audited libraries',

        // APIs
        sec_apis: '7. API &amp; Developer Experience',
        apis_p: 'NovaMoney exposes two public APIs; gRPC and CometBFT RPC are available when you run your own node:',
        th_port: 'Port',
        th_protocol: 'Protocol',
        th_use_case_api: 'Use Case',
        api_jsonrpc_use: 'MetaMask, ethers.js, standard Ethereum tooling (public: rpc.testnet.novamoney.io)',
        api_graphql_use: 'Staking, rewards, supply, inflation and governance (public: api.testnet.novamoney.io)',
        api_oracle_use: 'High-performance backend integrations (own node only)',
        api_indexer_use: 'Consensus state, validator set, raw blocks (own node only)',

        // Security
        sec_security: '8. Security',
        sec_lang_safety: '8.1 Battle-Tested Stack',
        sec_no_buffer: 'CometBFT',
        sec_no_buffer_p: 'BFT engine securing 50+ chains and billions in value',
        sec_no_uaf: 'Cosmos SDK',
        sec_no_uaf_p: 'Audited framework behind Cosmos Hub, Osmosis, dYdX',
        sec_no_race: 'go-ethereum EVM',
        sec_no_race_p: 'The most battle-tested EVM implementation in existence',
        sec_no_null: 'Fault-Injection Tested',
        sec_no_null_p: 'BFT halt and recovery verified on the live network',
        sec_protocol: '8.2 Protocol-Level Security',
        th_mechanism: 'Mechanism',
        th_protection: 'Protection',
        sec_mech_pos: 'PoS slashing',
        sec_prot_pos: 'Penalizes malicious validators',
        sec_mech_nonce: 'Nonce validation',
        sec_prot_nonce: 'Prevents transaction replay',
        sec_mech_chain: 'EIP-155 chain ID',
        sec_prot_chain: 'Prevents cross-chain replay',
        sec_mech_gas: 'Gas limits',
        sec_prot_gas: 'Prevents computational DoS',
        sec_mech_merkle: 'Merkle proofs',
        sec_prot_merkle: 'Enables state verification',
        sec_mech_libp2p: 'Encrypted P2P (CometBFT)',
        sec_prot_libp2p: 'Encrypted P2P communication',

        // Use Cases
        sec_use_cases: '9. Use Cases',
        uc_rwa: 'Real-World Assets (RWA)',
        uc_rwa_li1: 'Fractional property ownership (ERC-20)',
        uc_rwa_li2: 'On-chain bonds and securities',
        uc_rwa_li3: 'Commodity-backed tokens',
        uc_rwa_li4: 'Invoice factoring',
        uc_defi_li1: 'DEX (Uniswap-style AMMs)',
        uc_defi_li2: 'Lending &amp; borrowing',
        uc_defi_li3: 'Stablecoin protocols',
        uc_defi_li4: 'Yield aggregators',
        uc_enterprise: 'Enterprise',
        uc_ent_li1: 'Supply chain tracking',
        uc_ent_li2: 'Digital identity',
        uc_ent_li3: 'Voting &amp; governance',
        uc_ent_li4: 'Cross-border payments',
        uc_gaming: 'Gaming &amp; NFTs',
        uc_game_li1: 'In-game currencies (ERC-20)',
        uc_game_li2: 'NFT items (ERC-721)',
        uc_game_li3: 'Multi-token economies (ERC-1155)',
        uc_game_li4: 'On-chain game logic',

        // Roadmap
        sec_roadmap: '10. Roadmap',
        road_phase1: 'Phase 1 &mdash; Foundation <span class="tag-done">COMPLETED</span>',
        road_p1_li1: 'Core blockchain on Cosmos SDK + CometBFT',
        road_p1_li2: 'EVM execution via go-ethereum',
        road_p1_li3: 'Tendermint BFT Proof of Stake with instant finality',
        road_p1_li4: 'CometBFT P2P networking with state-sync',
        road_p1_li5: 'JSON-RPC server (22 methods, MetaMask compatible)',
        road_p1_li6: 'On-chain staking with slashing and jail',
        road_p1_li7: 'Block explorer and API dashboard',
        road_p1_li8: 'Public EVM JSON-RPC and Cosmos REST APIs',
        road_phase2: 'Phase 2 &mdash; Testnet <span class="tag-progress">IN PROGRESS</span>',
        road_p2_li1: 'Public testnet with 2 active validators (third validator, on a second datacenter, being restored)',
        road_p2_li2: 'Faucet web application',
        road_p2_li3: 'External security audit',
        road_p2_li4: 'Performance benchmarking (measured: 209 TPS peak, 125 sustained)',
        road_p2_li5: 'Documentation portal',
        road_phase3: 'Phase 3 &mdash; Mainnet <span class="tag-future">PLANNED</span>',
        road_p3_li1: 'Genesis ceremony with founding validators',
        road_p3_li2: 'Mainnet launch',
        road_p3_li3: 'Exchange listings',
        road_p3_li4: 'Bridge to Ethereum (wNVM <-> NVM)',
        road_phase4: 'Phase 4 &mdash; Ecosystem <span class="tag-future">PLANNED</span>',
        road_p4_li1: 'Developer grants program',
        road_p4_li2: 'DeFi protocol partnerships',
        road_p4_li3: 'RWA pilot projects',
        road_p4_li4: 'Mobile wallet',
        road_phase5: 'Phase 5 &mdash; Scale <span class="tag-future">PLANNED</span>',
        road_p5_li1: 'Validator set expansion beyond 100',
        road_p5_li2: 'Cross-chain bridges (Solana, Polkadot)',
        road_p5_li3: 'Light client implementation',
        road_p5_li4: 'EIP-4844 blob support for rollups',

        // Conclusion
        sec_conclusion: '11. Conclusion',
        conclusion_p1: 'NovaMoney is not another Ethereum fork with a new logo. It combines the two most battle-tested stacks in the industry &mdash; CometBFT BFT consensus and the go-ethereum EVM &mdash; into a fast, low-cost, fully Ethereum-compatible Layer 1 built for the long term.',
        conclusion_p2: 'With a 210 million token cap enforced on-chain by a decaying emission schedule, a Proof of Stake consensus that rewards honest participation, and full compatibility with the world\'s largest smart contract ecosystem, NovaMoney provides the infrastructure for the next generation of decentralized applications.',
        conclusion_p3: '<strong>The code is open. The rules are transparent. The network is ready.</strong>',
        btn_github: 'View on GitHub',
        btn_explorer: 'Block Explorer',
        btn_home: 'Home',

        // Footer
        footer_license: 'NovaMoney is open-source software released under the MIT / Apache-2.0 dual license.',
        footer_github: 'GitHub: <a href="https://github.com/SucrePro/redcripto">github.com/SucrePro/redcripto</a>',
        footer_rights: '&copy; 2026 NovaMoney. All rights reserved.'
    },
    es: {
        // Header
        subtitle: 'Una Blockchain Proof-of-Stake Compatible con EVM de Alto Rendimiento',
        version: 'Whitepaper v2.1 &mdash; Noviembre 2026',
        badge_rust: 'Cosmos SDK',
        badge_evm: 'Compatible con EVM',
        badge_pos: 'Proof of Stake',
        badge_supply: '210M Suministro Maximo',
        badge_blocks: 'Bloques de ~3s',

        // Nav
        nav_abstract: 'Resumen',
        nav_introduction: 'Introduccion',
        nav_design: 'Diseno',
        nav_architecture: 'Arquitectura',
        nav_consensus: 'Consenso',
        nav_tokenomics: 'Tokenomics',
        nav_smart_contracts: 'Contratos Inteligentes',
        nav_apis: 'APIs',
        nav_security: 'Seguridad',
        nav_use_cases: 'Casos de Uso',
        nav_roadmap: 'Hoja de Ruta',
        nav_conclusion: 'Conclusion',

        // Stats
        stat_max_supply: 'Suministro Maximo (NVM)',
        stat_block_time: 'Tiempo de Bloque',
        stat_avg_tx: 'Costo Promedio TX',
        stat_rust_crates: 'TPS pico (medido)',
        stat_emission: 'NVM/dia Emision (Ano 1)',

        // Abstract
        sec_abstract: 'Resumen',
        abstract_p1: 'NovaMoney es una blockchain de Capa 1 disenada para velocidad, bajo costo y compatibilidad total con el ecosistema Ethereum. Construida sobre Cosmos SDK con CometBFT &mdash; el stack de consenso BFT que asegura mas de 50 cadenas en produccion &mdash; y la EVM de go-ethereum, NovaMoney ofrece finalidad instantanea en ~3 segundos, tarifas de transaccion insignificantes e integracion perfecta con las herramientas existentes de Ethereum &mdash; MetaMask, Solidity, Hardhat, ethers.js y miles de contratos inteligentes desplegados.',
        abstract_p2: 'Con un suministro maximo de 210,000,000 NVM garantizado on-chain por una curva de emision decreciente &mdash; 10,800 NVM por dia el primer ano, bajando ~2% por ano y convergiendo al tope sin superarlo nunca &mdash; NovaMoney proporciona una politica monetaria predecible que recompensa la participacion a largo plazo mientras mantiene la seguridad de la red a traves del consenso Proof of Stake.',
        abstract_p3: 'NovaMoney esta disenada especificamente para la tokenizacion de activos del mundo real (RWA), finanzas descentralizadas (DeFi) y aplicaciones empresariales que exigen compatibilidad con Ethereum sin los costos de Ethereum.',

        // Introduction
        sec_introduction: '1. Introduccion',
        intro_problem: 'El Problema',
        intro_problem_p1: 'La industria blockchain enfrenta un trilema persistente: descentralizacion, seguridad y escalabilidad. Ethereum, la plataforma dominante de contratos inteligentes, logra una fuerte descentralizacion y seguridad pero sufre de altos costos de transaccion ($5&ndash;50+ por transaccion) y tiempos de bloque de 12 segundos que limitan su aplicabilidad para casos de uso cotidianos.',
        intro_problem_p2: 'Han surgido cadenas alternativas de Capa 1 &mdash; BSC, Avalanche, Solana &mdash; cada una haciendo diferentes concesiones. Sin embargo, la mayoria sacrifica la descentralizacion por velocidad, usa maquinas virtuales propietarias que fragmentan el ecosistema de desarrolladores, o carga con deuda tecnica de desarrollo rapido sin ingenieria rigurosa.',
        intro_solution: 'La Solucion',
        intro_solution_p1: 'NovaMoney toma un enfoque diferente: <strong>construir sobre la infraestructura mas probada de la industria y hacer bien los fundamentos.</strong>',
        intro_solution_p2: 'En lugar de reinventar el consenso desde cero, NovaMoney combina Cosmos SDK y CometBFT &mdash; el framework y motor BFT detras de Cosmos Hub, Osmosis, dYdX y docenas mas &mdash; con la EVM de go-ethereum, entregando compatibilidad total con Ethereum sobre un consenso tolerante a fallos bizantinos ya probado.',

        // Charts
        chart_tx_cost: 'Comparacion de Costos de Transaccion',
        chart_block_time: 'Comparacion de Tiempo de Bloque',
        cost_expensive: 'Costoso',
        cost_moderate: 'Moderado',
        cost_low: 'Bajo',
        cost_very_low: 'Muy Bajo',
        cost_near_zero: 'Casi Cero',

        // Design
        sec_design: '2. Filosofia de Diseno',
        design_compat: 'Compatibilidad con Ethereum Primero',
        design_compat_p: 'Cada decision de diseno prioriza la compatibilidad con el ecosistema Ethereum. Misma codificacion RLP, mismo formato de transaccion (EIP-155, EIP-1559, EIP-2718), misma API JSON-RPC, mismos opcodes EVM. Un desarrollador que conoce Ethereum ya conoce NovaMoney.',
        design_simple: 'Simplicidad Sobre Complejidad',
        design_simple_p: 'Una aplicacion modular de Cosmos SDK: cada capacidad &mdash; staking, slashing, EVM, fee market &mdash; es un modulo aislado y auditado. El nodo completo es un solo binario. La simplicidad reduce la superficie de ataque y acelera las auditorias.',
        design_perf: 'Rendimiento a Traves de la Ingenieria',
        design_perf_p: 'NovaMoney usa la EVM de go-ethereum para ejecucion, CometBFT para consenso y red, y un arbol Merkle IAVL con snapshots y state-sync. Cada componente es de grado de produccion y esta probado en batalla.',
        design_econ: 'Economia Sostenible',
        design_econ_p: 'Disenado para el largo plazo. Sin pre-minados mas alla de un genesis transparente de 10M, sin sorpresas inflacionarias: desde noviembre de 2026 el modulo de inflacion on-chain emite un calendario fijo y decreciente aprobado por gobernanza y acotado matematicamente por el tope de 210M. Reglas simples y transparentes.',

        // Architecture
        sec_architecture: '3. Arquitectura Tecnica',
        arch_overview: '3.1 Vision General del Sistema',
        arch_crypto_desc: 'secp256k1, keccak256, firmas',
        arch_core_desc: 'bloques, txs, cuentas',
        arch_storage_desc: 'Arbol IAVL, snapshots, pruning',
        arch_vm_desc: 'EVM de go-ethereum, EIP-1559',
        arch_consensus_name: 'Consenso',
        arch_consensus_desc: 'CometBFT, staking, slashing',
        arch_network_name: 'Red',
        arch_network_desc: 'CometBFT P2P, gossip, PEX',
        arch_rpc_name: 'Capa RPC',
        arch_rpc_desc: 'JSON-RPC (EVM) | RPC CometBFT | gRPC | REST (Cosmos)',
        arch_crate: '3.2 Arquitectura de Modulos',
        th_responsibility: 'Responsabilidad',
        th_dependencies: 'Dependencias',
        crate_crypto_resp: 'Consenso BFT: produccion de bloques, finalidad instantanea, gossip P2P',
        crate_core_resp: 'Cuentas, bank, staking, slashing, distribucion, gobernanza',
        crate_storage_resp: 'Estado persistente, arbol Merkle IAVL, snapshots, state-sync',
        crate_vm_resp: 'Ejecucion EVM, medicion de gas, compatibilidad total de opcodes',
        crate_consensus_resp: 'Mercado de tarifa base dinamica EIP-1559',
        crate_network_resp: 'Capa JSON-RPC de Ethereum para MetaMask, ethers.js, Hardhat',
        crate_node_resp: 'Binario del nodo, bucle de cadena, produccion de bloques',
        arch_tx_lifecycle: '3.3 Ciclo de Vida de una Transaccion',
        tx_lifecycle_code: '1. Usuario firma transaccion (MetaMask / ethers.js)\n         |\n2. eth_sendRawTransaction -> capa JSON-RPC -> envuelta como tx Cosmos\n         |\n3. Validacion CheckTx: nonce (orden estricto por sender), balance, gas, chain ID\n         |\n4. Mempool, ordenado por nonce por sender\n         |\n5. Gossip a peers via CometBFT P2P\n         |\n6. El proponente incluye txs del mempool\n         |\n7. Ejecucion EVM (go-ethereum): transiciones de estado, llamadas a contratos\n         |\n8. 2/3+ del stake hace precommit -> bloque confirmado\n         |\n9. Confirmado = FINAL. Sin confirmaciones extra, sin reorgs\n         |\n10. Recibos y logs disponibles via eth_getTransactionReceipt',
        arch_state: '3.4 Gestion de Estado',
        arch_state_p1: 'NovaMoney persiste el estado en un <strong>arbol Merkle IAVL</strong> cuyo hash raiz todos los validadores deben acordar, mientras la capa EVM expone las raices estandar de Ethereum:',
        arch_state_li1: '<strong>Raiz de Estado</strong> &mdash; hash de todos los saldos de cuentas, nonces y almacenamiento',
        arch_state_li2: '<strong>Raiz de Transacciones</strong> &mdash; hash de todas las transacciones en el bloque',
        arch_state_li3: '<strong>Raiz de Recibos</strong> &mdash; hash de todos los recibos de ejecucion (logs, gas usado, estado)',
        arch_state_p2: 'El estado se persiste en LevelDB con snapshots periodicos. Los nodos nuevos se unen en minutos via state-sync &mdash; descargando un snapshot verificado en lugar de reproducir toda la cadena.',

        // Consensus
        sec_consensus: '4. Mecanismo de Consenso',
        cons_pos: '4.1 Proof of Stake',
        cons_pos_p: 'Los validadores aseguran la red haciendo bonding de NVM a traves del modulo de staking on-chain; los delegadores pueden hacer stake con validadores existentes y compartir sus recompensas. Proof of Stake elimina el desperdicio energetico de Proof of Work y alinea los incentivos de los validadores con la salud de la red.',
        cons_selection: '4.2 Seleccion de Validadores',
        cons_selection_p: 'CometBFT selecciona los proponentes de bloques en una rotacion deterministica ponderada por stake. Si un proponente pierde su turno, el consenso simplemente pasa a la siguiente ronda y otro validador propone &mdash; la cadena nunca se detiene esperando a un solo nodo.',
        cons_finality: '4.3 Finalidad BFT Instantanea',
        cons_finality_p: 'Un bloque es <strong>final</strong> en el momento en que validadores que representan mas de 2/3 del stake en bonding lo confirman con precommit &mdash; cada ~3 segundos. No hay confirmaciones que esperar ni reorganizaciones, nunca. Esto se verifico en la red en vivo con tests de inyeccion de fallos: con 2/3 del stake en linea la cadena produce a ritmo completo; por debajo de ese umbral se detiene de forma segura en lugar de bifurcarse, y se reanuda en segundos cuando vuelve el quorum.',
        cons_fork: '4.4 Eleccion de Fork: Innecesaria',
        cons_fork_p: 'CometBFT confirma exactamente un bloque por altura &mdash; no hay puntas de cadena competidoras, ni bloques tio, ni regla de eleccion de fork. La resolucion de forks es estructuralmente imposible por diseno, no un mecanismo de recuperacion.',
        cons_slashing: '4.5 Penalizacion (Slashing)',
        th_offense: 'Ofensa',
        th_penalty: 'Penalizacion',
        th_detection: 'Deteccion',
        slash_double: 'Doble firma',
        slash_double_pen: 'Slash de stake + tombstone permanente',
        slash_double_det: 'Dos firmas para la misma altura',
        slash_inactive: 'Downtime (inactividad)',
        slash_inactive_pen: 'Slash de ~1% + jail temporal',
        slash_inactive_det: 'Perder demasiados bloques en una ventana deslizante',
        cons_staking: '4.6 Staking On-Chain',
        cons_staking_p: 'El staking lo gestiona el modulo de staking de Cosmos SDK. Cualquiera puede crear un validador o delegar NVM a uno existente; el set activo lo forman los validadores con mas stake en bonding. Los validadores que se comportan mal son encarcelados (jail) automaticamente y pueden reincorporarse tras el periodo de jail con una transaccion de unjail.',

        // Tokenomics
        sec_tokenomics: '5. Tokenomics',
        token_supply: '5.1 Parametros de Suministro',
        token_max_supply: 'Suministro Maximo',
        token_block_reward: 'Suministro Genesis',
        token_daily_emission: 'NVM/dia Emision (Ano 1)',
        token_annual_emission: 'Tax Comunitaria sobre Recompensas',
        token_genesis: '5.2 Distribucion Genesis',
        chart_genesis: 'Asignacion Genesis (10,000,000 NVM &mdash; 4.76% del Suministro Maximo)',
        th_allocation: 'Asignacion',
        th_amount: 'Cantidad',
        th_pct_max: '% del Max',
        th_purpose: 'Proposito',
        alloc_staking: 'Validadores Iniciales',
        alloc_staking_purp: 'Stake en bonding asegurando la red',
        alloc_validators: 'Validadores Iniciales (x2)',
        alloc_validators_purp: 'Arranque de seguridad de red',
        alloc_faucet: 'Faucet / Distribucion',
        alloc_faucet_purp: 'Incorporacion de usuarios, airdrops',
        alloc_team: 'Equipo / Desarrollo',
        alloc_team_purp: 'Financiar desarrollo continuo',
        alloc_reserve: 'Reserva Estrategica',
        alloc_reserve_purp: 'Alianzas, listados',
        alloc_total: 'Total Genesis',
        alloc_mining: 'Recompensas de Validadores (Emision)',
        alloc_mining_purp: 'Acunado progresivamente por el modulo de inflacion on-chain desde el 4 de noviembre de 2026',
        token_emission: '5.3 Calendario de Emision',
        token_emission_p: 'La emision se activo el <strong>4 de noviembre de 2026</strong> (propuestas de gobernanza #1 y #2). El modulo de inflacion acuna una vez al dia: <strong>10,800 NVM/dia</strong> el primer ano (~0.42 NVM por bloque con bloques de ~3.4 s), y la cantidad anual baja ~1.97% cada ano. No hay halving: a diferencia de Bitcoin, la recompensa nunca se reduce a la mitad de golpe; baja un poco cada ano, y la mitad del suministro restante se emite en unos 35 anos. Como la curva es geometrica, el total que se puede emitir converge a los ~200M NVM restantes: el suministro se acerca a <strong>210,000,000 NVM</strong> pero nunca lo supera. El 100% de la emision va a recompensas de staking (validadores y delegadores), menos la tax comunitaria del 2%.',
        chart_emission: 'Proyeccion de Suministro Circulante (parametros on-chain)',
        th_year: 'Ano (fecha)',
        th_circulating: 'NVM Circulante',
        th_pct_supply: '% del Suministro Maximo',
        th_mined: 'Emitido (acumulado)',
        year_genesis: '0 (Nov 2026)',
        token_production: '5.4 Parametros de la Red en Vivo (Testnet)',
        chart_production: 'Tasa de Emision &mdash; Ano 1',
        th_period: 'Parametro',
        th_blocks: 'Valor (verificado on-chain)',
        th_nvm_produced: 'NVM Producido',
        period_minute: 'Suministro total (4 nov 2026)',
        period_hour: 'Emision nueva (modulo de inflacion activo)',
        period_day: 'Ingreso de validadores',
        period_week: 'Tax comunitaria sobre recompensas',
        period_month: 'Stake en bonding',
        period_year: 'Tiempo de bloque promedio',
        token_fees: '5.5 Tarifas de Transaccion (EIP-1559)',
        token_fees_p: 'NovaMoney implementa el modelo de tarifas dinamicas EIP-1559. La tarifa base se ajusta automaticamente segun la utilizacion de la red. Las tarifas no se queman: la tarifa completa (base + prioridad) se recauda y se reparte en cada bloque entre validadores y delegadores en proporcion al stake, menos la tax comunitaria del 2%.',
        th_operation: 'Operacion',
        th_gas_cost: 'Costo de Gas',
        th_fee_20gwei: 'Tarifa a 20 Gwei',
        th_approx_usd: 'USD Aprox.',
        fee_transfer: 'Transferencia NVM',
        fee_erc20: 'Transferencia ERC-20',
        fee_deploy: 'Despliegue ERC-20',
        fee_defi: 'TX DeFi compleja',

        // Smart Contracts
        sec_smart_contracts: '6. Plataforma de Contratos Inteligentes',
        sc_compat: '6.1 Compatibilidad EVM Completa',
        sc_compat_p: 'NovaMoney ejecuta exactamente el mismo bytecode que Ethereum. Cualquier contrato compilado con Solidity, Vyper, Huff o cualquier lenguaje que apunte a EVM funcionara de manera identica.',
        th_standard: 'Estandar',
        th_support: 'Soporte',
        th_use_case: 'Caso de Uso',
        support_full: 'Completo',
        support_full_721: 'Completo',
        support_full_1155: 'Completo',
        support_full_4626: 'Completo',
        sc_erc20_use: 'Tokens fungibles, stablecoins',
        sc_erc721_use: 'NFTs, activos unicos',
        sc_erc1155_use: 'Multi-token (juegos, coleccionables)',
        sc_erc4626_use: 'Bovedas tokenizadas (DeFi)',
        sc_tooling: '6.2 Herramientas de Desarrollo',
        sc_tooling_p: 'Todas las herramientas de desarrollo de Ethereum funcionan directamente:',
        tool_metamask: 'Billetera y firmas',
        tool_hardhat: 'Pruebas y despliegue',
        tool_foundry: 'Pruebas rapidas',
        tool_ethers: 'Integracion JS/TS',
        tool_oz: 'Librerias auditadas',

        // APIs
        sec_apis: '7. API y Experiencia del Desarrollador',
        apis_p: 'NovaMoney expone dos APIs publicas; gRPC y CometBFT RPC estan disponibles al correr tu propio nodo:',
        th_port: 'Puerto',
        th_protocol: 'Protocolo',
        th_use_case_api: 'Caso de Uso',
        api_jsonrpc_use: 'MetaMask, ethers.js, herramientas estandar de Ethereum (publica: rpc.testnet.novamoney.io)',
        api_graphql_use: 'Staking, recompensas, suministro, inflacion y gobernanza (publica: api.testnet.novamoney.io)',
        api_oracle_use: 'Integraciones backend de alto rendimiento (solo nodo propio)',
        api_indexer_use: 'Estado de consenso, set de validadores, bloques crudos (solo nodo propio)',

        // Security
        sec_security: '8. Seguridad',
        sec_lang_safety: '8.1 Stack Probado en Batalla',
        sec_no_buffer: 'CometBFT',
        sec_no_buffer_p: 'Motor BFT que asegura 50+ cadenas y miles de millones en valor',
        sec_no_uaf: 'Cosmos SDK',
        sec_no_uaf_p: 'Framework auditado detras de Cosmos Hub, Osmosis, dYdX',
        sec_no_race: 'EVM de go-ethereum',
        sec_no_race_p: 'La implementacion de EVM mas probada que existe',
        sec_no_null: 'Probado con Inyeccion de Fallos',
        sec_no_null_p: 'Detencion y recuperacion BFT verificadas en la red en vivo',
        sec_protocol: '8.2 Seguridad a Nivel de Protocolo',
        th_mechanism: 'Mecanismo',
        th_protection: 'Proteccion',
        sec_mech_pos: 'Penalizacion PoS',
        sec_prot_pos: 'Penaliza validadores maliciosos',
        sec_mech_nonce: 'Validacion de nonce',
        sec_prot_nonce: 'Previene repeticion de transacciones',
        sec_mech_chain: 'EIP-155 chain ID',
        sec_prot_chain: 'Previene repeticion entre cadenas',
        sec_mech_gas: 'Limites de gas',
        sec_prot_gas: 'Previene DoS computacional',
        sec_mech_merkle: 'Pruebas Merkle',
        sec_prot_merkle: 'Permite verificacion de estado',
        sec_mech_libp2p: 'P2P cifrado (CometBFT)',
        sec_prot_libp2p: 'Comunicacion P2P encriptada',

        // Use Cases
        sec_use_cases: '9. Casos de Uso',
        uc_rwa: 'Activos del Mundo Real (RWA)',
        uc_rwa_li1: 'Propiedad fraccionada de inmuebles (ERC-20)',
        uc_rwa_li2: 'Bonos y valores en cadena',
        uc_rwa_li3: 'Tokens respaldados por materias primas',
        uc_rwa_li4: 'Factoraje de facturas',
        uc_defi_li1: 'DEX (AMMs estilo Uniswap)',
        uc_defi_li2: 'Prestamos y emprestitos',
        uc_defi_li3: 'Protocolos de stablecoins',
        uc_defi_li4: 'Agregadores de rendimiento',
        uc_enterprise: 'Empresarial',
        uc_ent_li1: 'Seguimiento de cadena de suministro',
        uc_ent_li2: 'Identidad digital',
        uc_ent_li3: 'Votacion y gobernanza',
        uc_ent_li4: 'Pagos transfronterizos',
        uc_gaming: 'Juegos y NFTs',
        uc_game_li1: 'Monedas dentro del juego (ERC-20)',
        uc_game_li2: 'Items NFT (ERC-721)',
        uc_game_li3: 'Economias multi-token (ERC-1155)',
        uc_game_li4: 'Logica de juego en cadena',

        // Roadmap
        sec_roadmap: '10. Hoja de Ruta',
        road_phase1: 'Fase 1 &mdash; Fundacion <span class="tag-done">COMPLETADO</span>',
        road_p1_li1: 'Blockchain core sobre Cosmos SDK + CometBFT',
        road_p1_li2: 'Ejecucion EVM via go-ethereum',
        road_p1_li3: 'Proof of Stake Tendermint BFT con finalidad instantanea',
        road_p1_li4: 'Red P2P CometBFT con state-sync',
        road_p1_li5: 'Servidor JSON-RPC (22 metodos, compatible con MetaMask)',
        road_p1_li6: 'Staking on-chain con slashing y jail',
        road_p1_li7: 'Explorador de bloques y panel de API',
        road_p1_li8: 'APIs publicas JSON-RPC EVM y REST de Cosmos',
        road_phase2: 'Fase 2 &mdash; Testnet <span class="tag-progress">EN PROGRESO</span>',
        road_p2_li1: 'Testnet publica con 2 validadores activos (tercer validador, en un segundo datacenter, en recuperacion)',
        road_p2_li2: 'Aplicacion web de faucet',
        road_p2_li3: 'Auditoria de seguridad externa',
        road_p2_li4: 'Benchmarking de rendimiento (medido: 209 TPS pico, 125 sostenido)',
        road_p2_li5: 'Portal de documentacion',
        road_phase3: 'Fase 3 &mdash; Mainnet <span class="tag-future">PLANIFICADO</span>',
        road_p3_li1: 'Ceremonia genesis con validadores fundadores',
        road_p3_li2: 'Lanzamiento de mainnet',
        road_p3_li3: 'Listados en exchanges',
        road_p3_li4: 'Puente a Ethereum (wNVM <-> NVM)',
        road_phase4: 'Fase 4 &mdash; Ecosistema <span class="tag-future">PLANIFICADO</span>',
        road_p4_li1: 'Programa de becas para desarrolladores',
        road_p4_li2: 'Alianzas con protocolos DeFi',
        road_p4_li3: 'Proyectos piloto de RWA',
        road_p4_li4: 'Billetera movil',
        road_phase5: 'Fase 5 &mdash; Escala <span class="tag-future">PLANIFICADO</span>',
        road_p5_li1: 'Expansion del conjunto de validadores mas alla de 100',
        road_p5_li2: 'Puentes entre cadenas (Solana, Polkadot)',
        road_p5_li3: 'Implementacion de cliente ligero',
        road_p5_li4: 'Soporte EIP-4844 blob para rollups',

        // Conclusion
        sec_conclusion: '11. Conclusion',
        conclusion_p1: 'NovaMoney no es otro fork de Ethereum con un logo nuevo. Combina los dos stacks mas probados de la industria &mdash; el consenso BFT de CometBFT y la EVM de go-ethereum &mdash; en una Capa 1 rapida, de bajo costo y totalmente compatible con Ethereum, construida para el largo plazo.',
        conclusion_p2: 'Con un tope de 210 millones de tokens garantizado on-chain por un calendario de emision decreciente, un consenso Proof of Stake que recompensa la participacion honesta y compatibilidad total con el ecosistema de contratos inteligentes mas grande del mundo, NovaMoney proporciona la infraestructura para la proxima generacion de aplicaciones descentralizadas.',
        conclusion_p3: '<strong>El codigo es abierto. Las reglas son transparentes. La red esta lista.</strong>',
        btn_github: 'Ver en GitHub',
        btn_explorer: 'Explorador de Bloques',
        btn_home: 'Inicio',

        // Footer
        footer_license: 'NovaMoney es software de codigo abierto publicado bajo la licencia dual MIT / Apache-2.0.',
        footer_github: 'GitHub: <a href="https://github.com/SucrePro/redcripto">github.com/SucrePro/redcripto</a>',
        footer_rights: '&copy; 2026 NovaMoney. Todos los derechos reservados.'
    },
    pt: {
        // Header
        subtitle: 'Uma Blockchain Proof-of-Stake Compativel com EVM de Alto Desempenho',
        version: 'Whitepaper v2.1 &mdash; Novembro 2026',
        badge_rust: 'Cosmos SDK',
        badge_evm: 'Compativel com EVM',
        badge_pos: 'Proof of Stake',
        badge_supply: '210M Fornecimento Maximo',
        badge_blocks: 'Blocos de ~3s',

        // Nav
        nav_abstract: 'Resumo',
        nav_introduction: 'Introducao',
        nav_design: 'Design',
        nav_architecture: 'Arquitetura',
        nav_consensus: 'Consenso',
        nav_tokenomics: 'Tokenomics',
        nav_smart_contracts: 'Contratos Inteligentes',
        nav_apis: 'APIs',
        nav_security: 'Seguranca',
        nav_use_cases: 'Casos de Uso',
        nav_roadmap: 'Roteiro',
        nav_conclusion: 'Conclusao',

        // Stats
        stat_max_supply: 'Fornecimento Maximo (NVM)',
        stat_block_time: 'Tempo de Bloco',
        stat_avg_tx: 'Custo Medio TX',
        stat_rust_crates: 'TPS de pico (medido)',
        stat_emission: 'NVM/dia Emissao (Ano 1)',

        // Abstract
        sec_abstract: 'Resumo',
        abstract_p1: 'NovaMoney e uma blockchain de Camada 1 projetada para velocidade, baixo custo e compatibilidade total com o ecossistema Ethereum. Construida sobre Cosmos SDK com CometBFT &mdash; o stack de consenso BFT que protege mais de 50 cadeias em producao &mdash; e a EVM do go-ethereum, NovaMoney oferece finalidade instantanea em ~3 segundos, taxas de transacao insignificantes e integracao perfeita com as ferramentas existentes do Ethereum &mdash; MetaMask, Solidity, Hardhat, ethers.js e milhares de contratos inteligentes implantados.',
        abstract_p2: 'Com um fornecimento maximo de 210.000.000 NVM garantido on-chain por uma curva de emissao decrescente &mdash; 10.800 NVM por dia no primeiro ano, caindo ~2% ao ano e convergindo ao teto sem nunca ultrapassa-lo &mdash; NovaMoney fornece uma politica monetaria previsivel que recompensa a participacao de longo prazo enquanto mantem a seguranca da rede atraves do consenso Proof of Stake.',
        abstract_p3: 'NovaMoney foi construida especificamente para tokenizacao de ativos do mundo real (RWA), financas descentralizadas (DeFi) e aplicacoes empresariais que exigem compatibilidade com Ethereum sem os custos do Ethereum.',

        // Introduction
        sec_introduction: '1. Introducao',
        intro_problem: 'O Problema',
        intro_problem_p1: 'A industria blockchain enfrenta um trilema persistente: descentralizacao, seguranca e escalabilidade. Ethereum, a plataforma dominante de contratos inteligentes, alcanca forte descentralizacao e seguranca, mas sofre com altos custos de transacao ($5&ndash;50+ por transacao) e tempos de bloco de 12 segundos que limitam sua aplicabilidade para casos de uso cotidianos.',
        intro_problem_p2: 'Cadeias alternativas de Camada 1 surgiram &mdash; BSC, Avalanche, Solana &mdash; cada uma fazendo diferentes compensacoes. No entanto, a maioria sacrifica a descentralizacao pela velocidade, usa maquinas virtuais proprietarias que fragmentam o ecossistema de desenvolvedores, ou carrega a divida tecnica de desenvolvimento rapido sem engenharia rigorosa.',
        intro_solution: 'A Solucao',
        intro_solution_p1: 'NovaMoney adota uma abordagem diferente: <strong>construir sobre a infraestrutura mais comprovada da industria e acertar nos fundamentos.</strong>',
        intro_solution_p2: 'Em vez de reinventar o consenso do zero, NovaMoney combina Cosmos SDK e CometBFT &mdash; o framework e motor BFT por tras de Cosmos Hub, Osmosis, dYdX e dezenas de outras &mdash; com a EVM do go-ethereum, entregando compatibilidade total com Ethereum sobre um consenso tolerante a falhas bizantinas ja comprovado.',

        // Charts
        chart_tx_cost: 'Comparacao de Custos de Transacao',
        chart_block_time: 'Comparacao de Tempo de Bloco',
        cost_expensive: 'Caro',
        cost_moderate: 'Moderado',
        cost_low: 'Baixo',
        cost_very_low: 'Muito Baixo',
        cost_near_zero: 'Quase Zero',

        // Design
        sec_design: '2. Filosofia de Design',
        design_compat: 'Compatibilidade com Ethereum em Primeiro Lugar',
        design_compat_p: 'Cada decisao de design prioriza a compatibilidade com o ecossistema Ethereum. Mesma codificacao RLP, mesmo formato de transacao (EIP-155, EIP-1559, EIP-2718), mesma API JSON-RPC, mesmos opcodes EVM. Um desenvolvedor que conhece Ethereum ja conhece NovaMoney.',
        design_simple: 'Simplicidade Sobre Complexidade',
        design_simple_p: 'Uma aplicacao modular de Cosmos SDK: cada capacidade &mdash; staking, slashing, EVM, fee market &mdash; e um modulo isolado e auditado. O no completo e um unico binario. A simplicidade reduz a superficie de ataque e acelera as auditorias.',
        design_perf: 'Desempenho Atraves da Engenharia',
        design_perf_p: 'NovaMoney usa a EVM do go-ethereum para execucao, CometBFT para consenso e rede, e uma arvore Merkle IAVL com snapshots e state-sync. Cada componente e de nivel de producao e comprovado em batalha.',
        design_econ: 'Economia Sustentavel',
        design_econ_p: 'Projetado para o longo prazo. Sem pre-mineracao alem de um genesis transparente de 10M, sem surpresas inflacionarias: desde novembro de 2026 o modulo de inflacao on-chain emite um cronograma fixo e decrescente aprovado por governanca e limitado matematicamente pelo teto de 210M. Regras simples e transparentes.',

        // Architecture
        sec_architecture: '3. Arquitetura Tecnica',
        arch_overview: '3.1 Visao Geral do Sistema',
        arch_crypto_desc: 'secp256k1, keccak256, assinaturas',
        arch_core_desc: 'blocos, txs, contas',
        arch_storage_desc: 'Arvore IAVL, snapshots, pruning',
        arch_vm_desc: 'EVM do go-ethereum, EIP-1559',
        arch_consensus_name: 'Consenso',
        arch_consensus_desc: 'CometBFT, staking, slashing',
        arch_network_name: 'Rede',
        arch_network_desc: 'CometBFT P2P, gossip, PEX',
        arch_rpc_name: 'Camada RPC',
        arch_rpc_desc: 'JSON-RPC (EVM) | RPC CometBFT | gRPC | REST (Cosmos)',
        arch_crate: '3.2 Arquitetura de Modulos',
        th_responsibility: 'Responsabilidade',
        th_dependencies: 'Dependencias',
        crate_crypto_resp: 'Consenso BFT: producao de blocos, finalidade instantanea, gossip P2P',
        crate_core_resp: 'Contas, bank, staking, slashing, distribuicao, governanca',
        crate_storage_resp: 'Estado persistente, arvore Merkle IAVL, snapshots, state-sync',
        crate_vm_resp: 'Execucao EVM, medicao de gas, compatibilidade total de opcodes',
        crate_consensus_resp: 'Mercado de taxa base dinamica EIP-1559',
        crate_network_resp: 'Camada JSON-RPC do Ethereum para MetaMask, ethers.js, Hardhat',
        crate_node_resp: 'Binario do no, loop de cadeia, producao de blocos',
        arch_tx_lifecycle: '3.3 Ciclo de Vida de uma Transacao',
        tx_lifecycle_code: '1. Usuario assina transacao (MetaMask / ethers.js)\n         |\n2. eth_sendRawTransaction -> camada JSON-RPC -> envolvida como tx Cosmos\n         |\n3. Validacao CheckTx: nonce (ordem estrita por sender), saldo, gas, chain ID\n         |\n4. Mempool, ordenado por nonce por sender\n         |\n5. Gossip para peers via CometBFT P2P\n         |\n6. O proponente inclui txs do mempool\n         |\n7. Execucao EVM (go-ethereum): transicoes de estado, chamadas de contratos\n         |\n8. 2/3+ do stake faz precommit -> bloco confirmado\n         |\n9. Confirmado = FINAL. Sem confirmacoes extras, sem reorgs\n         |\n10. Recibos e logs disponiveis via eth_getTransactionReceipt',
        arch_state: '3.4 Gerenciamento de Estado',
        arch_state_p1: 'NovaMoney persiste o estado em uma <strong>arvore Merkle IAVL</strong> cujo hash raiz todos os validadores devem acordar, enquanto a camada EVM expoe as raizes padrao do Ethereum:',
        arch_state_li1: '<strong>Raiz de Estado</strong> &mdash; hash de todos os saldos de contas, nonces e armazenamento',
        arch_state_li2: '<strong>Raiz de Transacoes</strong> &mdash; hash de todas as transacoes no bloco',
        arch_state_li3: '<strong>Raiz de Recibos</strong> &mdash; hash de todos os recibos de execucao (logs, gas usado, status)',
        arch_state_p2: 'O estado e persistido em LevelDB com snapshots periodicos. Novos nos entram em minutos via state-sync &mdash; baixando um snapshot verificado em vez de reproduzir toda a cadeia.',

        // Consensus
        sec_consensus: '4. Mecanismo de Consenso',
        cons_pos: '4.1 Proof of Stake',
        cons_pos_p: 'Os validadores protegem a rede fazendo bonding de NVM atraves do modulo de staking on-chain; os delegadores podem fazer stake em validadores existentes e compartilhar suas recompensas. Proof of Stake elimina o desperdicio energetico do Proof of Work e alinha os incentivos dos validadores com a saude da rede.',
        cons_selection: '4.2 Selecao de Validadores',
        cons_selection_p: 'CometBFT seleciona os proponentes de blocos em uma rotacao deterministica ponderada por stake. Se um proponente perde sua vez, o consenso simplesmente passa para a proxima rodada e outro validador propoe &mdash; a cadeia nunca trava esperando um unico no.',
        cons_finality: '4.3 Finalidade BFT Instantanea',
        cons_finality_p: 'Um bloco e <strong>final</strong> no momento em que validadores representando mais de 2/3 do stake em bonding o confirmam com precommit &mdash; a cada ~3 segundos. Nao ha confirmacoes para esperar nem reorganizacoes, nunca. Isso foi verificado na rede ao vivo com testes de injecao de falhas: com 2/3 do stake online a cadeia produz em ritmo completo; abaixo desse limiar ela para com seguranca em vez de bifurcar, e retoma em segundos quando o quorum retorna.',
        cons_fork: '4.4 Escolha de Fork: Desnecessaria',
        cons_fork_p: 'CometBFT confirma exatamente um bloco por altura &mdash; nao ha pontas de cadeia concorrentes, nem blocos tio, nem regra de escolha de fork. A resolucao de forks e estruturalmente impossivel por design, nao um mecanismo de recuperacao.',
        cons_slashing: '4.5 Penalizacao (Slashing)',
        th_offense: 'Ofensa',
        th_penalty: 'Penalidade',
        th_detection: 'Deteccao',
        slash_double: 'Dupla assinatura',
        slash_double_pen: 'Slash de stake + tombstone permanente',
        slash_double_det: 'Duas assinaturas para a mesma altura',
        slash_inactive: 'Downtime (inatividade)',
        slash_inactive_pen: 'Slash de ~1% + jail temporario',
        slash_inactive_det: 'Perder blocos demais em uma janela deslizante',
        cons_staking: '4.6 Staking On-Chain',
        cons_staking_p: 'O staking e gerenciado pelo modulo de staking do Cosmos SDK. Qualquer um pode criar um validador ou delegar NVM a um existente; o conjunto ativo e formado pelos validadores com mais stake em bonding. Validadores que se comportam mal sao presos (jail) automaticamente e podem retornar apos o periodo de jail com uma transacao de unjail.',

        // Tokenomics
        sec_tokenomics: '5. Tokenomics',
        token_supply: '5.1 Parametros de Fornecimento',
        token_max_supply: 'Fornecimento Maximo',
        token_block_reward: 'Fornecimento Genesis',
        token_daily_emission: 'NVM/dia Emissao (Ano 1)',
        token_annual_emission: 'Taxa Comunitaria sobre Recompensas',
        token_genesis: '5.2 Distribuicao Genesis',
        chart_genesis: 'Alocacao Genesis (10.000.000 NVM &mdash; 4,76% do Fornecimento Maximo)',
        th_allocation: 'Alocacao',
        th_amount: 'Quantidade',
        th_pct_max: '% do Max',
        th_purpose: 'Proposito',
        alloc_staking: 'Validadores Iniciais',
        alloc_staking_purp: 'Stake em bonding protegendo a rede',
        alloc_validators: 'Validadores Iniciais (x2)',
        alloc_validators_purp: 'Inicializacao da seguranca da rede',
        alloc_faucet: 'Faucet / Distribuicao',
        alloc_faucet_purp: 'Integracao de usuarios, airdrops',
        alloc_team: 'Equipe / Desenvolvimento',
        alloc_team_purp: 'Financiar desenvolvimento continuo',
        alloc_reserve: 'Reserva Estrategica',
        alloc_reserve_purp: 'Parcerias, listagens',
        alloc_total: 'Total Genesis',
        alloc_mining: 'Recompensas de Validadores (Emissao)',
        alloc_mining_purp: 'Cunhado progressivamente pelo modulo de inflacao on-chain desde 4 de novembro de 2026',
        token_emission: '5.3 Cronograma de Emissao',
        token_emission_p: 'A emissao foi ativada em <strong>4 de novembro de 2026</strong> (propostas de governanca #1 e #2). O modulo de inflacao cunha uma vez por dia: <strong>10.800 NVM/dia</strong> no primeiro ano (~0,42 NVM por bloco com blocos de ~3,4 s), e a quantidade anual cai ~1,97% a cada ano. Nao ha halving: diferente do Bitcoin, a recompensa nunca e cortada pela metade de uma vez; cai um pouco a cada ano, e metade do fornecimento restante e emitida em cerca de 35 anos. Como a curva e geometrica, o total que pode ser emitido converge aos ~200M NVM restantes: o fornecimento se aproxima de <strong>210.000.000 NVM</strong> mas nunca o ultrapassa. 100% da emissao vai para recompensas de staking (validadores e delegadores), menos a taxa comunitaria de 2%.',
        chart_emission: 'Projecao de Fornecimento Circulante (parametros on-chain)',
        th_year: 'Ano (data)',
        th_circulating: 'NVM Circulante',
        th_pct_supply: '% do Fornecimento Maximo',
        th_mined: 'Emitido (acumulado)',
        year_genesis: '0 (Nov 2026)',
        token_production: '5.4 Parametros da Rede ao Vivo (Testnet)',
        chart_production: 'Taxa de Emissao &mdash; Ano 1',
        th_period: 'Parametro',
        th_blocks: 'Valor (verificado on-chain)',
        th_nvm_produced: 'NVM Produzido',
        period_minute: 'Fornecimento total (4 nov 2026)',
        period_hour: 'Emissao nova (modulo de inflacao ativo)',
        period_day: 'Renda dos validadores',
        period_week: 'Taxa comunitaria sobre recompensas',
        period_month: 'Stake em bonding',
        period_year: 'Tempo de bloco medio',
        token_fees: '5.5 Taxas de Transacao (EIP-1559)',
        token_fees_p: 'NovaMoney implementa o modelo de taxas dinamicas EIP-1559. A taxa base se ajusta automaticamente com base na utilizacao da rede. As taxas nao sao queimadas: a taxa completa (base + prioridade) e coletada e distribuida a cada bloco entre validadores e delegadores na proporcao do stake, menos a taxa comunitaria de 2%.',
        th_operation: 'Operacao',
        th_gas_cost: 'Custo de Gas',
        th_fee_20gwei: 'Taxa a 20 Gwei',
        th_approx_usd: 'USD Aprox.',
        fee_transfer: 'Transferencia NVM',
        fee_erc20: 'Transferencia ERC-20',
        fee_deploy: 'Deploy ERC-20',
        fee_defi: 'TX DeFi complexa',

        // Smart Contracts
        sec_smart_contracts: '6. Plataforma de Contratos Inteligentes',
        sc_compat: '6.1 Compatibilidade EVM Completa',
        sc_compat_p: 'NovaMoney executa exatamente o mesmo bytecode que Ethereum. Qualquer contrato compilado com Solidity, Vyper, Huff ou qualquer linguagem que compile para EVM funcionara de forma identica.',
        th_standard: 'Padrao',
        th_support: 'Suporte',
        th_use_case: 'Caso de Uso',
        support_full: 'Completo',
        support_full_721: 'Completo',
        support_full_1155: 'Completo',
        support_full_4626: 'Completo',
        sc_erc20_use: 'Tokens fungiveis, stablecoins',
        sc_erc721_use: 'NFTs, ativos unicos',
        sc_erc1155_use: 'Multi-token (jogos, colecionaveis)',
        sc_erc4626_use: 'Cofres tokenizados (DeFi)',
        sc_tooling: '6.2 Ferramentas de Desenvolvimento',
        sc_tooling_p: 'Todas as ferramentas de desenvolvimento Ethereum funcionam imediatamente:',
        tool_metamask: 'Carteira e assinaturas',
        tool_hardhat: 'Testes e deploy',
        tool_foundry: 'Testes rapidos',
        tool_ethers: 'Integracao JS/TS',
        tool_oz: 'Bibliotecas auditadas',

        // APIs
        sec_apis: '7. API e Experiencia do Desenvolvedor',
        apis_p: 'NovaMoney expoe duas APIs publicas; gRPC e CometBFT RPC estao disponiveis ao rodar seu proprio no:',
        th_port: 'Porta',
        th_protocol: 'Protocolo',
        th_use_case_api: 'Caso de Uso',
        api_jsonrpc_use: 'MetaMask, ethers.js, ferramentas padrao Ethereum (publica: rpc.testnet.novamoney.io)',
        api_graphql_use: 'Staking, recompensas, fornecimento, inflacao e governanca (publica: api.testnet.novamoney.io)',
        api_oracle_use: 'Integracoes backend de alto desempenho (somente no proprio)',
        api_indexer_use: 'Estado de consenso, conjunto de validadores, blocos brutos (somente no proprio)',

        // Security
        sec_security: '8. Seguranca',
        sec_lang_safety: '8.1 Stack Comprovado em Batalha',
        sec_no_buffer: 'CometBFT',
        sec_no_buffer_p: 'Motor BFT que protege 50+ cadeias e bilhoes em valor',
        sec_no_uaf: 'Cosmos SDK',
        sec_no_uaf_p: 'Framework auditado por tras de Cosmos Hub, Osmosis, dYdX',
        sec_no_race: 'EVM do go-ethereum',
        sec_no_race_p: 'A implementacao de EVM mais comprovada que existe',
        sec_no_null: 'Testado com Injecao de Falhas',
        sec_no_null_p: 'Parada e recuperacao BFT verificadas na rede ao vivo',
        sec_protocol: '8.2 Seguranca a Nivel de Protocolo',
        th_mechanism: 'Mecanismo',
        th_protection: 'Protecao',
        sec_mech_pos: 'Penalizacao PoS',
        sec_prot_pos: 'Penaliza validadores maliciosos',
        sec_mech_nonce: 'Validacao de nonce',
        sec_prot_nonce: 'Previne replay de transacoes',
        sec_mech_chain: 'EIP-155 chain ID',
        sec_prot_chain: 'Previne replay entre cadeias',
        sec_mech_gas: 'Limites de gas',
        sec_prot_gas: 'Previne DoS computacional',
        sec_mech_merkle: 'Provas Merkle',
        sec_prot_merkle: 'Permite verificacao de estado',
        sec_mech_libp2p: 'P2P criptografado (CometBFT)',
        sec_prot_libp2p: 'Comunicacao P2P criptografada',

        // Use Cases
        sec_use_cases: '9. Casos de Uso',
        uc_rwa: 'Ativos do Mundo Real (RWA)',
        uc_rwa_li1: 'Propriedade fracionada de imoveis (ERC-20)',
        uc_rwa_li2: 'Titulos e valores mobiliarios on-chain',
        uc_rwa_li3: 'Tokens lastreados em commodities',
        uc_rwa_li4: 'Factoring de faturas',
        uc_defi_li1: 'DEX (AMMs estilo Uniswap)',
        uc_defi_li2: 'Emprestimos e financiamentos',
        uc_defi_li3: 'Protocolos de stablecoins',
        uc_defi_li4: 'Agregadores de rendimento',
        uc_enterprise: 'Empresarial',
        uc_ent_li1: 'Rastreamento de cadeia de suprimentos',
        uc_ent_li2: 'Identidade digital',
        uc_ent_li3: 'Votacao e governanca',
        uc_ent_li4: 'Pagamentos internacionais',
        uc_gaming: 'Jogos e NFTs',
        uc_game_li1: 'Moedas dentro do jogo (ERC-20)',
        uc_game_li2: 'Itens NFT (ERC-721)',
        uc_game_li3: 'Economias multi-token (ERC-1155)',
        uc_game_li4: 'Logica de jogo on-chain',

        // Roadmap
        sec_roadmap: '10. Roteiro',
        road_phase1: 'Fase 1 &mdash; Fundacao <span class="tag-done">CONCLUIDO</span>',
        road_p1_li1: 'Blockchain core sobre Cosmos SDK + CometBFT',
        road_p1_li2: 'Execucao EVM via go-ethereum',
        road_p1_li3: 'Proof of Stake Tendermint BFT com finalidade instantanea',
        road_p1_li4: 'Rede P2P CometBFT com state-sync',
        road_p1_li5: 'Servidor JSON-RPC (22 metodos, compativel com MetaMask)',
        road_p1_li6: 'Staking on-chain com slashing e jail',
        road_p1_li7: 'Explorador de blocos e painel de API',
        road_p1_li8: 'APIs publicas JSON-RPC EVM e REST do Cosmos',
        road_phase2: 'Fase 2 &mdash; Testnet <span class="tag-progress">EM ANDAMENTO</span>',
        road_p2_li1: 'Testnet publica com 2 validadores ativos (terceiro validador, em um segundo datacenter, em recuperacao)',
        road_p2_li2: 'Aplicacao web de faucet',
        road_p2_li3: 'Auditoria de seguranca externa',
        road_p2_li4: 'Benchmarking de desempenho (medido: 209 TPS pico, 125 sustentado)',
        road_p2_li5: 'Portal de documentacao',
        road_phase3: 'Fase 3 &mdash; Mainnet <span class="tag-future">PLANEJADO</span>',
        road_p3_li1: 'Cerimonia genesis com validadores fundadores',
        road_p3_li2: 'Lancamento da mainnet',
        road_p3_li3: 'Listagem em exchanges',
        road_p3_li4: 'Ponte para Ethereum (wNVM <-> NVM)',
        road_phase4: 'Fase 4 &mdash; Ecossistema <span class="tag-future">PLANEJADO</span>',
        road_p4_li1: 'Programa de bolsas para desenvolvedores',
        road_p4_li2: 'Parcerias com protocolos DeFi',
        road_p4_li3: 'Projetos piloto de RWA',
        road_p4_li4: 'Carteira mobile',
        road_phase5: 'Fase 5 &mdash; Escala <span class="tag-future">PLANEJADO</span>',
        road_p5_li1: 'Expansao do conjunto de validadores alem de 100',
        road_p5_li2: 'Pontes entre cadeias (Solana, Polkadot)',
        road_p5_li3: 'Implementacao de cliente leve',
        road_p5_li4: 'Suporte EIP-4844 blob para rollups',

        // Conclusion
        sec_conclusion: '11. Conclusao',
        conclusion_p1: 'NovaMoney nao e mais um fork do Ethereum com um logo novo. Combina os dois stacks mais comprovados da industria &mdash; o consenso BFT do CometBFT e a EVM do go-ethereum &mdash; em uma Camada 1 rapida, de baixo custo e totalmente compativel com Ethereum, construida para o longo prazo.',
        conclusion_p2: 'Com um teto de 210 milhoes de tokens garantido on-chain por um cronograma de emissao decrescente, um consenso Proof of Stake que recompensa a participacao honesta e compatibilidade total com o maior ecossistema de contratos inteligentes do mundo, NovaMoney fornece a infraestrutura para a proxima geracao de aplicacoes descentralizadas.',
        conclusion_p3: '<strong>O codigo e aberto. As regras sao transparentes. A rede esta pronta.</strong>',
        btn_github: 'Ver no GitHub',
        btn_explorer: 'Explorador de Blocos',
        btn_home: 'Inicio',

        // Footer
        footer_license: 'NovaMoney e um software de codigo aberto lancado sob a licenca dupla MIT / Apache-2.0.',
        footer_github: 'GitHub: <a href="https://github.com/SucrePro/redcripto">github.com/SucrePro/redcripto</a>',
        footer_rights: '&copy; 2026 NovaMoney. Todos os direitos reservados.'
    }
};

function setLang(lang) {
    currentLang = lang;
    localStorage.setItem('wp-lang', lang);
    // Update dropdown
    const labels = {en: 'EN', es: 'ES', pt: 'PT'};
    const curr = document.getElementById('langCurrent');
    if (curr) curr.textContent = labels[lang] || 'EN';
    document.querySelectorAll('.lang-dropdown-menu button').forEach(b => b.classList.remove('active'));
    document.getElementById('btn-en')?.classList.toggle('active', lang === 'en');
    document.getElementById('btn-es')?.classList.toggle('active', lang === 'es');
    document.getElementById('btn-pt')?.classList.toggle('active', lang === 'pt');
    document.getElementById('langDropdown')?.classList.remove('open');
    // Mobile menu
    document.getElementById('mob-en')?.classList.toggle('active', lang === 'en');
    document.getElementById('mob-es')?.classList.toggle('active', lang === 'es');
    document.getElementById('mob-pt')?.classList.toggle('active', lang === 'pt');
    // Apply translations
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (translations[lang][key]) {
            el.innerHTML = translations[lang][key];
        }
    });
}

// Close dropdown on click outside
document.addEventListener('click', (e) => {
    const dd = document.getElementById('langDropdown');
    if (dd && !dd.contains(e.target)) dd.classList.remove('open');
});

// Apply on load
document.addEventListener('DOMContentLoaded', () => setLang(currentLang));
