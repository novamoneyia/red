/* Declarative event actions so pages need no inline on*= handlers (strict CSP, CN-005b).
 *
 *   data-call="fn" data-args='["x", 1, "$this"]'   click -> window.fn("x", 1, element)
 *   data-change="fn" data-args='[...]'             change -> window.fn(...)
 *   data-class="toggle:open"                        add|remove|toggle a class on the target
 *   data-display-toggle="#id"                       style.display none <-> block on the target
 *   target: data-target="<selector>" (document), data-closest="<selector>", data-parent,
 *           data-in-parent (selector of data-display-toggle is searched inside parentElement)
 *
 * "$this" / "$event" in data-args stand for the element / the event. Like inline handlers,
 * actions run on the clicked element and then on each ancestor that also has one (bubbling).
 * Same file in landing/js/ and explorer/js/.
 */
(function () {
    var CLICK = '[data-call],[data-class],[data-display-toggle]';

    function target(el) {
        if (el.hasAttribute('data-parent')) return el.parentElement;
        if (el.dataset.closest) return el.closest(el.dataset.closest);
        if (el.dataset.target) return document.querySelector(el.dataset.target);
        return el;
    }

    function call(el, ev, name) {
        var f = window[name];
        if (typeof f !== 'function') {
            console.error('actions.js: no global function "' + name + '"');
            return;
        }
        var args = el.dataset.args ? JSON.parse(el.dataset.args) : [];
        f.apply(window, args.map(function (a) { return a === '$this' ? el : a === '$event' ? ev : a; }));
    }

    function run(el, ev) {
        if (el.dataset.call) call(el, ev, el.dataset.call);
        if (el.dataset.class) {
            var p = el.dataset.class.split(':'), t = target(el);
            if (t) t.classList[p[0]](p[1]);
        }
        if (el.dataset.displayToggle) {
            var scope = el.hasAttribute('data-in-parent') ? el.parentElement : document;
            var box = scope.querySelector(el.dataset.displayToggle);
            if (box) box.style.display = box.style.display === 'none' ? 'block' : 'none';
        }
    }

    document.addEventListener('click', function (ev) {
        var el = ev.target.closest && ev.target.closest(CLICK);
        while (el) {
            run(el, ev);
            el = el.parentElement && el.parentElement.closest(CLICK);
        }
    });
    document.addEventListener('change', function (ev) {
        var el = ev.target.closest && ev.target.closest('[data-change]');
        if (el) call(el, ev, el.dataset.change);
    });
})();
