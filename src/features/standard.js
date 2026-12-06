/**
 * ============================================================================
 * CalVerse Pro - Standard Arithmetic & Memory Engine (OOP Architecture)
 * File: src/features/standard.js
 * ============================================================================
 * 
 * MODULE OVERVIEW:
 * Object-oriented arithmetic engine providing standard mathematical calculation,
 * keypad input processing, memory register manipulation (MC, MR, MS, M+, M-),
 * and XSS-hardened calculation history management.
 * 
 * OOP PRINCIPLES:
 * 1. Inheritance: StandardCalculator inherits from BaseCalculator.
 * 2. Encapsulation: Input handling, memory state, and history synchronization
 *    are encapsulated within methods of StandardCalculator.
 * 3. Polymorphism: Implements standard BaseCalculator lifecycle hooks.
 * 4. Security: Employs escapeHtml() on all rendered history entries to prevent XSS.
 * ============================================================================
 */

import { BaseCalculator } from './base.js';
import { state } from '../core/state.js';
import { SoundFx } from '../core/sound.js';
import { evaluateMath } from '../core/math.js';
import { StorageEngine } from '../core/storage.js';
import { copyToClipboard, escapeHtml } from '../core/dom.js';

export class StandardCalculator extends BaseCalculator {
    constructor(id = 'standard') {
        super(id);
    }

    /**
     * Normalizes calculator mode strings to internal state keys ('std' or 'sci').
     * @private
     * @param {string} [type]
     * @returns {'std'|'sci'}
     */
    #resolveType(type) {
        if (!type || type === 'std' || type === 'standard') return 'std';
        if (type === 'sci' || type === 'scientific') return 'sci';
        return type;
    }

    #computeLivePreview(type, data) {
        const exprRaw = (data.expr || '').trim();
        if (!exprRaw || exprRaw.endsWith('=')) return '';

        let candidate = '';
        if (data.pendingOperatorEntry) {
            if (exprRaw.endsWith(')')) {
                candidate = exprRaw;
            } else if (exprRaw.endsWith('(')) {
                return '';
            } else {
                candidate = exprRaw.replace(/(?:\s*[+\−×÷\^]|\bmod)\s*$/i, '').trim();
            }
        } else if (exprRaw.endsWith(')') && data.waitingForNewNumber) {
            candidate = exprRaw;
        } else {
            candidate = `${data.expr}${data.current}`.trim();
        }

        if (!candidate) return '';

        // Require an explicit operator, function, or parenthesis before showing live preview
        if (!/[+\−×÷\^()%]|\bmod\b|\b(sin|cos|tan|asin|acos|atan|sqrt|cbrt|ln|log|exp|abs|ceil|floor|round|frac|trunc|fact|sqr|cube|twoPow|tenPow)\b/i.test(candidate)) {
            return '';
        }

        const openCount = (candidate.match(/\(/g) || []).length;
        const closeCount = (candidate.match(/\)/g) || []).length;
        if (openCount > closeCount) {
            candidate += ')'.repeat(openCount - closeCount);
        }

        const res = evaluateMath(candidate, state.angleMode);
        if (!res || res === 'Error' || res === 'NaN' || res === 'Infinity' || res === '-Infinity') {
            return '';
        }
        return `= ${res}`;
    }

    /**
     * Synchronizes DOM display inputs and expression labels with state values.
     * @param {'std'|'sci'|'standard'|'scientific'} [type='std']
     */
    updateDisplay(type = 'std') {
        type = this.#resolveType(type);
        const data = state[type];
        if (!data) return;

        const dispElem = document.getElementById(`${type}Display`);
        const exprElem = document.getElementById(`${type}Expression`);
        const memElem = document.getElementById(`${type}MemoryIndicator`);
        const previewElem = document.getElementById(`${type}LivePreview`);

        if (dispElem) {
            const isIdlePlaceholder =
                (!data.expr && data.current === '0' && !data.hasInput) ||
                (Boolean(data.pendingOperatorEntry) && data.current === '0');
            dispElem.value = isIdlePlaceholder ? '' : data.current;
            const len = dispElem.value ? dispElem.value.length : 1;
            if (len > 13) {
                dispElem.style.fontSize = 'clamp(1.6rem, 5.5vw, 2.2rem)';
            } else if (len > 9) {
                dispElem.style.fontSize = 'clamp(2.1rem, 7.5vw, 2.8rem)';
            } else {
                dispElem.style.fontSize = '';
            }
        }
        if (exprElem) exprElem.textContent = data.expr;
        if (memElem) memElem.textContent = (state.memory && state.memory[type] !== 0) ? `M (${state.memory[type]})` : '';
        if (previewElem) previewElem.textContent = this.#computeLivePreview(type, data);
    }

    /**
     * Handles numeric digit, arithmetic operator, parenthesis, and constant entries.
     * @param {'std'|'sci'|'standard'|'scientific'} [type='std']
     * @param {string} val 
     */
    inputVal(type = 'std', val) {
        this.playFeedback(500);
        type = this.#resolveType(type);
        const data = state[type];
        if (!data) return;

        const op = typeof val === 'string' ? val.trim() : val;
        const BINARY_OPS = ['+', '−', '×', '÷', '^', 'mod'];

        // If the expression was just evaluated (contains '='):
        if (data.expr && data.expr.includes('=')) {
            if (BINARY_OPS.includes(op)) {
                // Operator after equals: chain forward using previous computed answer
                if (data.current === 'Error') data.current = '0';
                data.expr = `${data.current} ${op} `;
                data.current = '0';
                data.waitingForNewNumber = true;
                data.pendingOperatorEntry = true;
                data.hasInput = true;
                this.updateDisplay(type);
                return;
            } else if (op === '%') {
                const curNum = parseFloat(data.current);
                const pct = Number.isFinite(curNum) ? parseFloat((curNum / 100).toFixed(10)).toString() : '0';
                data.expr = `${data.current}% =`;
                data.current = pct;
                data.waitingForNewNumber = true;
                data.pendingOperatorEntry = false;
                data.hasInput = true;
                this.updateDisplay(type);
                return;
            } else {
                // New digit or constant after equals: reset expression line
                data.expr = '';
                data.pendingOperatorEntry = false;
                if (op === '.') {
                    data.current = '0.';
                    data.waitingForNewNumber = false;
                    data.hasInput = true;
                    this.updateDisplay(type);
                    return;
                }
            }
        }

        if (BINARY_OPS.includes(op)) {
            if (data.current === 'Error') data.current = '0';
            const exprTrim = data.expr.trim();
            if (data.waitingForNewNumber && exprTrim.endsWith(')')) {
                data.expr = `${exprTrim} ${op} `;
            } else if (data.waitingForNewNumber && data.current === '0' && /(?:\s[+\−×÷\^]|\smod)\s$/.test(data.expr)) {
                // Replace trailing binary operator if user changes operator before entering next operand
                data.expr = data.expr.replace(/(?:\s[+\−×÷\^]|\smod)\s$/, ` ${op} `);
            } else {
                data.expr += `${data.current} ${op} `;
                data.current = '0';
            }
            data.waitingForNewNumber = true;
            data.pendingOperatorEntry = true;
            data.hasInput = true;
        } else if (op === '%') {
            const curNum = parseFloat(data.current);
            if (!Number.isFinite(curNum) || data.current === 'Error') {
                data.current = '0';
                data.pendingOperatorEntry = false;
                this.updateDisplay(type);
                return;
            }
            const exprTrim = (data.expr || '').trim();
            const trailingOpMatch = exprTrim.match(/^(.*)\s([+\−×÷\^]|mod)$/);
            let pctResult;
            if (trailingOpMatch && (trailingOpMatch[2] === '+' || trailingOpMatch[2] === '−')) {
                const leftVal = parseFloat(evaluateMath(trailingOpMatch[1], state.angleMode));
                pctResult = Number.isFinite(leftVal) ? (leftVal * curNum) / 100 : curNum / 100;
            } else {
                pctResult = curNum / 100;
            }
            const formatted = Number.isFinite(pctResult) ? parseFloat(pctResult.toFixed(10)).toString() : 'Error';
            if (!exprTrim) {
                data.expr = `${data.current}% =`;
                if (formatted !== 'Error') this.addHistory(`${data.current}%`, formatted);
                data.waitingForNewNumber = true;
            } else {
                data.waitingForNewNumber = false;
            }
            data.current = formatted;
            data.pendingOperatorEntry = false;
            data.hasInput = true;
        } else if (op === '()' || op === '(' || op === ')') {
            const expr = data.expr || '';
            const openCount = (expr.match(/\(/g) || []).length;
            const closeCount = (expr.match(/\)/g) || []).length;

            if (op === '(' || (op === '()' && !(openCount > closeCount && (!data.waitingForNewNumber || expr.trim().endsWith(')') || data.current !== '0')))) {
                if (!data.waitingForNewNumber && data.current !== '0' && data.current !== 'Error') {
                    data.expr += `${data.current} × (`;
                    data.current = '0';
                } else if (expr.trim().endsWith(')')) {
                    data.expr = expr.trimEnd() + ' × (';
                } else {
                    data.expr += (expr && !expr.endsWith(' ') && !expr.endsWith('(') ? ' ' : '') + '(';
                }
                data.waitingForNewNumber = true;
                data.pendingOperatorEntry = true;
                data.hasInput = true;
            } else if (openCount > closeCount) {
                if (data.waitingForNewNumber && expr.trim().endsWith(')')) {
                    data.expr = expr.trimEnd() + ')';
                } else {
                    const valToAppend = data.current === 'Error' ? '0' : data.current;
                    data.expr += `${valToAppend})`;
                    data.current = '0';
                }
                data.waitingForNewNumber = true;
                data.pendingOperatorEntry = false;
                data.hasInput = true;
            }
        } else if (op === '.') {
            if (data.waitingForNewNumber) {
                data.current = '0.';
                data.waitingForNewNumber = false;
            } else if (!data.current.includes('.')) {
                data.current += '.';
            }
            data.pendingOperatorEntry = false;
            data.hasInput = true;
        } else if (op === 'π') {
            data.current = Math.PI.toString();
            data.waitingForNewNumber = true;
            data.pendingOperatorEntry = false;
            data.hasInput = true;
        } else if (op === 'e') {
            data.current = Math.E.toString();
            data.waitingForNewNumber = true;
            data.pendingOperatorEntry = false;
            data.hasInput = true;
        } else {
            // Numeric digit 0-9
            if (data.current === '0' || data.current === 'Error' || data.waitingForNewNumber) {
                data.current = val;
                data.waitingForNewNumber = false;
            } else {
                data.current += val;
            }
            data.pendingOperatorEntry = false;
            data.hasInput = true;
        }
        this.updateDisplay(type);
    }

    /**
     * Resets expression buffer and active display value back to 0.
     * @param {'std'|'sci'|'standard'|'scientific'} [type='std']
     */
    clear(type = 'std') {
        this.playFeedback(450);
        type = this.#resolveType(type);
        if (state[type]) {
            state[type].expr = '';
            state[type].current = '0';
            state[type].waitingForNewNumber = false;
            state[type].pendingOperatorEntry = false;
            state[type].hasInput = false;
            this.updateDisplay(type);
        }
    }

    /**
     * Removes trailing character from the current display value.
     * @param {'std'|'sci'|'standard'|'scientific'} [type='std']
     */
    backspace(type = 'std') {
        this.playFeedback(480);
        type = this.#resolveType(type);
        const data = state[type];
        if (!data) return;

        if (data.expr && data.expr.includes('=')) {
            data.expr = '';
        }
        if (data.current.length > 1 && data.current !== 'Error') {
            data.current = data.current.slice(0, -1);
            data.pendingOperatorEntry = false;
        } else {
            data.current = '0';
            if (!data.expr) {
                data.hasInput = false;
                data.pendingOperatorEntry = false;
            } else {
                data.pendingOperatorEntry = true;
                data.waitingForNewNumber = true;
            }
        }
        this.updateDisplay(type);
    }

    /**
     * Toggles algebraic sign (+/-) of current accumulator value.
     * @param {'std'|'sci'|'standard'|'scientific'} [type='std']
     */
    toggleSign(type = 'std') {
        this.playFeedback(500);
        type = this.#resolveType(type);
        const data = state[type];
        if (!data) return;

        if (data.current !== '0' && data.current !== 'Error') {
            data.current = (parseFloat(data.current) * -1).toString();
            data.pendingOperatorEntry = false;
            data.hasInput = true;
            this.updateDisplay(type);
        }
    }

    /**
     * Evaluates the complete accumulated mathematical expression and records history.
     * @param {'std'|'sci'|'standard'|'scientific'} [type='std']
     */
    calculate(type = 'std') {
        this.playFeedback(850, 'triangle', 0.05);
        type = this.#resolveType(type);
        const data = state[type];
        if (!data) return;

        // Avoid duplicate evaluation if already computed
        if (!data.expr && (data.current === '0' || data.current === 'Error' || data.current === '')) return;
        if (data.expr.endsWith('=')) return;

        let fullExpr = (data.expr + (data.waitingForNewNumber && data.expr.trim().endsWith(')') ? '' : data.current)).trim();
        
        // Auto-close any unclosed opening parentheses
        const openCount = (fullExpr.match(/\(/g) || []).length;
        const closeCount = (fullExpr.match(/\)/g) || []).length;
        if (openCount > closeCount) {
            fullExpr += ')'.repeat(openCount - closeCount);
        }

        const res = evaluateMath(fullExpr, state.angleMode);

        if (res !== 'Error') {
            this.addHistory(fullExpr, res);
            data.expr = `${fullExpr} =`;
            data.current = res;
            data.waitingForNewNumber = true;
            data.pendingOperatorEntry = false;
            data.hasInput = true;
        } else {
            data.current = 'Error';
            data.waitingForNewNumber = true;
            data.pendingOperatorEntry = false;
            data.hasInput = true;
        }
        this.updateDisplay(type);
    }

    // --- Memory Register Operations ---
    memClear(type = 'std') {
        type = this.#resolveType(type);
        if (state.memory) state.memory[type] = 0;
        this.updateDisplay(type);
    }

    memRecall(type = 'std') {
        type = this.#resolveType(type);
        if (state.memory && state[type]) {
            state[type].current = state.memory[type].toString();
            state[type].waitingForNewNumber = true;
            state[type].pendingOperatorEntry = false;
            state[type].hasInput = true;
            this.updateDisplay(type);
        }
    }

    memStore(type = 'std') {
        type = this.#resolveType(type);
        if (state.memory && state[type]) {
            state.memory[type] = parseFloat(state[type].current) || 0;
            this.updateDisplay(type);
        }
    }

    memAdd(type = 'std') {
        type = this.#resolveType(type);
        if (state.memory && state[type]) {
            state.memory[type] += parseFloat(state[type].current) || 0;
            this.updateDisplay(type);
        }
    }

    memSub(type = 'std') {
        type = this.#resolveType(type);
        if (state.memory && state[type]) {
            state.memory[type] -= parseFloat(state[type].current) || 0;
            this.updateDisplay(type);
        }
    }

    // --- History Management (XSS Protected & Deferred Render) ---
    addHistory(expr, result) {
        state.history.unshift({
            expr,
            result,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });
        if (state.history.length > 50) state.history.pop();
        StorageEngine.saveHistory(state.history);

        const count = document.getElementById('historyCount');
        if (count) count.textContent = state.history.length;

        const drawer = document.getElementById('historyDrawer');
        if (drawer && drawer.classList.contains('open')) {
            this.renderHistoryList();
        }
    }

    renderHistoryList() {
        const list = document.getElementById('historyList');
        const count = document.getElementById('historyCount');
        if (!list) return;

        if (!list.dataset.delegated) {
            list.dataset.delegated = '1';
            list.addEventListener('click', (e) => {
                const item = e.target.closest('.history-item');
                if (!item) return;
                const idx = parseInt(item.dataset.index, 10);
                const record = state.history[idx];
                const modeType = (state.currentMode === 'scientific') ? 'sci' : 'std';
                if (record && state[modeType]) {
                    state[modeType].expr = `${record.expr} =`;
                    state[modeType].current = record.result;
                    state[modeType].waitingForNewNumber = true;
                    this.updateDisplay(modeType);
                    copyToClipboard(record.result);
                }
            });
        }

        if (count) count.textContent = state.history.length;
        if (state.history.length === 0) {
            list.innerHTML = '<div class="empty-history">No calculations recorded yet</div>';
            return;
        }

        // Hardened rendering with escapeHtml to prevent DOM XSS injection
        list.innerHTML = state.history.map((item, idx) => `
            <div class="history-item" data-index="${idx}">
                <div class="hist-exp">${escapeHtml(item.expr)} =</div>
                <div class="hist-res">${escapeHtml(item.result)}</div>
            </div>
        `).join('');
    }

    clearHistory() {
        state.history = [];
        StorageEngine.clearHistory();
        this.renderHistoryList();
    }
}

/** Default singleton instance of StandardCalculator */
export const StandardEngine = new StandardCalculator();

// Backward-compatible method exports
export const updateDisplay = (type) => StandardEngine.updateDisplay(type);
export const inputVal = (type, val) => StandardEngine.inputVal(type, val);
export const clear = (type) => StandardEngine.clear(type);
export const backspace = (type) => StandardEngine.backspace(type);
export const toggleSign = (type) => StandardEngine.toggleSign(type);
export const calculate = (type) => StandardEngine.calculate(type);
export const memClear = (type) => StandardEngine.memClear(type);
export const memRecall = (type) => StandardEngine.memRecall(type);
export const memStore = (type) => StandardEngine.memStore(type);
export const memAdd = (type) => StandardEngine.memAdd(type);
export const memSub = (type) => StandardEngine.memSub(type);
export const memSubtract = (type) => StandardEngine.memSub(type);
export const addHistory = (expr, res) => StandardEngine.addHistory(expr, res);
export const renderHistoryList = () => StandardEngine.renderHistoryList();
export const clearHistory = () => StandardEngine.clearHistory();
