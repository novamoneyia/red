/* Moved out of privacy.html for a strict CSP (CN-005b). */
// ── i18n translations ──
const i18n = {
en: {
    nav_home: "Home", nav_api: "API Docs", nav_back: "Back to Home",
    title: "Privacy Policy",
    updated: "Last updated: March 30, 2026",
    s1_title: "Information We Collect",
    s1_sub1: "What we DON'T collect:",
    s1_no1: "Name, address, or personal identification data",
    s1_no2: "Banking or financial institution information",
    s1_no3: "Private keys or seed phrases",
    s1_sub2: "What may be collected automatically:",
    s1_yes1: "Public wallet addresses used on the network",
    s1_yes2: "Blockchain transactions (publicly visible)",
    s1_yes3: "Technical data (IP address, browser type, device) when using our website",
    s2_title: "Use of Information",
    s2_intro: "The information collected is used to:",
    s2_use1: "Operate and maintain the blockchain network",
    s2_use2: "Improve user experience",
    s2_use3: "Ensure security and prevent abuse",
    s2_use4: "Comply with applicable legal obligations",
    s3_title: "Public Nature of the Blockchain",
    s3_p1: "NovaMoney is a public blockchain. All transactions recorded on the network are immutable and publicly visible.",
    s3_p2: "Any address and its associated transactions can be viewed through block explorers. Users should be aware that on-chain activity is not private.",
    s4_title: "Cookies and Tracking Technologies",
    s4_p1: "Our website may use cookies and similar technologies for:",
    s4_c1: "Traffic analysis and usage statistics",
    s4_c2: "Website performance optimization",
    s4_c3: "Content personalization",
    s4_p2: "You can disable cookies through your browser settings. Some features may be limited without them.",
    s5_title: "Security",
    s5_p1: "We implement appropriate technical and organizational measures to protect the information we process. However, no system is 100% secure.",
    s5_p2: "Users are responsible for safeguarding their own private keys and seed phrases. NovaMoney will never request this information.",
    s6_title: "Third-Party Services",
    s6_p1: "NovaMoney may interact with third-party services including:",
    s6_s1: "Block explorers",
    s6_s2: "RPC providers",
    s6_s3: "Analytics tools",
    s6_p2: "These services have their own privacy policies. We encourage users to review them.",
    s7_title: "User Rights",
    s7_intro: "Users may exercise the following rights regarding their personal data:",
    s7_r1: "Access the data we hold about them",
    s7_r2: "Request deletion of their personal data",
    s7_r3: "Limit the processing of their data",
    s7_p2: "Please note that data recorded on the blockchain cannot be modified or deleted due to its immutable nature.",
    s8_title: "Changes to This Policy",
    s8_p1: "We reserve the right to update this privacy policy at any time. Any changes will be published on this page with a revised update date.",
    s8_p2: "We recommend reviewing this page periodically to stay informed.",
    s9_title: "Contact",
    s9_p1: "If you have questions about this privacy policy, you can reach us at:",
    s10_title: "Acceptance",
    s10_p1: "By using the NovaMoney network, its website, or any associated services, you agree to the terms outlined in this privacy policy.",
    footer_api: "API Guide", footer_privacy: "Privacy Policy", footer_tools: "Tools", footer_devs: "Developers",
    footer_devguide: "Development Guide", footer_rpc: "RPC Reference", footer_network: "Network"
},
es: {
    nav_home: "Inicio", nav_api: "Docs API", nav_back: "Volver al Inicio",
    title: "Politica de Privacidad",
    updated: "Ultima actualizacion: 30 de marzo de 2026",
    s1_title: "Informacion que Recopilamos",
    s1_sub1: "Lo que NO recopilamos:",
    s1_no1: "Nombre, direccion ni datos de identificacion personal",
    s1_no2: "Informacion bancaria o de instituciones financieras",
    s1_no3: "Claves privadas ni frases semilla",
    s1_sub2: "Lo que puede recopilarse automaticamente:",
    s1_yes1: "Direcciones de billetera publicas utilizadas en la red",
    s1_yes2: "Transacciones en la blockchain (visibles publicamente)",
    s1_yes3: "Datos tecnicos (direccion IP, tipo de navegador, dispositivo) al usar nuestro sitio web",
    s2_title: "Uso de la Informacion",
    s2_intro: "La informacion recopilada se utiliza para:",
    s2_use1: "Operar y mantener la red blockchain",
    s2_use2: "Mejorar la experiencia del usuario",
    s2_use3: "Garantizar la seguridad y prevenir abusos",
    s2_use4: "Cumplir con obligaciones legales aplicables",
    s3_title: "Naturaleza Publica de la Blockchain",
    s3_p1: "NovaMoney es una blockchain publica. Todas las transacciones registradas en la red son inmutables y visibles publicamente.",
    s3_p2: "Cualquier direccion y sus transacciones asociadas pueden ser consultadas a traves de exploradores de bloques. Los usuarios deben ser conscientes de que la actividad on-chain no es privada.",
    s4_title: "Cookies y Tecnologias de Seguimiento",
    s4_p1: "Nuestro sitio web puede utilizar cookies y tecnologias similares para:",
    s4_c1: "Analisis de trafico y estadisticas de uso",
    s4_c2: "Optimizacion del rendimiento del sitio web",
    s4_c3: "Personalizacion del contenido",
    s4_p2: "Puedes desactivar las cookies a traves de la configuracion de tu navegador. Algunas funcionalidades pueden verse limitadas sin ellas.",
    s5_title: "Seguridad",
    s5_p1: "Implementamos medidas tecnicas y organizativas apropiadas para proteger la informacion que procesamos. Sin embargo, ningun sistema es 100% seguro.",
    s5_p2: "Los usuarios son responsables de proteger sus propias claves privadas y frases semilla. NovaMoney nunca solicitara esta informacion.",
    s6_title: "Servicios de Terceros",
    s6_p1: "NovaMoney puede interactuar con servicios de terceros que incluyen:",
    s6_s1: "Exploradores de bloques",
    s6_s2: "Proveedores de RPC",
    s6_s3: "Herramientas de analisis",
    s6_p2: "Estos servicios tienen sus propias politicas de privacidad. Recomendamos a los usuarios revisarlas.",
    s7_title: "Derechos del Usuario",
    s7_intro: "Los usuarios pueden ejercer los siguientes derechos respecto a sus datos personales:",
    s7_r1: "Acceder a los datos que tenemos sobre ellos",
    s7_r2: "Solicitar la eliminacion de sus datos personales",
    s7_r3: "Limitar el procesamiento de sus datos",
    s7_p2: "Ten en cuenta que los datos registrados en la blockchain no pueden ser modificados ni eliminados debido a su naturaleza inmutable.",
    s8_title: "Cambios en Esta Politica",
    s8_p1: "Nos reservamos el derecho de actualizar esta politica de privacidad en cualquier momento. Cualquier cambio sera publicado en esta pagina con una fecha de actualizacion revisada.",
    s8_p2: "Recomendamos revisar esta pagina periodicamente para mantenerse informado.",
    s9_title: "Contacto",
    s9_p1: "Si tienes preguntas sobre esta politica de privacidad, puedes contactarnos en:",
    s10_title: "Aceptacion",
    s10_p1: "Al utilizar la red NovaMoney, su sitio web o cualquier servicio asociado, aceptas los terminos descritos en esta politica de privacidad.",
    footer_api: "Guia API", footer_privacy: "Politica de Privacidad", footer_tools: "Herramientas", footer_devs: "Desarrolladores",
    footer_devguide: "Guia de Desarrollo", footer_rpc: "Referencia RPC", footer_network: "Red"
},
pt: {
    nav_home: "Inicio", nav_api: "Docs API", nav_back: "Voltar ao Inicio",
    title: "Politica de Privacidade",
    updated: "Ultima atualizacao: 30 de marco de 2026",
    s1_title: "Informacoes que Coletamos",
    s1_sub1: "O que NAO coletamos:",
    s1_no1: "Nome, endereco ou dados de identificacao pessoal",
    s1_no2: "Informacoes bancarias ou de instituicoes financeiras",
    s1_no3: "Chaves privadas ou frases semente",
    s1_sub2: "O que pode ser coletado automaticamente:",
    s1_yes1: "Enderecos de carteira publicos utilizados na rede",
    s1_yes2: "Transacoes na blockchain (publicamente visiveis)",
    s1_yes3: "Dados tecnicos (endereco IP, tipo de navegador, dispositivo) ao usar nosso site",
    s2_title: "Uso das Informacoes",
    s2_intro: "As informacoes coletadas sao utilizadas para:",
    s2_use1: "Operar e manter a rede blockchain",
    s2_use2: "Melhorar a experiencia do usuario",
    s2_use3: "Garantir a seguranca e prevenir abusos",
    s2_use4: "Cumprir obrigacoes legais aplicaveis",
    s3_title: "Natureza Publica da Blockchain",
    s3_p1: "NovaMoney e uma blockchain publica. Todas as transacoes registradas na rede sao imutaveis e publicamente visiveis.",
    s3_p2: "Qualquer endereco e suas transacoes associadas podem ser consultados atraves de exploradores de blocos. Os usuarios devem estar cientes de que a atividade on-chain nao e privada.",
    s4_title: "Cookies e Tecnologias de Rastreamento",
    s4_p1: "Nosso site pode utilizar cookies e tecnologias similares para:",
    s4_c1: "Analise de trafego e estatisticas de uso",
    s4_c2: "Otimizacao do desempenho do site",
    s4_c3: "Personalizacao de conteudo",
    s4_p2: "Voce pode desativar os cookies nas configuracoes do seu navegador. Algumas funcionalidades podem ser limitadas sem eles.",
    s5_title: "Seguranca",
    s5_p1: "Implementamos medidas tecnicas e organizacionais apropriadas para proteger as informacoes que processamos. No entanto, nenhum sistema e 100% seguro.",
    s5_p2: "Os usuarios sao responsaveis por proteger suas proprias chaves privadas e frases semente. NovaMoney nunca solicitara essas informacoes.",
    s6_title: "Servicos de Terceiros",
    s6_p1: "NovaMoney pode interagir com servicos de terceiros, incluindo:",
    s6_s1: "Exploradores de blocos",
    s6_s2: "Provedores de RPC",
    s6_s3: "Ferramentas de analise",
    s6_p2: "Esses servicos possuem suas proprias politicas de privacidade. Recomendamos que os usuarios as revisem.",
    s7_title: "Direitos do Usuario",
    s7_intro: "Os usuarios podem exercer os seguintes direitos em relacao aos seus dados pessoais:",
    s7_r1: "Acessar os dados que possuimos sobre eles",
    s7_r2: "Solicitar a exclusao de seus dados pessoais",
    s7_r3: "Limitar o processamento de seus dados",
    s7_p2: "Observe que os dados registrados na blockchain nao podem ser modificados ou excluidos devido a sua natureza imutavel.",
    s8_title: "Alteracoes nesta Politica",
    s8_p1: "Reservamo-nos o direito de atualizar esta politica de privacidade a qualquer momento. Quaisquer alteracoes serao publicadas nesta pagina com uma data de atualizacao revisada.",
    s8_p2: "Recomendamos revisar esta pagina periodicamente para se manter informado.",
    s9_title: "Contato",
    s9_p1: "Se voce tiver duvidas sobre esta politica de privacidade, entre em contato conosco:",
    s10_title: "Aceitacao",
    s10_p1: "Ao utilizar a rede NovaMoney, seu site ou quaisquer servicos associados, voce concorda com os termos descritos nesta politica de privacidade.",
    footer_api: "Guia API", footer_privacy: "Politica de Privacidade", footer_tools: "Ferramentas", footer_devs: "Desenvolvedores",
    footer_devguide: "Guia de Desenvolvimento", footer_rpc: "Referencia RPC", footer_network: "Rede"
}
};

let currentLang = localStorage.getItem('nvm-lang') || 'en';

function setLang(lang) {
    currentLang = lang;
    localStorage.setItem('nvm-lang', lang);
    document.documentElement.lang = lang;

    // Update page title
    const titles = { en: 'Privacy Policy — NovaMoney', es: 'Politica de Privacidad — NovaMoney', pt: 'Politica de Privacidade — NovaMoney' };
    document.title = titles[lang];

    // Update all data-i18n elements
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (i18n[lang][key]) {
            el.innerHTML = i18n[lang][key];
        }
    });

    // Update dropdown buttons
    const labels = { en: 'EN', es: 'ES', pt: 'PT' };
    document.getElementById('currentLang').textContent = labels[lang];

    ['en','es','pt'].forEach(l => {
        const dl = document.getElementById('dl-' + l);
        const mob = document.getElementById('mob-' + l);
        if (dl) dl.classList.toggle('active', l === lang);
        if (mob) mob.classList.toggle('active', l === lang);
    });

    // Close dropdown
    document.getElementById('langDropdown').classList.remove('open');
}

// Close dropdown on outside click
document.addEventListener('click', e => {
    const dd = document.getElementById('langDropdown');
    if (!dd.contains(e.target)) dd.classList.remove('open');
});

// Back to top button
window.addEventListener('scroll', () => {
    const btn = document.getElementById('backToTop');
    if (window.scrollY > 300) {
        btn.classList.add('visible');
    } else {
        btn.classList.remove('visible');
    }
});

// Initialize language
setLang(currentLang);
