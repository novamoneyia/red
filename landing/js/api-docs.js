/* Moved out of api-docs.html for a strict CSP (CN-005b). */
// Back to top button
window.addEventListener('scroll', () => {
    const btn = document.getElementById('backTop');
    if (window.scrollY > 400) btn.classList.add('show');
    else btn.classList.remove('show');
});

// Tab switching
function switchTab(btn, groupName, contentId) {
    // Deactivate all tabs in group
    const group = btn.closest('.tab-group') || document.querySelector(`[data-tabs="${groupName}"]`);
    group.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    // Find all tab-content siblings after the group
    let el = group.nextElementSibling;
    while (el && el.classList.contains('tab-content')) {
        el.classList.remove('active');
        el = el.nextElementSibling;
    }
    document.getElementById(contentId).classList.add('active');
}

// Smooth scroll for nav links
document.querySelectorAll('.wp-nav a, .mobile-menu a').forEach(a => {
    a.addEventListener('click', function(e) {
        const href = this.getAttribute('href');
        if (href.startsWith('#')) {
            e.preventDefault();
            const target = document.querySelector(href);
            if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    });
});

// Language system (minimal translations for technical docs)
let currentLang = localStorage.getItem('api-lang') || 'en';

const translations = {
    en: {
        header_title: 'NovaMoney API Documentation',
        header_subtitle: 'Reference for the public APIs &mdash; EVM JSON-RPC and Cosmos REST &mdash; build dApps, wallets, dashboards, and integrations',
        nav_arch: 'Architecture',
        nav_integration: 'Integration',
        nav_summary: 'Summary',
        arch_title: 'API Architecture',
        arch_desc: 'NovaMoney runs on Cosmos SDK + CometBFT with the go-ethereum EVM (evmosd). It exposes two public APIs: the EVM JSON-RPC, fully compatible with MetaMask, ethers.js and all standard Ethereum tooling, and the Cosmos REST API (LCD) for chain-level data &mdash; staking, rewards, supply, inflation and governance.',
        stat_apis: 'APIs',
        stat_ports: 'Ports',
        stat_rpc: 'RPC Methods',
        stat_rest: 'REST Endpoints',
        rpc_desc: 'The standard Ethereum JSON-RPC interface. Allows wallets (MetaMask) and libraries (ethers.js, web3.js) to interact with the blockchain: send transactions, read balances, deploy contracts, and query blocks.',
        rpc_methods_title: 'Available Methods',
        rpc_examples_title: 'Usage Examples',
        th_desc: 'Description',
        th_usage: 'Example Usage',
        rest_desc: 'Standard Cosmos SDK REST API (LCD) plus the Evmos modules. Use it for chain-level data the EVM JSON-RPC does not expose: validators, staking rewards, total supply, inflation and governance. Read-only GET endpoints return JSON.',
        rest_units: '<strong>Units:</strong> amounts are in <code>anvm</code> (1 NVM = 10<sup>18</sup> anvm), as decimal strings.',
        rest_addr: '<strong>Addresses:</strong> every account has a 0x address (EVM) and an <code>evmos1&hellip;</code> address (Cosmos) &mdash; same key, two encodings. Convert with <code>/evmos/evm/v1/cosmos_account/{0x&hellip;}</code>.',
        rest_cors: '<strong>CORS:</strong> GET requests are open to any origin, so you can call the API directly from the browser. Other methods are not allowed cross-origin.',
        rest_endpoints_title: 'Endpoints',
        rest_th_group: 'Group',
        rest_examples_title: 'Examples',
        sum_rest_use: 'Staking, rewards, supply, governance',
        rest_usage_title: 'Usage from JavaScript & Python',
        integration_title: 'Integration Examples',
        integration_node_title: 'Starting the Node with All APIs',
        integration_startup_msg: 'On startup you will see:',
        metamask_title: 'MetaMask Configuration',
        metamask_desc: 'Connect MetaMask to NovaMoney in a few simple steps:',
        summary_title: 'API Summary',
        response_label: 'Response',
        footer_license: 'NovaMoney is open-source software released under the MIT / Apache-2.0 dual license.',
        footer_github: 'GitHub: <a href="https://github.com/SucrePro/redcripto">github.com/SucrePro/redcripto</a>',
        footer_rights: '&copy; 2026 NovaMoney. All rights reserved.'
    },
    es: {
        header_title: 'Documentaci&oacute;n de API NovaMoney',
        header_subtitle: 'Referencia de las APIs publicas &mdash; JSON-RPC EVM y REST de Cosmos &mdash; construye dApps, wallets, dashboards e integraciones',
        nav_arch: 'Arquitectura',
        nav_integration: 'Integraci&oacute;n',
        nav_summary: 'Resumen',
        arch_title: 'Arquitectura de APIs',
        arch_desc: 'NovaMoney corre sobre Cosmos SDK + CometBFT con la EVM de go-ethereum (evmosd). Expone dos APIs publicas: el JSON-RPC EVM, totalmente compatible con MetaMask, ethers.js y todas las herramientas de Ethereum, y la API REST de Cosmos (LCD) para datos de la cadena &mdash; staking, recompensas, suministro, inflacion y gobernanza.',
        stat_apis: 'APIs',
        stat_ports: 'Puertos',
        stat_rpc: 'M&eacute;todos RPC',
        stat_rest: 'Endpoints REST',
        rpc_desc: 'La interfaz JSON-RPC est&aacute;ndar de Ethereum. Permite a wallets (MetaMask) y librer&iacute;as (ethers.js, web3.js) interactuar con la blockchain: enviar transacciones, leer balances, deployar contratos y consultar bloques.',
        rpc_methods_title: 'M&eacute;todos Disponibles',
        rpc_examples_title: 'Ejemplos de Uso',
        th_desc: 'Descripci&oacute;n',
        th_usage: 'Ejemplo de Uso',
        rest_desc: 'API REST estandar de Cosmos SDK (LCD) mas los modulos de Evmos. Usala para datos de la cadena que el JSON-RPC EVM no expone: validadores, recompensas de staking, suministro total, inflacion y gobernanza. Los endpoints GET de solo lectura devuelven JSON.',
        rest_units: '<strong>Unidades:</strong> los montos estan en <code>anvm</code> (1 NVM = 10<sup>18</sup> anvm), como strings decimales.',
        rest_addr: '<strong>Direcciones:</strong> cada cuenta tiene una direccion 0x (EVM) y una <code>evmos1&hellip;</code> (Cosmos) &mdash; misma clave, dos codificaciones. Convierte con <code>/evmos/evm/v1/cosmos_account/{0x&hellip;}</code>.',
        rest_cors: '<strong>CORS:</strong> las peticiones GET estan abiertas a cualquier origen, asi que puedes llamar a la API directamente desde el navegador. Otros metodos no se permiten desde otros origenes.',
        rest_endpoints_title: 'Endpoints',
        rest_th_group: 'Grupo',
        rest_examples_title: 'Ejemplos',
        sum_rest_use: 'Staking, recompensas, suministro, gobernanza',
        rest_usage_title: 'Uso desde JavaScript y Python',
        integration_title: 'Ejemplos de Integraci&oacute;n',
        integration_node_title: 'Arrancar el Nodo con Todas las APIs',
        integration_startup_msg: 'Al arrancar ver&aacute;s:',
        metamask_title: 'Configuraci&oacute;n de MetaMask',
        metamask_desc: 'Conecta MetaMask a NovaMoney en unos simples pasos:',
        summary_title: 'Resumen de APIs',
        response_label: 'Respuesta',
        footer_license: 'NovaMoney es software de c&oacute;digo abierto publicado bajo la licencia dual MIT / Apache-2.0.',
        footer_github: 'GitHub: <a href="https://github.com/SucrePro/redcripto">github.com/SucrePro/redcripto</a>',
        footer_rights: '&copy; 2026 NovaMoney. Todos los derechos reservados.'
    },
    pt: {
        header_title: 'Documenta&ccedil;&atilde;o da API NovaMoney',
        header_subtitle: 'Referencia das APIs publicas &mdash; JSON-RPC EVM e REST do Cosmos &mdash; construa dApps, carteiras, dashboards e integracoes',
        nav_arch: 'Arquitetura',
        nav_integration: 'Integra&ccedil;&atilde;o',
        nav_summary: 'Resumo',
        arch_title: 'Arquitetura de APIs',
        arch_desc: 'NovaMoney roda sobre Cosmos SDK + CometBFT com a EVM do go-ethereum (evmosd). Expoe duas APIs publicas: o JSON-RPC EVM, totalmente compativel com MetaMask, ethers.js e todas as ferramentas do Ethereum, e a API REST do Cosmos (LCD) para dados da cadeia &mdash; staking, recompensas, fornecimento, inflacao e governanca.',
        stat_apis: 'APIs',
        stat_ports: 'Portas',
        stat_rpc: 'M&eacute;todos RPC',
        stat_rest: 'Endpoints REST',
        rpc_desc: 'A interface JSON-RPC padr&atilde;o do Ethereum. Permite que wallets (MetaMask) e bibliotecas (ethers.js, web3.js) interajam com a blockchain: enviar transa&ccedil;&otilde;es, ler saldos, fazer deploy de contratos e consultar blocos.',
        rpc_methods_title: 'M&eacute;todos Dispon&iacute;veis',
        rpc_examples_title: 'Exemplos de Uso',
        th_desc: 'Descri&ccedil;&atilde;o',
        th_usage: 'Exemplo de Uso',
        rest_desc: 'API REST padrao do Cosmos SDK (LCD) mais os modulos do Evmos. Use-a para dados da cadeia que o JSON-RPC EVM nao expoe: validadores, recompensas de staking, fornecimento total, inflacao e governanca. Os endpoints GET somente leitura retornam JSON.',
        rest_units: '<strong>Unidades:</strong> os valores estao em <code>anvm</code> (1 NVM = 10<sup>18</sup> anvm), como strings decimais.',
        rest_addr: '<strong>Enderecos:</strong> cada conta tem um endereco 0x (EVM) e um <code>evmos1&hellip;</code> (Cosmos) &mdash; mesma chave, duas codificacoes. Converta com <code>/evmos/evm/v1/cosmos_account/{0x&hellip;}</code>.',
        rest_cors: '<strong>CORS:</strong> requisicoes GET estao abertas a qualquer origem, entao voce pode chamar a API diretamente do navegador. Outros metodos nao sao permitidos de outras origens.',
        rest_endpoints_title: 'Endpoints',
        rest_th_group: 'Grupo',
        rest_examples_title: 'Exemplos',
        sum_rest_use: 'Staking, recompensas, fornecimento, governanca',
        rest_usage_title: 'Uso a partir de JavaScript e Python',
        integration_title: 'Exemplos de Integra&ccedil;&atilde;o',
        integration_node_title: 'Iniciar o Node com Todas as APIs',
        integration_startup_msg: 'Ao iniciar voc&ecirc; ver&aacute;:',
        metamask_title: 'Configura&ccedil;&atilde;o do MetaMask',
        metamask_desc: 'Conecte o MetaMask ao NovaMoney em alguns passos simples:',
        summary_title: 'Resumo das APIs',
        response_label: 'Resposta',
        footer_license: 'NovaMoney &eacute; um software de c&oacute;digo aberto lan&ccedil;ado sob a licen&ccedil;a dupla MIT / Apache-2.0.',
        footer_github: 'GitHub: <a href="https://github.com/SucrePro/redcripto">github.com/SucrePro/redcripto</a>',
        footer_rights: '&copy; 2026 NovaMoney. Todos os direitos reservados.'
    }
};

function setLang(lang) {
    currentLang = lang;
    localStorage.setItem('api-lang', lang);
    const labels = {en: 'EN', es: 'ES', pt: 'PT'};
    const curr = document.getElementById('langCurrent');
    if (curr) curr.textContent = labels[lang] || 'EN';
    document.querySelectorAll('.lang-dropdown-menu button').forEach(b => b.classList.remove('active'));
    document.getElementById('btn-en')?.classList.toggle('active', lang === 'en');
    document.getElementById('btn-es')?.classList.toggle('active', lang === 'es');
    document.getElementById('btn-pt')?.classList.toggle('active', lang === 'pt');
    document.getElementById('langDropdown')?.classList.remove('open');
    // Apply translations
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (translations[lang] && translations[lang][key]) {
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
