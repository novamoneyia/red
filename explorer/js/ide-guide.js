/* Moved out of ide-guide.html for a strict CSP (CN-005b). */
// Language switcher
const ALLOWED_LANGS = ['en', 'es', 'pt'];
function setLang(lang) {
    if (!ALLOWED_LANGS.includes(lang)) lang = 'en';
    document.body.className = lang;
    document.getElementById('langCurrent').textContent = lang.toUpperCase();
    document.getElementById('langDrop').classList.remove('open');
    localStorage.setItem('ide-guide-lang', lang);
    // Update active button
    document.querySelectorAll('.lang-menu button').forEach(b => b.classList.remove('active'));
    const btns = document.querySelectorAll('.lang-menu button');
    if (lang === 'en') btns[0].classList.add('active');
    if (lang === 'es') btns[1].classList.add('active');
    if (lang === 'pt') btns[2].classList.add('active');
}

// Load saved language
const saved = localStorage.getItem('ide-guide-lang');
if (saved) setLang(saved);

// Close dropdown on outside click
document.addEventListener('click', (e) => {
    if (!e.target.closest('.lang-dropdown')) {
        document.getElementById('langDrop').classList.remove('open');
    }
});

// Back to top button
window.addEventListener('scroll', () => {
    document.getElementById('backTop').classList.toggle('visible', window.scrollY > 300);
});
