/**
 * ============================================================================
 * CalVerse Pro - Zero-Latency Touch/Pointer Feedback & One UI Ripple Engine
 * File: src/ui/touchFeedback.js
 * ============================================================================
 *
 * MODULE OVERVIEW:
 * Eliminates mobile `:active` tap holdback and `pointerup -> click` latency:
 * 1. Instant Frame-0 Press & One UI Ripple: Applies `.is-pressed` and alternating
 *    composited ripple classes (`is-ripple-a` / `is-ripple-b`) immediately on
 *    `pointerdown` with zero DOM allocations and zero forced layout reflows.
 * 2. Instant Keypad Execution: Fires non-scrolling keypad/toolbar actions
 *    directly on `pointerdown` and deduplicates the trailing pointer `click`
 *    while preserving keyboard (`Enter`/`Space`) and programmatic `.click()`.
 * ============================================================================
 */

const PRESS_SELECTOR = [
    '.btn',
    '.gate-btn',
    '.util-icon-btn',
    '.mem-btn',
    '.action-icon-btn',
    '.mobile-toggle',
    '.active-calculator-title',
    '.sub-tab',
    '.cat-btn',
    '.quick-pct-chip',
    '.stepper-btn',
    '.sw-btn',
    '.btn-primary',
    '.nav-item',
    '.word-btn',
    '.radix-row',
    '.copy-btn',
    '.copy-pill-btn',
    '.preset-pill',
    '.preset-chip',
    '.chart-mode-pill',
    '.unit-pill',
    '.gate-mode-pill',
    '.gate-help-btn',
    '.gate-window-ctrl',
    '.const-chip',
    '.utility-btn',
    '.angle-mode-pill',
    '.format-badge',
    '.tool-btn',
    '.text-btn',
    '.close-btn',
    '.download-action-btn',
    '.primary-download-btn'
].join(', ');

const FAST_ACTION_SELECTOR = [
    '.keypad .btn',
    '.util-icon-btn',
    '.mem-btn',
    '.angle-mode-pill',
    '.format-badge',
    '.word-btn',
    '.radix-row',
    '.sw-btn',
    '.stepper-btn',
    '.gate-btn',
    '.gate-mode-pill',
    '.top-header .action-icon-btn',
    '.top-header .mobile-toggle',
    '.top-header .active-calculator-title'
].join(', ');

const SCROLL_CONTAINER_SELECTOR = [
    '.nav-menu',
    '.history-list',
    '.gate-keypad-container.gate-exam-view',
    '.gate-body',
    '.calculator-view',
    '.main-viewport',
    '.sub-tabs',
    '.category-selector'
].join(', ');

let _initialized = false;

/**
 * Checks whether an element sits inside an actively overflowing scroll container
 * so touch scroll gestures never misfire instant actions.
 *
 * @param {HTMLElement} el
 * @returns {boolean}
 */
function hasScrollableOverflow(el) {
    let cur = el.parentElement;
    let steps = 0;
    while (cur && cur !== document.body && steps < 6) {
        if (cur.matches && cur.matches(SCROLL_CONTAINER_SELECTOR)) {
            if (cur.scrollHeight > cur.clientHeight + 6 || cur.scrollWidth > cur.clientWidth + 6) {
                return true;
            }
        }
        cur = cur.parentElement;
        steps++;
    }
    return false;
}

/**
 * Attaches global zero-latency pointerdown press/ripple feedback and instant
 * keypad activation with deduplicated trailing click protection.
 */
export function initTouchFeedback() {
    if (_initialized || typeof document === 'undefined') return;
    _initialized = true;

    const activePresses = new Map();
    const pendingClicks = new WeakMap();

    const triggerRipple = (el, clientX, clientY) => {
        const rect = el.getBoundingClientRect();
        let rx = 50;
        let ry = 50;
        if (rect.width > 0 && rect.height > 0 && (clientX !== 0 || clientY !== 0)) {
            rx = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
            ry = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
        }
        el.style.setProperty('--rx', `${rx.toFixed(1)}%`);
        el.style.setProperty('--ry', `${ry.toFixed(1)}%`);

        const useB = el.classList.contains('is-ripple-a');
        el.classList.remove('is-ripple-a', 'is-ripple-b');
        el.classList.add('is-pressed', useB ? 'is-ripple-b' : 'is-ripple-a');
    };

    const decrementPendingClick = (el) => {
        const entry = pendingClicks.get(el);
        if (!entry) return;
        entry.count -= 1;
        if (entry.count <= 0) {
            pendingClicks.delete(el);
        }
    };

    document.addEventListener('pointerdown', (e) => {
        if (!e.isPrimary) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;

        const target = e.target && typeof e.target.closest === 'function'
            ? e.target.closest(PRESS_SELECTOR)
            : null;
        if (!target) return;
        if (target.disabled || target.classList.contains('disabled') || target.getAttribute('aria-disabled') === 'true') {
            return;
        }

        // Read geometry BEFORE writing any class to prevent forced layout thrashing
        triggerRipple(target, e.clientX, e.clientY);

        const isFastTarget = target.matches(FAST_ACTION_SELECTOR)
            && (e.pointerType === 'mouse' || !hasScrollableOverflow(target));

        activePresses.set(e.pointerId, {
            el: target,
            startX: e.clientX,
            startY: e.clientY,
            isFast: isFastTarget,
            moved: false
        });

        if (isFastTarget) {
            const now = performance.now();
            const entry = pendingClicks.get(target);
            const nextCount = (entry && now <= entry.expiresAt) ? entry.count + 1 : 1;
            pendingClicks.set(target, { count: nextCount, expiresAt: now + 800 });
            target.click();
        }
    }, { capture: true, passive: true });

    document.addEventListener('pointermove', (e) => {
        const press = activePresses.get(e.pointerId);
        if (!press || press.moved) return;
        if (Math.hypot(e.clientX - press.startX, e.clientY - press.startY) > 12) {
            press.moved = true;
            press.el.classList.remove('is-pressed');
        }
    }, { capture: true, passive: true });

    const releasePress = (e) => {
        const press = activePresses.get(e.pointerId);
        if (!press) return;
        press.el.classList.remove('is-pressed');

        // If cancelled or dragged off target, native click won't fire on press.el
        if (press.isFast && (e.type === 'pointercancel' || (e.target !== press.el && !press.el.contains(e.target)))) {
            decrementPendingClick(press.el);
        }
        activePresses.delete(e.pointerId);
    };

    document.addEventListener('pointerup', releasePress, { capture: true, passive: true });
    document.addEventListener('pointercancel', releasePress, { capture: true, passive: true });

    // Suppress trailing browser click after fast pointerdown activation
    document.addEventListener('click', (e) => {
        if (!e.isTrusted) return;

        // Preserve keyboard Enter/Space accessibility clicks
        const isKeyboardClick = e.detail === 0 && (!('pointerType' in e) || e.pointerType === '');
        if (isKeyboardClick) return;

        const target = e.target && typeof e.target.closest === 'function'
            ? e.target.closest(FAST_ACTION_SELECTOR)
            : null;
        if (!target) return;

        const entry = pendingClicks.get(target);
        if (entry && entry.count > 0 && performance.now() <= entry.expiresAt) {
            decrementPendingClick(target);
            e.preventDefault();
            e.stopImmediatePropagation();
        }
    }, true);
}
