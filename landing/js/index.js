/* Moved out of index.html for a strict CSP (CN-005b). */
// ── i18n translations ──
const i18n = {
en: {
    nav_features: "Features", nav_developers: "Developers", nav_connect: "Connect", nav_about: "About", nav_whitepaper: "Whitepaper", btn_faucet: "Get test NVM (Faucet)", nav_investors: "Investors", btn_classic_explorer: "Classic Explorer", inv_tag: "Investors", inv_title: "Investor Dossier", inv_subtitle: "Technical architecture, tokenomics, roadmap and the private round of the NovaMoney mainnet, in one document.", inv_btn_es: "Dossier (Spanish)", inv_btn_en: "Dossier (English)", inv_note: "This site is the testnet: testnet NVM have no economic value. The dossier describes the planned mainnet and its private round.",
    hero_badge: "Layer 1 Blockchain — Powered by Cosmos SDK",
    hero_title: 'The Future of<br><span>Digital Finance</span>',
    hero_desc: "NovaMoney is a high-performance EVM-compatible blockchain with instant BFT finality in ~3 seconds, near-zero fees, and full Ethereum tooling support.",
    hero_cta1: "Connect Wallet", hero_cta2: "Read Whitepaper",
    stat_blocktime: "Block Time", stat_fee: "Avg Transaction Fee", stat_supply: "Max Supply", stat_evm: "EVM Compatible", stat_consensus: "Consensus",
    feat_tag: "Why NovaMoney", feat_title: "Built Different", feat_subtitle: "Built on the battle-tested Cosmos SDK stack that secures 50+ production blockchains.",
    f1_title: "Instant Finality", f1_desc: "CometBFT consensus produces a block every ~3 seconds — and once committed, it is final. No confirmations, no reorgs, ever.",
    f2_title: "Full EVM Compatibility", f2_desc: "Same Solidity contracts, same MetaMask wallet, same developer tools. If it works on Ethereum, it works on NovaMoney.",
    f3_title: "BFT Security with Real Stake", f3_desc: "Tendermint BFT consensus with on-chain staking, slashing and jail for faulty validators. Fault tolerance proven with live failure-injection tests.",
    f4_title: "Near-Zero Fees", f4_desc: "Simple transfers cost ~$0.001. Deploy a full ERC-20 token for less than $0.03. DeFi transactions under $0.01.",
    f5_title: "On-Chain Staking", f5_desc: "Become a validator by staking 32 NVM. Earn block rewards, secure the network, participate in consensus.",
    f6_title: "2 Public APIs", f6_desc: "EVM JSON-RPC for wallets and dApps, plus the Cosmos REST API for staking, rewards, supply and governance — both served by every node.",
    token_tag: "Token Economics", token_title: "Capped at 210M, On-Chain", token_subtitle: "Simple, transparent, predictable. No hidden inflation, no surprise unlocks.",
    tk_name: "Token Name", tk_supply: "Max Supply", tk_reward: "Daily Emission (Year 1)", tk_blocktime: "Block Time", tk_daily: "Genesis Supply",
    tk_genesis: "Genesis Allocation", tk_mining: "Mining Available", tk_time: "Emission Curve", tk_after: "Emission Started", tk_after_val: "November 4, 2026",
    tk_chart_title: "Supply Distribution", tk_mining_pct: "Future Emission (95.24%)", tk_genesis_title: "Genesis Breakdown",
    tk_g_staking: "Staking Contract", tk_g_validators: "Initial Validators", tk_g_faucet: "Faucet / Distribution", tk_g_team: "Team / Development", tk_g_reserve: "Strategic Reserve",
    dev_tag: "For Developers", dev_title: "Start Building in Minutes", dev_subtitle: "Everything you know about Ethereum development works here. Zero learning curve.",
    step1_title: "Add Network", step1_desc: "Add NovaMoney to MetaMask with one click. Chain ID 7575757, RPC: rpc.testnet.novamoney.io",
    step2_title: "Deploy Contracts", step2_desc: "Use Hardhat, Foundry, or Remix. Same Solidity, same tools, same workflow.",
    step3_title: "Query APIs", step3_desc: "JSON-RPC for EVM apps, Cosmos REST for chain data — both built into the node.",
    step4_title: "Go Live", step4_desc: "Your dApp is live. ~3-second transactions, sub-cent fees, full EVM compatibility.",
    connect_tag: "Get Started", connect_title: "Connect to NovaMoney", connect_subtitle: "Add the network to MetaMask manually or use the button below.",
    cfg_name: "Network Name", cfg_symbol: "Currency Symbol", btn_metamask: "Add to MetaMask",
    cta_title: 'Build on <span>NovaMoney</span>', cta_desc: "Open source. High performance. Full Ethereum compatibility. Ready for the next generation of decentralized applications.",
    cta_github: "View on GitHub", cta_wp: "Read Whitepaper", cta_api: "API Documentation",
    footer_api: "API Guide", footer_validator: "Validator Guide", footer_audit: "Security Audit",
    footer_tools: "Tools", footer_connect: "Connect Wallet", footer_devs: "Developers",
    footer_releases: "Releases & Verification", footer_devguide: "Development Guide", footer_rpc: "RPC Reference", footer_network: "Network", footer_privacy: "Privacy Policy",
},
es: {
    nav_features: "Caracteristicas", nav_developers: "Desarrolladores", nav_connect: "Conectar", nav_about: "Sobre mi", nav_whitepaper: "Whitepaper", btn_faucet: "Obtener NVM de prueba (Faucet)", nav_investors: "Inversores", btn_classic_explorer: "Explorer clasico", inv_tag: "Inversores", inv_title: "Dossier para Inversores", inv_subtitle: "Arquitectura tecnica, tokenomics, hoja de ruta y la ronda privada de la mainnet de NovaMoney, en un solo documento.", inv_btn_es: "Dossier (Espanol)", inv_btn_en: "Dossier (Ingles)", inv_note: "Este sitio es la testnet: los NVM de la testnet no tienen valor economico. El dossier describe la mainnet planificada y su ronda privada.",
    hero_badge: "Blockchain Layer 1 — Impulsada por Cosmos SDK",
    hero_title: 'El Futuro de las<br><span>Finanzas Digitales</span>',
    hero_desc: "NovaMoney es una blockchain de alto rendimiento compatible con EVM, con finalidad BFT instantanea en ~3 segundos, comisiones casi nulas y soporte completo de herramientas Ethereum.",
    hero_cta1: "Conectar Wallet", hero_cta2: "Leer Whitepaper",
    stat_blocktime: "Tiempo de Bloque", stat_fee: "Comision Promedio", stat_supply: "Supply Maximo", stat_evm: "Compatible EVM", stat_consensus: "Consenso",
    feat_tag: "Por que NovaMoney", feat_title: "Diferente por Diseno", feat_subtitle: "Construida sobre el stack probado de Cosmos SDK que asegura mas de 50 blockchains en produccion.",
    f1_title: "Finalidad Instantanea", f1_desc: "El consenso CometBFT produce un bloque cada ~3 segundos — y una vez confirmado, es final. Sin esperas, sin reorgs, nunca.",
    f2_title: "Compatibilidad EVM Total", f2_desc: "Mismos contratos Solidity, misma wallet MetaMask, mismas herramientas. Si funciona en Ethereum, funciona en NovaMoney.",
    f3_title: "Seguridad BFT con Stake Real", f3_desc: "Consenso Tendermint BFT con staking on-chain, slashing y jail para validadores defectuosos. Tolerancia a fallos probada con tests de inyeccion de fallos en vivo.",
    f4_title: "Comisiones Casi Nulas", f4_desc: "Transferencias simples cuestan ~$0.001. Despliega un token ERC-20 completo por menos de $0.03. Transacciones DeFi bajo $0.01.",
    f5_title: "Staking On-Chain", f5_desc: "Conviertete en validador haciendo stake de 32 NVM. Gana recompensas por bloque, asegura la red, participa en el consenso.",
    f6_title: "2 APIs Publicas", f6_desc: "JSON-RPC EVM para wallets y dApps, mas la API REST de Cosmos para staking, recompensas, suministro y gobernanza — ambas servidas por cada nodo.",
    token_tag: "Economia del Token", token_title: "Tope de 210M, On-Chain", token_subtitle: "Simple, transparente, predecible. Sin inflacion oculta, sin desbloqueos sorpresa.",
    tk_name: "Nombre del Token", tk_supply: "Supply Maximo", tk_reward: "Emision Diaria (Ano 1)", tk_blocktime: "Tiempo de Bloque", tk_daily: "Suministro Genesis",
    tk_genesis: "Asignacion Genesis", tk_mining: "Disponible para Minado", tk_time: "Curva de Emision", tk_after: "Emision Iniciada", tk_after_val: "4 de noviembre de 2026",
    tk_chart_title: "Distribucion del Supply", tk_mining_pct: "Recompensas Minado (95.24%)", tk_genesis_title: "Desglose del Genesis",
    tk_g_staking: "Contrato de Staking", tk_g_validators: "Validadores Iniciales", tk_g_faucet: "Faucet / Distribucion", tk_g_team: "Equipo / Desarrollo", tk_g_reserve: "Reserva Estrategica",
    dev_tag: "Para Desarrolladores", dev_title: "Empieza a Construir en Minutos", dev_subtitle: "Todo lo que sabes sobre desarrollo en Ethereum funciona aqui. Curva de aprendizaje cero.",
    step1_title: "Agregar Red", step1_desc: "Agrega NovaMoney a MetaMask con un click. Chain ID 7575757, RPC: rpc.testnet.novamoney.io",
    step2_title: "Desplegar Contratos", step2_desc: "Usa Hardhat, Foundry o Remix. Mismo Solidity, mismas herramientas, mismo flujo de trabajo.",
    step3_title: "Consultar APIs", step3_desc: "JSON-RPC para apps EVM, REST de Cosmos para datos de la cadena — ambas integradas en el nodo.",
    step4_title: "En Produccion", step4_desc: "Tu dApp esta en vivo. Transacciones en ~3 segundos, comisiones minimas, compatibilidad EVM total.",
    connect_tag: "Comenzar", connect_title: "Conectate a NovaMoney", connect_subtitle: "Agrega la red a MetaMask manualmente o usa el boton de abajo.",
    cfg_name: "Nombre de Red", cfg_symbol: "Simbolo de Moneda", btn_metamask: "Agregar a MetaMask",
    cta_title: 'Construye en <span>NovaMoney</span>', cta_desc: "Codigo abierto. Alto rendimiento. Compatibilidad total con Ethereum. Lista para la proxima generacion de aplicaciones descentralizadas.",
    cta_github: "Ver en GitHub", cta_wp: "Leer Whitepaper", cta_api: "Documentacion API",
    footer_api: "Guia de APIs", footer_validator: "Guia de Validador", footer_audit: "Auditoria de Seguridad",
    footer_tools: "Herramientas", footer_connect: "Conectar Wallet", footer_devs: "Desarrolladores",
    footer_releases: "Releases y Verificacion", footer_devguide: "Guia de Desarrollo", footer_rpc: "Referencia RPC", footer_network: "Red", footer_privacy: "Politica de Privacidad",
},
pt: {
    nav_features: "Recursos", nav_developers: "Desenvolvedores", nav_connect: "Conectar", nav_about: "Sobre mim", nav_whitepaper: "Whitepaper", btn_faucet: "Obter NVM de teste (Faucet)", nav_investors: "Investidores", btn_classic_explorer: "Explorer classico", inv_tag: "Investidores", inv_title: "Dossie para Investidores", inv_subtitle: "Arquitetura tecnica, tokenomics, roadmap e a rodada privada da mainnet da NovaMoney, em um so documento.", inv_btn_es: "Dossie (Espanhol)", inv_btn_en: "Dossie (Ingles)", inv_note: "Este site e a testnet: os NVM da testnet nao tem valor economico. O dossie descreve a mainnet planejada e sua rodada privada.",
    hero_badge: "Blockchain Layer 1 — Impulsionada por Cosmos SDK",
    hero_title: 'O Futuro das<br><span>Financas Digitais</span>',
    hero_desc: "NovaMoney e uma blockchain de alto desempenho compativel com EVM, com finalidade BFT instantanea em ~3 segundos, taxas quase zero e suporte completo a ferramentas Ethereum.",
    hero_cta1: "Conectar Carteira", hero_cta2: "Ler Whitepaper",
    stat_blocktime: "Tempo de Bloco", stat_fee: "Taxa Media de Transacao", stat_supply: "Fornecimento Maximo", stat_evm: "Compativel com EVM", stat_consensus: "Consenso",
    feat_tag: "Por que NovaMoney", feat_title: "Construida Diferente", feat_subtitle: "Construida sobre o stack comprovado do Cosmos SDK que protege mais de 50 blockchains em producao.",
    f1_title: "Finalidade Instantanea", f1_desc: "O consenso CometBFT produz um bloco a cada ~3 segundos — e uma vez confirmado, e final. Sem esperas, sem reorgs, nunca.",
    f2_title: "Compatibilidade EVM Total", f2_desc: "Mesmos contratos Solidity, mesma carteira MetaMask, mesmas ferramentas. Se funciona no Ethereum, funciona na NovaMoney.",
    f3_title: "Seguranca BFT com Stake Real", f3_desc: "Consenso Tendermint BFT com staking on-chain, slashing e jail para validadores defeituosos. Tolerancia a falhas comprovada com testes de injecao de falhas ao vivo.",
    f4_title: "Taxas Quase Zero", f4_desc: "Transferencias simples custam ~$0.001. Implante um token ERC-20 completo por menos de $0.03. Transacoes DeFi abaixo de $0.01.",
    f5_title: "Staking On-Chain", f5_desc: "Torne-se um validador fazendo staking de 32 NVM. Ganhe recompensas por bloco, proteja a rede, participe do consenso.",
    f6_title: "2 APIs Publicas", f6_desc: "JSON-RPC EVM para carteiras e dApps, mais a API REST do Cosmos para staking, recompensas, fornecimento e governanca — ambas servidas por cada no.",
    token_tag: "Economia do Token", token_title: "Teto de 210M, On-Chain", token_subtitle: "Simples, transparente, previsivel. Sem inflacao oculta, sem desbloqueios surpresa.",
    tk_name: "Nome do Token", tk_supply: "Fornecimento Maximo", tk_reward: "Emissao Diaria (Ano 1)", tk_blocktime: "Tempo de Bloco", tk_daily: "Fornecimento Genesis",
    tk_genesis: "Alocacao Genesis", tk_mining: "Disponivel para Mineracao", tk_time: "Curva de Emissao", tk_after: "Emissao Iniciada", tk_after_val: "4 de novembro de 2026",
    tk_chart_title: "Distribuicao do Fornecimento", tk_mining_pct: "Emissao Futura (95.24%)", tk_genesis_title: "Detalhamento do Genesis",
    tk_g_staking: "Contrato de Staking", tk_g_validators: "Validadores Iniciais", tk_g_faucet: "Faucet / Distribuicao", tk_g_team: "Equipe / Desenvolvimento", tk_g_reserve: "Reserva Estrategica",
    dev_tag: "Para Desenvolvedores", dev_title: "Comece a Construir em Minutos", dev_subtitle: "Tudo o que voce sabe sobre desenvolvimento Ethereum funciona aqui. Curva de aprendizado zero.",
    step1_title: "Adicionar Rede", step1_desc: "Adicione NovaMoney ao MetaMask com um clique. Chain ID 7575757, RPC: rpc.testnet.novamoney.io",
    step2_title: "Implantar Contratos", step2_desc: "Use Hardhat, Foundry ou Remix. Mesmo Solidity, mesmas ferramentas, mesmo fluxo de trabalho.",
    step3_title: "Consultar APIs", step3_desc: "JSON-RPC para apps EVM, REST do Cosmos para dados da cadeia — ambas integradas no no.",
    step4_title: "Ir ao Ar", step4_desc: "Seu dApp esta no ar. Transacoes em ~3 segundos, taxas minimas, compatibilidade EVM total.",
    connect_tag: "Comecar", connect_title: "Conecte-se a NovaMoney", connect_subtitle: "Adicione a rede ao MetaMask manualmente ou use o botao abaixo.",
    cfg_name: "Nome da Rede", cfg_symbol: "Simbolo da Moeda", btn_metamask: "Adicionar ao MetaMask",
    cta_title: 'Construa na <span>NovaMoney</span>', cta_desc: "Codigo aberto. Alto desempenho. Compatibilidade total com Ethereum. Pronta para a proxima geracao de aplicacoes descentralizadas.",
    cta_github: "Ver no GitHub", cta_wp: "Ler Whitepaper", cta_api: "Documentacao da API",
    footer_api: "Guia de APIs", footer_validator: "Guia de Validador", footer_audit: "Auditoria de Seguranca",
    footer_tools: "Ferramentas", footer_connect: "Conectar Carteira", footer_devs: "Desenvolvedores",
    footer_releases: "Releases e Verificacao", footer_devguide: "Guia de Desenvolvimento", footer_rpc: "Referencia RPC", footer_network: "Rede", footer_privacy: "Politica de Privacidade",
}
};

let currentLang = localStorage.getItem('nvm_lang') || 'en';

function applyLang(lang) {
    currentLang = lang;
    localStorage.setItem('nvm_lang', lang);
    document.documentElement.lang = lang;
    // Update dropdown
    const labels = {en: 'EN', es: 'ES', pt: 'PT'};
    const curr = document.getElementById('langCurrent');
    if (curr) curr.textContent = labels[lang] || 'EN';
    document.querySelectorAll('.lang-dropdown-menu button').forEach(b => b.classList.remove('active'));
    const activeBtn = document.getElementById('langBtn' + lang.charAt(0).toUpperCase() + lang.slice(1));
    if (activeBtn) activeBtn.classList.add('active');
    // Close dropdown
    document.getElementById('langDropdown')?.classList.remove('open');
    // Mobile menu
    document.getElementById('mob-en')?.classList.toggle('active', lang === 'en');
    document.getElementById('mob-es')?.classList.toggle('active', lang === 'es');
    document.getElementById('mob-pt')?.classList.toggle('active', lang === 'pt');

    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (i18n[lang][key]) el.textContent = i18n[lang][key];
    });
    document.querySelectorAll('[data-i18n-html]').forEach(el => {
        const key = el.getAttribute('data-i18n-html');
        if (i18n[lang][key]) el.innerHTML = i18n[lang][key];
    });
}

function setLang(lang) {
    applyLang(lang);
}

// Close dropdown on click outside
document.addEventListener('click', (e) => {
    const dd = document.getElementById('langDropdown');
    if (dd && !dd.contains(e.target)) dd.classList.remove('open');
});

// Apply saved language on load
applyLang(currentLang);

// ── MetaMask ──
async function addNetwork() {
    if (typeof window.ethereum === 'undefined') {
        const noMM = { en: 'MetaMask not detected. Please install MetaMask first.', es: 'MetaMask no detectado. Instala MetaMask primero.', pt: 'MetaMask nao detectado. Instale o MetaMask primeiro.' };
        alert(noMM[currentLang] || noMM.en);
        return;
    }
    try {
        await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [{
                chainId: '0x7398CD',
                chainName: 'NovaMoney',
                nativeCurrency: { name: 'NovaMoney', symbol: 'NVM', decimals: 18 },
                rpcUrls: ['https://rpc.testnet.novamoney.io'],
                blockExplorerUrls: ['https://scan.testnet.novamoney.io']   // Scan understands MetaMask's /tx/<hash> and /address/<addr> links
            }]
        });
        const okMM = { en: 'NovaMoney network added to MetaMask!', es: 'Red NovaMoney agregada a MetaMask!', pt: 'Rede NovaMoney adicionada ao MetaMask!' };
        alert(okMM[currentLang] || okMM.en);
    } catch (e) { alert('Error: ' + e.message); }
}

// Smooth scroll
document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
        e.preventDefault();
        document.querySelector(a.getAttribute('href')).scrollIntoView({ behavior: 'smooth' });
    });
});

// Navbar scroll effect
window.addEventListener('scroll', () => {
    document.querySelector('.nav').style.borderBottomColor = window.scrollY > 50 ? 'var(--border)' : 'transparent';
});
