/* Moved out of about.html for a strict CSP (CN-005b). */
// ── i18n ──
const i18n = {
    en: {
        nav_home: "Home", nav_about: "About", nav_api: "API Docs", nav_back: "Back to Home",
        hero_badge: "The builder behind NovaMoney",
        hero_title: 'Daniel <span>Chivico</span>',
        hero_role: "Founder & Builder",
        quote1: "Hi, I'm Daniel Chivico, a 20+ year tech veteran and developer. I've always believed that technology should serve people, not the other way around. After years watching traditional finance leave out those who need it most, and watching blockchain projects promise to revolutionize finance yet fail at the basics (slow, expensive, or unusable for the average developer), I decided to build NovaMoney, the chain I would have wanted to use myself. A Layer 1 built on Cosmos SDK with CometBFT BFT consensus, the battle-tested stack behind 50+ production chains, with instant ~3-second finality and $0.001 fees. Fully compatible with the Ethereum ecosystem, without its limitations.",
        quote2: "My mission isn't just to create another blockchain, but a bridge to financial freedom, where speed and security are accessible to everyone. I'm not an investment fund. I'm not a 50-person team in Silicon Valley. I'm a builder with two decades of real experience, amplified by AI. And that's exactly what NovaMoney needed: someone willing to build from zero, block by block, using the best tools and the best tech stack available. If you believe in people who do things, not just those who promise them, welcome.",
        author_role: "Founder, NovaMoney",
        linkedin_cta: "Connect on LinkedIn",
        footer_about: "About", footer_api: "API Guide", footer_privacy: "Privacy Policy",
        footer_tools: "Tools", footer_devs: "Developers", footer_network: "Network"
    },
    es: {
        nav_home: "Inicio", nav_about: "Sobre mi", nav_api: "Docs API", nav_back: "Volver al Inicio",
        hero_badge: "El constructor detras de NovaMoney",
        hero_title: 'Daniel <span>Chivico</span>',
        hero_role: "Fundador y Constructor",
        quote1: "Hola, soy Daniel Chivico, tecnico con mas de 20 anos de experiencia y desarrollador. Siempre he creido que la tecnologia debe estar al servicio de las personas, no al reves. Tras anos observando como las finanzas tradicionales dejan fuera a quienes mas lo necesitan y como proyectos blockchain prometian revolucionar las finanzas pero fallaban en lo basico (lentos, caros, o imposibles de usar para el desarrollador promedio) decidi construir NovaMoney, lo que yo mismo hubiera querido usar. Una Layer 1 construida sobre Cosmos SDK y consenso BFT CometBFT, la tecnologia probada en mas de 50 cadenas en produccion, con finalidad instantanea en ~3 segundos y comisiones de $0.001. Compatible con todo el ecosistema Ethereum, pero sin sus limitaciones.",
        quote2: "Mi mision no es solo crear otra blockchain, sino un puente hacia la libertad financiera, donde la velocidad y la seguridad sean accesibles para todos. No soy un fondo de inversion. No soy un equipo de 50 personas en Silicon Valley. Soy un constructor con dos decadas de experiencia real, impulsado por Inteligencia Artificial. Y eso es exactamente lo que NovaMoney necesitaba: alguien dispuesto a construir desde cero, bloque a bloque, utilizando las mejores herramientas y el mejor stack tecnologico posible. Si crees en las personas que hacen las cosas, no solo en las que las prometen, bienvenido.",
        author_role: "Fundador, NovaMoney",
        linkedin_cta: "Conectar en LinkedIn",
        footer_about: "Sobre mi", footer_api: "Guia API", footer_privacy: "Politica de Privacidad",
        footer_tools: "Herramientas", footer_devs: "Desarrolladores", footer_network: "Red"
    },
    pt: {
        nav_home: "Inicio", nav_about: "Sobre mim", nav_api: "Docs API", nav_back: "Voltar ao Inicio",
        hero_badge: "O construtor por tras do NovaMoney",
        hero_title: 'Daniel <span>Chivico</span>',
        hero_role: "Fundador e Construtor",
        quote1: "Ola, eu sou Daniel Chivico, tecnico com mais de 20 anos de experiencia e desenvolvedor. Sempre acreditei que a tecnologia deve estar a servico das pessoas, nao o contrario. Depois de anos observando como as financas tradicionais deixam de fora quem mais precisa, e como projetos blockchain prometiam revolucionar as financas mas falhavam no basico (lentos, caros ou impossiveis de usar para o desenvolvedor comum), decidi construir o NovaMoney, a blockchain que eu mesmo gostaria de usar. Uma Layer 1 construida sobre Cosmos SDK com consenso BFT CometBFT, a tecnologia comprovada em mais de 50 cadeias em producao, com finalidade instantanea em ~3 segundos e taxas de $0.001. Compativel com todo o ecossistema Ethereum, mas sem suas limitacoes.",
        quote2: "Minha missao nao e apenas criar outra blockchain, mas uma ponte para a liberdade financeira, onde velocidade e seguranca sejam acessiveis a todos. Nao sou um fundo de investimento. Nao sou uma equipe de 50 pessoas no Vale do Silicio. Sou um construtor com duas decadas de experiencia real, impulsionado por Inteligencia Artificial. E e exatamente isso que o NovaMoney precisava: alguem disposto a construir do zero, bloco a bloco, usando as melhores ferramentas e o melhor stack tecnologico possivel. Se voce acredita em pessoas que fazem as coisas, nao apenas nas que as prometem, bem-vindo.",
        author_role: "Fundador, NovaMoney",
        linkedin_cta: "Conectar no LinkedIn",
        footer_about: "Sobre mim", footer_api: "Guia API", footer_privacy: "Politica de Privacidade",
        footer_tools: "Ferramentas", footer_devs: "Desenvolvedores", footer_network: "Rede"
    }
};

function setLang(lang) {
    const t = i18n[lang] || i18n.en;
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (t[key] !== undefined) el.textContent = t[key];
    });
    document.querySelectorAll('[data-i18n-html]').forEach(el => {
        const key = el.getAttribute('data-i18n-html');
        if (t[key] !== undefined) el.innerHTML = t[key];
    });
    document.documentElement.lang = lang;
    document.getElementById('currentLang').textContent = lang.toUpperCase();
    ['en','es','pt'].forEach(l => {
        const d = document.getElementById('dl-' + l);
        const m = document.getElementById('mb-' + l);
        if (d) d.classList.toggle('active', l === lang);
        if (m) m.classList.toggle('active', l === lang);
    });
    document.getElementById('langDropdown').classList.remove('open');
    try { localStorage.setItem('novamoney-lang', lang); } catch (e) {}
}

// Detect preferred lang
(function() {
    let saved = null;
    try { saved = localStorage.getItem('novamoney-lang'); } catch (e) {}
    const browser = (navigator.language || 'en').slice(0, 2);
    const lang = saved || (['en','es','pt'].includes(browser) ? browser : 'en');
    setLang(lang);
})();

// Close lang dropdown on outside click
document.addEventListener('click', (e) => {
    const dd = document.getElementById('langDropdown');
    if (dd && !dd.contains(e.target)) dd.classList.remove('open');
});

// ── Quote carousel ──
(function() {
    const slidesWrap = document.getElementById('quoteSlides');
    if (!slidesWrap) return;
    const slides = Array.from(slidesWrap.querySelectorAll('.quote-slide'));
    const dots = Array.from(document.querySelectorAll('#quoteDots .carousel-dot'));
    const prevBtn = document.getElementById('quotePrev');
    const nextBtn = document.getElementById('quoteNext');
    let index = 0;
    let autoplayId = null;
    const AUTOPLAY_MS = 9000;

    function goTo(i) {
        index = ((i % slides.length) + slides.length) % slides.length;
        slides.forEach((s, n) => s.classList.toggle('active', n === index));
        dots.forEach((d, n) => d.classList.toggle('active', n === index));
    }
    function next() { goTo(index + 1); }
    function prev() { goTo(index - 1); }
    function startAutoplay() {
        stopAutoplay();
        autoplayId = setInterval(next, AUTOPLAY_MS);
    }
    function stopAutoplay() {
        if (autoplayId) { clearInterval(autoplayId); autoplayId = null; }
    }

    if (prevBtn) prevBtn.addEventListener('click', () => { prev(); startAutoplay(); });
    if (nextBtn) nextBtn.addEventListener('click', () => { next(); startAutoplay(); });
    dots.forEach((dot) => {
        dot.addEventListener('click', () => {
            goTo(parseInt(dot.getAttribute('data-goto'), 10));
            startAutoplay();
        });
    });

    // Pause autoplay while the user is hovering the card
    const card = slidesWrap.closest('.quote-card');
    if (card) {
        card.addEventListener('mouseenter', stopAutoplay);
        card.addEventListener('mouseleave', startAutoplay);
    }
    // Keyboard arrow navigation when focus is inside the carousel
    slidesWrap.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') { prev(); startAutoplay(); }
        if (e.key === 'ArrowRight') { next(); startAutoplay(); }
    });

    startAutoplay();
})();
