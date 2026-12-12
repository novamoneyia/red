/* Moved out of index.html for a strict CSP (CN-005b). */
/* ── NovaMoney "Living Chain" — procedural blockchain background ──
   Drifting block-nodes linked by distance; golden transaction pulses
   travel the links. DPR-aware, pauses when hidden, honors reduced-motion. */
(function () {
    const canvas = document.getElementById('bg-chain');
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const GOLD = [245, 184, 46], BRIGHT = [255, 217, 102], SOLAR = [255, 140, 0];
    let W = 0, H = 0, DPR = 1, nodes = [], pulses = [], linkDist = 150, raf = null;
    const mouse = { x: -9999, y: -9999 };

    function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }

    function resize() {
        DPR = Math.min(window.devicePixelRatio || 1, 2);
        W = canvas.clientWidth = window.innerWidth;
        H = canvas.clientHeight = window.innerHeight;
        canvas.width = W * DPR; canvas.height = H * DPR;
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        linkDist = W < 700 ? 115 : 150;
        // density from area, capped for perf
        const count = Math.min(Math.max(Math.round((W * H) / 22000), 22), 80);
        nodes = new Array(count).fill(0).map(function () {
            const validator = Math.random() < 0.22;
            return {
                x: Math.random() * W, y: Math.random() * H,
                vx: (Math.random() - 0.5) * 0.22, vy: (Math.random() - 0.5) * 0.22,
                r: validator ? 3.4 + Math.random() * 1.6 : 1.6 + Math.random() * 1.2,
                rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.01,
                validator: validator, phase: Math.random() * Math.PI * 2
            };
        });
    }

    function block(n, glow) {
        const s = n.r;
        ctx.save();
        ctx.translate(n.x, n.y); ctx.rotate(n.rot);
        if (glow) { ctx.shadowColor = rgba(GOLD, 0.9); ctx.shadowBlur = 14; }
        ctx.beginPath(); ctx.rect(-s, -s, s * 2, s * 2);
        ctx.fillStyle = n.validator ? rgba(BRIGHT, 0.95) : rgba(GOLD, 0.7);
        ctx.fill();
        ctx.restore();
    }

    function step(t) {
        ctx.clearRect(0, 0, W, H);

        // links
        for (let i = 0; i < nodes.length; i++) {
            const a = nodes[i];
            for (let j = i + 1; j < nodes.length; j++) {
                const b = nodes[j];
                const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy);
                if (d < linkDist) {
                    const o = (1 - d / linkDist) * 0.5;
                    const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
                    g.addColorStop(0, rgba(GOLD, o));
                    g.addColorStop(1, rgba(SOLAR, o * 0.7));
                    ctx.strokeStyle = g; ctx.lineWidth = 1;
                    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
                    // occasionally spawn a transaction pulse along a fresh link
                    if (!reduce && d < linkDist * 0.7 && Math.random() < 0.0011 && pulses.length < 26) {
                        pulses.push({ a: a, b: b, p: 0, sp: 0.012 + Math.random() * 0.02 });
                    }
                }
            }
        }

        // transaction pulses
        for (let k = pulses.length - 1; k >= 0; k--) {
            const pu = pulses[k]; pu.p += pu.sp;
            if (pu.p >= 1) { pulses.splice(k, 1); continue; }
            const x = pu.a.x + (pu.b.x - pu.a.x) * pu.p;
            const y = pu.a.y + (pu.b.y - pu.a.y) * pu.p;
            ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2);
            ctx.fillStyle = rgba(BRIGHT, 0.95 * (1 - Math.abs(pu.p - 0.5) * 1.2));
            ctx.shadowColor = rgba(BRIGHT, 1); ctx.shadowBlur = 10; ctx.fill(); ctx.shadowBlur = 0;
        }

        // nodes
        for (let i = 0; i < nodes.length; i++) {
            const n = nodes[i];
            if (!reduce) {
                // gentle mouse repulsion
                const mdx = n.x - mouse.x, mdy = n.y - mouse.y, md = Math.hypot(mdx, mdy);
                if (md < 120) { n.vx += (mdx / md) * 0.015; n.vy += (mdy / md) * 0.015; }
                n.x += n.vx; n.y += n.vy; n.rot += n.vr;
                n.vx *= 0.995; n.vy *= 0.995;
                // clamp drift speed
                const sp = Math.hypot(n.vx, n.vy);
                if (sp > 0.4) { n.vx *= 0.4 / sp; n.vy *= 0.4 / sp; }
                if (n.x < -20) n.x = W + 20; if (n.x > W + 20) n.x = -20;
                if (n.y < -20) n.y = H + 20; if (n.y > H + 20) n.y = -20;
            }
            const pulse = n.validator ? 0.6 + 0.4 * Math.sin(t / 900 + n.phase) : 1;
            ctx.globalAlpha = pulse;
            block(n, n.validator);
            ctx.globalAlpha = 1;
        }

        if (!reduce) raf = requestAnimationFrame(step);
    }

    function start() { if (!raf && !reduce) raf = requestAnimationFrame(step); }
    function stop() { if (raf) { cancelAnimationFrame(raf); raf = null; } }

    window.addEventListener('resize', function () { resize(); if (reduce) step(0); }, { passive: true });
    window.addEventListener('pointermove', function (e) { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
    window.addEventListener('pointerout', function () { mouse.x = -9999; mouse.y = -9999; });
    document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });

    resize();
    reduce ? step(0) : start();
})();
