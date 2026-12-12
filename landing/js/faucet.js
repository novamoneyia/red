/* Moved out of faucet.html for a strict CSP (CN-005b). */
const i18n = {
    en: {
        nav_faucet: "Faucet", nav_releases: "Releases",
        hero_badge: "Testnet 7575757 · 5 NVM / 24h",
        hero_title: 'NovaMoney <span>Faucet</span>',
        hero_subtitle: "Get free testnet NVM to deploy contracts, test transactions, or just kick the tires. Twitter auth required to keep the bots out.",
        signin_title: "Sign in to claim",
        signin_subtitle: "Choose one to verify you're not a bot — we only read your public username and never post, follow, or DM on your behalf.",
        signin_button: "Sign in with X / Twitter",
        signin_or: "or",
        logout: "Sign out",
        claim_title: "Claim 5 NVM",
        claim_subtitle: "Enter your wallet address. Funds arrive in ~3 seconds.",
        cooldown_text: "You already claimed. Next claim in:",
        wallet_label: "Your wallet address",
        wallet_help: "Must be a valid 0x address (40 hex chars).",
        metamask_btn: "From MetaMask",
        claim_button: "Claim 5 NVM",
        claiming: "Sending transaction…",
        rules_title: "Faucet rules",
        rule_1: "One claim of 5 NVM per Twitter account every 24 hours.",
        rule_2: "Same wallet and same IP also count — multi-accounting won't work.",
        rule_3: "Funds arrive in ~3 seconds. If you don't see them, check the explorer with your tx hash.",
        rule_4: "Testnet NVM has no monetary value. Don't buy or sell it.",
        rule_5: "If the faucet is empty or RPC is down, you'll get a clear error. Try again in a few minutes.",
        network_title: "Network info",
        network_chain: "Chain ID",
        network_rpc: "RPC URL",
        network_explorer: "Explorer",
        add_metamask: "Add NovaMoney to MetaMask",
        stats_title: "Faucet stats",
        stat_claims: "Total claims",
        stat_users: "Unique users",
        stat_balance: "Faucet balance",
        err_invalid_wallet: "Invalid wallet address.",
        err_not_signed_in: "Please sign in first.",
        err_cooldown: "You're still in cooldown.",
        err_faucet_empty: "Faucet is empty. Please try again later.",
        err_rpc: "Network temporarily unavailable. Try again in a minute.",
        err_tx_failed: "Transaction failed. Please try again.",
        err_unknown: "Unexpected error. Please try again.",
        success_msg: 'Sent! Tx: <a href="{url}" target="_blank"><code>{hash}</code></a>',
        no_metamask: "MetaMask not detected. Install it from metamask.io or paste your address manually.",
        footer_copyright: "© 2026 NovaMoney. Open source under MIT / Apache-2.0 license."
    },
    es: {
        nav_faucet: "Faucet", nav_releases: "Releases",
        hero_badge: "Testnet 7575757 · 5 NVM / 24h",
        hero_title: 'NovaMoney <span>Faucet</span>',
        hero_subtitle: "Obten NVM testnet gratis para deployar contratos, probar transacciones o explorar la red. Auth con Twitter para mantener los bots fuera.",
        signin_title: "Inicia sesion para reclamar",
        signin_subtitle: "Elige uno para verificar que no eres un bot — solo leemos tu username publico y nunca publicamos, seguimos ni enviamos DMs en tu nombre.",
        signin_button: "Iniciar sesion con X / Twitter",
        signin_or: "o",
        logout: "Salir",
        claim_title: "Reclama 5 NVM",
        claim_subtitle: "Ingresa tu direccion de wallet. Los fondos llegan en ~3 segundos.",
        cooldown_text: "Ya reclamaste. Proximo reclamo en:",
        wallet_label: "Tu direccion de wallet",
        wallet_help: "Debe ser una direccion 0x valida (40 caracteres hex).",
        metamask_btn: "Desde MetaMask",
        claim_button: "Reclamar 5 NVM",
        claiming: "Enviando transaccion…",
        rules_title: "Reglas del faucet",
        rule_1: "Un reclamo de 5 NVM por cuenta de Twitter cada 24 horas.",
        rule_2: "La misma wallet y la misma IP tambien cuentan — multi-cuenta no funciona.",
        rule_3: "Los fondos llegan en ~3 segundos. Si no los ves, revisa el explorer con tu tx hash.",
        rule_4: "El NVM testnet no tiene valor monetario. No lo compres ni lo vendas.",
        rule_5: "Si el faucet esta vacio o el RPC esta caido, veras un error claro. Reintenta en unos minutos.",
        network_title: "Info de la red",
        network_chain: "Chain ID",
        network_rpc: "RPC URL",
        network_explorer: "Explorer",
        add_metamask: "Agregar NovaMoney a MetaMask",
        stats_title: "Estadisticas del faucet",
        stat_claims: "Reclamos totales",
        stat_users: "Usuarios unicos",
        stat_balance: "Balance del faucet",
        err_invalid_wallet: "Direccion de wallet invalida.",
        err_not_signed_in: "Inicia sesion primero.",
        err_cooldown: "Aun estas en cooldown.",
        err_faucet_empty: "El faucet esta vacio. Reintenta mas tarde.",
        err_rpc: "Red temporalmente no disponible. Reintenta en un minuto.",
        err_tx_failed: "La transaccion fallo. Reintenta.",
        err_unknown: "Error inesperado. Reintenta.",
        success_msg: 'Enviado! Tx: <a href="{url}" target="_blank"><code>{hash}</code></a>',
        no_metamask: "MetaMask no detectado. Instalalo desde metamask.io o pega tu direccion manualmente.",
        footer_copyright: "© 2026 NovaMoney. Codigo abierto bajo licencia MIT / Apache-2.0."
    },
    pt: {
        nav_faucet: "Faucet", nav_releases: "Releases",
        hero_badge: "Testnet 7575757 · 5 NVM / 24h",
        hero_title: 'NovaMoney <span>Faucet</span>',
        hero_subtitle: "Obtenha NVM testnet gratis para deployar contratos, testar transacoes ou explorar a rede. Auth com Twitter para manter os bots fora.",
        signin_title: "Entre para reclamar",
        signin_subtitle: "Escolha um para verificar que voce nao e um bot — so lemos seu username publico e nunca publicamos, seguimos ou enviamos DMs em seu nome.",
        signin_button: "Entrar com X / Twitter",
        signin_or: "ou",
        logout: "Sair",
        claim_title: "Reclamar 5 NVM",
        claim_subtitle: "Insira o endereco da sua wallet. Os fundos chegam em ~3 segundos.",
        cooldown_text: "Voce ja reclamou. Proximo reclamo em:",
        wallet_label: "Endereco da sua wallet",
        wallet_help: "Deve ser um endereco 0x valido (40 caracteres hex).",
        metamask_btn: "Da MetaMask",
        claim_button: "Reclamar 5 NVM",
        claiming: "Enviando transacao…",
        rules_title: "Regras do faucet",
        rule_1: "Um reclamo de 5 NVM por conta de Twitter a cada 24 horas.",
        rule_2: "Mesma wallet e mesmo IP tambem contam — multi-conta nao funciona.",
        rule_3: "Os fundos chegam em ~3 segundos. Se nao ver, confira no explorer com seu tx hash.",
        rule_4: "O NVM testnet nao tem valor monetario. Nao compre nem venda.",
        rule_5: "Se o faucet estiver vazio ou o RPC offline, voce vera um erro claro. Tente novamente em alguns minutos.",
        network_title: "Info da rede",
        network_chain: "Chain ID",
        network_rpc: "RPC URL",
        network_explorer: "Explorer",
        add_metamask: "Adicionar NovaMoney na MetaMask",
        stats_title: "Estatisticas do faucet",
        stat_claims: "Reclamos totais",
        stat_users: "Usuarios unicos",
        stat_balance: "Saldo do faucet",
        err_invalid_wallet: "Endereco de wallet invalido.",
        err_not_signed_in: "Entre primeiro.",
        err_cooldown: "Voce ainda esta em cooldown.",
        err_faucet_empty: "O faucet esta vazio. Tente novamente mais tarde.",
        err_rpc: "Rede temporariamente indisponivel. Tente em um minuto.",
        err_tx_failed: "A transacao falhou. Tente novamente.",
        err_unknown: "Erro inesperado. Tente novamente.",
        success_msg: 'Enviado! Tx: <a href="{url}" target="_blank"><code>{hash}</code></a>',
        no_metamask: "MetaMask nao detectada. Instale em metamask.io ou cole seu endereco manualmente.",
        footer_copyright: "© 2026 NovaMoney. Codigo aberto sob licenca MIT / Apache-2.0."
    }
};

let currentLang = "en";

function t(key) { return (i18n[currentLang] && i18n[currentLang][key]) || i18n.en[key] || key; }

function setLang(lang) {
    currentLang = lang;
    const dict = i18n[lang] || i18n.en;
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (dict[key] !== undefined) el.textContent = dict[key];
    });
    document.querySelectorAll('[data-i18n-html]').forEach(el => {
        const key = el.getAttribute('data-i18n-html');
        if (dict[key] !== undefined) el.innerHTML = dict[key];
    });
    document.documentElement.lang = lang;
    document.getElementById('currentLang').textContent = lang.toUpperCase();
    ['en','es','pt'].forEach(l => {
        const d = document.getElementById('dl-' + l);
        if (d) d.classList.toggle('active', l === lang);
    });
    document.getElementById('langDropdown').classList.remove('open');
    try { localStorage.setItem('novamoney-lang', lang); } catch (e) {}
}

(function() {
    let saved = null;
    try { saved = localStorage.getItem('novamoney-lang'); } catch (e) {}
    const browser = (navigator.language || 'en').slice(0, 2);
    setLang(saved || (['en','es','pt'].includes(browser) ? browser : 'en'));
})();

document.addEventListener('click', (e) => {
    const dd = document.getElementById('langDropdown');
    if (dd && !dd.contains(e.target)) dd.classList.remove('open');
});

// ── Faucet logic ──

const ADDR_RE = /^0x[0-9a-fA-F]{40}$/;
let cooldownInterval = null;

async function loadStatus() {
    try {
        const r = await fetch('/api/status', { credentials: 'include' });
        const d = await r.json();
        if (d.signed_in) {
            document.getElementById('card-signin').classList.add('hidden');
            document.getElementById('card-claim').classList.remove('hidden');
            document.getElementById('user-handle').textContent = '@' + d.twitter_handle;
            if (d.cooldown_seconds > 0) showCooldown(d.cooldown_seconds);
            else hideCooldown();
        } else {
            document.getElementById('card-signin').classList.remove('hidden');
            document.getElementById('card-claim').classList.add('hidden');
            loadAuthProviders();
        }
    } catch (e) {
        console.error(e);
    }
}

// Telegram Login without third-party JavaScript: the CSP only allows our own scripts, so we
// build the same iframe the official telegram-widget.js (v22) builds and speak its small
// postMessage protocol ourselves. oauth.telegram.org is allowed in frame-src.
const TG_ORIGIN = 'https://oauth.telegram.org';

function mountTelegramLogin(container, bot, authUrl) {
    const frame = document.createElement('iframe');
    frame.id = 'telegram-login-' + bot.replace(/[^a-z0-9_]/ig, '-');
    frame.src = TG_ORIGIN + '/embed/' + encodeURIComponent(bot) +
        '?origin=' + encodeURIComponent(location.origin) +
        '&return_to=' + encodeURIComponent(location.href) +
        '&size=large&userpic=false&request_access=write';
    frame.width = 238;
    frame.height = 40;
    frame.setAttribute('frameborder', '0');
    frame.setAttribute('scrolling', 'no');
    frame.style.cssText = 'border:none;overflow:hidden;background:transparent';

    // Telegram hands back the signed user; we forward it to our callback (the backend verifies it).
    const finish = (user) => {
        const p = new URLSearchParams();
        for (const k in user) p.set(k, user[k]);
        location.href = authUrl + (authUrl.includes('?') ? '&' : '?') + p.toString();
    };
    const post = (event, data) => {
        try { frame.contentWindow.postMessage(JSON.stringify(Object.assign({}, data, { event })), '*'); } catch (e) {}
    };
    window.addEventListener('message', (e) => {
        if (e.source !== frame.contentWindow || e.origin !== TG_ORIGIN) return;
        let d = {};
        try { d = JSON.parse(e.data); } catch (err) {}
        if (d.event === 'resize') {
            if (d.height) frame.style.height = d.height + 'px';
            if (d.width) frame.style.width = d.width + 'px';
        } else if (d.event === 'ready') {
            post('visible', { frame: frame.id });
            post('focus', { has_focus: document.hasFocus() });
        } else if (d.event === 'get_coords') {
            const r = frame.getBoundingClientRect(), de = document.documentElement;
            post('callback', { _cb: d._cb, value: {
                frameTop: r.top, frameBottom: r.bottom, frameLeft: r.left, frameRight: r.right,
                frameWidth: r.width, frameHeight: r.height, scrollTop: window.pageYOffset,
                scrollLeft: window.pageXOffset, clientWidth: de.clientWidth, clientHeight: de.clientHeight } });
        } else if (d.event === 'auth_user' && !d.init && d.auth_data) {
            finish(d.auth_data);   // init = an earlier session being prefilled: wait for a real click
        }
    });
    container.appendChild(frame);
    // No #tgAuthResult fallback on purpose: a link carrying someone else's signed login in the
    // fragment would be auto-submitted with this browser's nonce (login CSRF). Only the
    // origin- and source-checked postMessage from the Telegram frame can complete a login.
}

// Show the Telegram button if the backend has it enabled. Idempotent per page load.
let _telegramWidgetLoaded = false;
async function loadAuthProviders() {
    if (_telegramWidgetLoaded) return;
    try {
        const r = await fetch('/api/auth/config', { credentials: 'same-origin' });
        const d = await r.json();
        if (d.telegram_enabled && d.telegram_bot_username && d.telegram_nonce) {
            const container = document.getElementById('telegram-login-container');
            if (!container) return;
            document.getElementById('telegram-or').classList.remove('hidden');
            // The nonce (also set as the ftg cookie) binds the login to this browser (CN-008).
            mountTelegramLogin(container, d.telegram_bot_username,
                '/api/auth/telegram/callback?n=' + encodeURIComponent(d.telegram_nonce));
            _telegramWidgetLoaded = true;
        }
    } catch (e) {
        // Telegram login is optional — don't break the page if /api/auth/config fails.
        console.warn('auth config unavailable:', e);
    }
}

async function loadStats() {
    try {
        const r = await fetch('/api/stats');
        const d = await r.json();
        document.getElementById('stat-claims').textContent = d.total_claims.toLocaleString();
        document.getElementById('stat-users').textContent = d.unique_users.toLocaleString();
        document.getElementById('stat-balance').textContent = d.faucet_balance_nvm !== null
            ? d.faucet_balance_nvm.toFixed(1) + ' NVM'
            : '—';
    } catch (e) {
        console.error(e);
    }
}

function showCooldown(seconds) {
    document.getElementById('cooldown-area').classList.remove('hidden');
    document.getElementById('btn-claim').disabled = true;
    updateCooldownDisplay(seconds);
    if (cooldownInterval) clearInterval(cooldownInterval);
    let remaining = seconds;
    cooldownInterval = setInterval(() => {
        remaining--;
        if (remaining <= 0) {
            clearInterval(cooldownInterval);
            hideCooldown();
        } else {
            updateCooldownDisplay(remaining);
        }
    }, 1000);
}

function hideCooldown() {
    document.getElementById('cooldown-area').classList.add('hidden');
    document.getElementById('btn-claim').disabled = false;
}

function updateCooldownDisplay(seconds) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    document.getElementById('cooldown-time').textContent =
        String(h).padStart(2,'0') + ':' + String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0');
}

async function logout() {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    loadStatus();
}

async function connectMetaMask() {
    if (!window.ethereum) {
        showAlert('warn', t('no_metamask'));
        return;
    }
    try {
        const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
        if (accounts && accounts[0]) {
            document.getElementById('wallet').value = accounts[0];
        }
    } catch (e) {
        console.error(e);
    }
}

async function addNetwork() {
    if (!window.ethereum) {
        showAlert('warn', t('no_metamask'));
        return;
    }
    try {
        await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [{
                chainId: '0x7398CD', // 7575757 in hex (corrected)
                chainName: 'NovaMoney',
                nativeCurrency: { name: 'NovaMoney', symbol: 'NVM', decimals: 18 },
                rpcUrls: ['https://rpc.testnet.novamoney.io'],
                blockExplorerUrls: ['https://explorer.testnet.novamoney.io'],
            }],
        });
    } catch (e) {
        console.error(e);
    }
}

function showAlert(type, htmlMsg) {
    const div = document.createElement('div');
    div.className = 'alert alert-' + (type === 'success' ? 'success' : type === 'warn' ? 'warn' : 'error');
    div.innerHTML = htmlMsg;
    const area = document.getElementById('alert-area');
    area.innerHTML = '';
    area.appendChild(div);
}

function clearAlert() {
    document.getElementById('alert-area').innerHTML = '';
}

async function doClaim() {
    clearAlert();
    const wallet = document.getElementById('wallet').value.trim();
    const input = document.getElementById('wallet');
    if (!ADDR_RE.test(wallet)) {
        input.classList.add('invalid');
        showAlert('error', t('err_invalid_wallet'));
        return;
    }
    input.classList.remove('invalid');
    const btn = document.getElementById('btn-claim');
    btn.disabled = true;
    const originalLabel = btn.querySelector('span').textContent;
    btn.innerHTML = '<span class="spinner"></span> <span>' + t('claiming') + '</span>';

    try {
        const r = await fetch('/api/claim', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ wallet }),
        });
        const d = await r.json();
        if (r.ok && d.ok) {
            const url = d.explorer_url;
            const hash = d.tx_hash.slice(0, 10) + '…' + d.tx_hash.slice(-8);
            showAlert('success', t('success_msg').replace('{url}', url).replace('{hash}', hash));
            showCooldown(86400);
            loadStats();
        } else {
            const errMap = {
                'invalid_wallet': 'err_invalid_wallet',
                'not_signed_in': 'err_not_signed_in',
                'cooldown': 'err_cooldown',
                'faucet_empty': 'err_faucet_empty',
                'rpc_unavailable': 'err_rpc',
                'tx_failed': 'err_tx_failed',
            };
            const key = errMap[d.error] || 'err_unknown';
            showAlert('error', t(key));
            if (d.error === 'cooldown' && d.seconds_remaining) {
                showCooldown(d.seconds_remaining);
            } else {
                btn.disabled = false;
            }
        }
    } catch (e) {
        showAlert('error', t('err_unknown'));
        btn.disabled = false;
    } finally {
        btn.innerHTML = '<span data-i18n="claim_button">' + originalLabel + '</span>';
        // re-apply translation in case lang changed
        setLang(currentLang);
    }
}

loadStatus();
loadStats();
setInterval(loadStats, 30000);
