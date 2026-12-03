/**
 * ============================================================================
 * CalVerse Pro - Core Mathematical Evaluator & Parser (OOP Architecture)
 * File: src/core/math.js
 * ============================================================================
 * 
 * MODULE OVERVIEW:
 * Encapsulates expression sanitization, angular mode adjustments, factorial computation,
 * token whitelist validation, and sandbox isolation inside the MathEvaluator OOP class.
 * 
 * DESIGN PRINCIPLES (OOP & SECURITY):
 * 1. Encapsulation: Token whitelists, blacklisted script identifiers, and evaluation
 *    sandboxing are protected within private/class methods and frozen objects.
 * 2. Abstraction: Callers consume high-level evaluate() and sanitize() methods without
 *    needing to manage JS parsing rules or regex complexity.
 * 3. Defensive Security:
 *    - Strict token whitelist and keyword blacklist prevents arbitrary JS injection.
 *    - Sandbox function execution shadows sensitive global scopes (window, document, fetch, etc.).
 *    - Prototype freezing prevents prototype pollution attacks.
 * ============================================================================
 */

/**
 * Object-Oriented Mathematical Evaluation and Security Sanitization Engine.
 */
export class MathEvaluator {
    /**
     * Set of sensitive identifiers strictly forbidden in mathematical formulas.
     * @type {ReadonlyArray<string>}
     */
    static #FORBIDDEN_KEYWORDS = Object.freeze([
        'window', 'document', 'globalthis', 'self', 'top', 'parent', 'frames',
        'location', 'fetch', 'xmlhttprequest', 'localstorage', 'sessionstorage',
        'indexeddb', 'cookie', 'alert', 'prompt', 'confirm', 'eval', 'function',
        'constructor', 'prototype', '__proto__', 'import', 'require', 'process'
    ]);

    /**
     * Arguments used to shadow sensitive browser globals within the execution sandbox.
     * @type {ReadonlyArray<string>}
     */
    static #SANDBOX_ARGUMENTS = Object.freeze([
        'window', 'document', 'globalThis', 'self', 'top', 'parent', 'frames',
        'location', 'fetch', 'XMLHttpRequest', 'localStorage', 'sessionStorage',
        'indexedDB', 'alert', 'prompt', 'confirm', 'process'
    ]);

    /**
     * Validates whether an expression contains only permitted mathematical characters and functions.
     * 
     * @param {string} sanitizedExpr - Expression after normalization.
     * @returns {boolean} True if safe, false if suspicious.
     */
    static validateExpression(sanitizedExpr) {
        if (!sanitizedExpr || typeof sanitizedExpr !== 'string') return false;
        if (sanitizedExpr.length > 2000) return false; // Denial-of-Service payload cap

        const lower = sanitizedExpr.toLowerCase();
        for (const word of this.#FORBIDDEN_KEYWORDS) {
            // Check word boundary or property access
            const regex = new RegExp(`\\b${word}\\b|\\.${word}|\\[['"]?${word}`, 'i');
            if (regex.test(lower)) {
                return false;
            }
        }

        // Strip known safe Math members and numeric tokens (including scientific notation)
        const stripped = sanitizedExpr
            .replace(/Math\.(asinh|acosh|atanh|asin|acos|atan|sinh|cosh|tanh|sin|cos|tan|log10|log2|log|sqrt|cbrt|abs|exp|pow|ceil|floor|round|trunc|PI|E)/g, '')
            .replace(/Infinity|NaN/g, '')
            .replace(/[0-9]+(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?|\.[0-9]+(?:[eE][+-]?[0-9]+)?/g, '')
            .replace(/[\+\-\*\/\%\(\)\,\s\^]/g, '');

        // If any unexpected alpha or symbol characters remain, reject the expression
        return stripped.trim().length === 0;
    }

    /**
     * Replaces nested/balanced function calls like fn(...) without failing on inner parentheses.
     * @private
     */
    static _replaceBalancedCall(str, nameRegex, transform) {
        let result = str;
        let guard = 0;
        while (guard++ < 40) {
            const re = new RegExp(nameRegex.source, nameRegex.flags.replace('g', ''));
            const match = re.exec(result);
            if (!match) break;

            const openIdx = match.index + match[0].length - 1;
            let depth = 1;
            let i = openIdx + 1;
            while (i < result.length && depth > 0) {
                if (result[i] === '(') depth++;
                else if (result[i] === ')') depth--;
                i++;
            }
            if (depth !== 0) break;

            const inner = result.slice(openIdx + 1, i - 1);
            const replaced = transform(inner, match);
            result = result.slice(0, match.index) + replaced + result.slice(i);
        }
        return result;
    }

    /**
     * Splits a two-argument expression on a top-level comma (depth 0).
     * @private
     */
    static _splitTopLevelArgs(inner) {
        let depth = 0;
        for (let i = 0; i < inner.length; i++) {
            const ch = inner[i];
            if (ch === '(') depth++;
            else if (ch === ')') depth--;
            else if (ch === ',' && depth === 0) {
                return [inner.slice(0, i).trim(), inner.slice(i + 1).trim()];
            }
        }
        return null;
    }

    /**
     * Sanitizes and converts a human-readable mathematical formula into executable JS.
     * Maps custom UI symbols (×, ÷, −, π) to operators and standard Math methods,
     * and handles degree/radian conversion for trigonometry.
     * 
     * @param {string} expr - Human-readable mathematical formula (e.g., "sin(30) + 5 × 2").
     * @param {'DEG'|'RAD'} [angleMode='DEG'] - Angle mode for trigonometric computations.
     * @returns {string} Executable JavaScript arithmetic string.
     */
    static sanitize(expr, angleMode = 'DEG') {
        if (!expr) return '0';

        let s = String(expr)
            .replace(/×/g, '*')
            .replace(/÷/g, '/')
            .replace(/−/g, '-')
            .replace(/π/g, `${Math.PI}`)
            .replace(/\be\b/g, `${Math.E}`)
            .replace(/\^/g, '**')
            .replace(/\s*\bmod\b\s*/gi, ' % ');

        // Angle mode conversion factor injection
        const radFactor = angleMode === 'DEG' ? ` * (${Math.PI} / 180)` : '';
        const invFactor = angleMode === 'DEG' ? ` * (180 / ${Math.PI})` : '';

        // Hyperbolic replacements (independent of angular mode)
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])asinh\s*\(/, (inner) => `Math.asinh(${inner})`);
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])acosh\s*\(/, (inner) => `Math.acosh(${inner})`);
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])atanh\s*\(/, (inner) => `Math.atanh(${inner})`);
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])sinh\s*\(/, (inner) => `Math.sinh(${inner})`);
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])cosh\s*\(/, (inner) => `Math.cosh(${inner})`);
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])tanh\s*\(/, (inner) => `Math.tanh(${inner})`);

        // Inverse trigonometric replacements
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])asin\s*\(/, (inner) => `(Math.asin(${inner})${invFactor})`);
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])acos\s*\(/, (inner) => `(Math.acos(${inner})${invFactor})`);
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])atan\s*\(/, (inner) => `(Math.atan(${inner})${invFactor})`);

        // Direct trigonometric replacements
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])sin\s*\(/, (inner) => `Math.sin((${inner})${radFactor})`);
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])cos\s*\(/, (inner) => `Math.cos((${inner})${radFactor})`);
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])tan\s*\(/, (inner) => `Math.tan((${inner})${radFactor})`);

        // Binary logarithm: log2(x), log₂(x)
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])log(?:2|₂)\s*\(/, (inner) => `Math.log2(${inner})`);

        // Common logarithm & two-argument custom base logarithm: log(base, value) or log(x) / log10(x)
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])log(?:10|₁₀)?\s*\(/, (inner) => {
            const parts = this._splitTopLevelArgs(inner);
            if (parts) {
                return `(Math.log(${parts[1]}) / Math.log(${parts[0]}))`;
            }
            return `Math.log10(${inner})`;
        });

        // Natural logarithm: ln(x)
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])ln\s*\(/, (inner) => `Math.log(${inner})`);

        // Powers of 10 and 2: tenPow(x), twoPow(x)
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])tenPow\s*\(/, (inner) => `(10 ** (${inner}))`);
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])twoPow\s*\(/, (inner) => `(2 ** (${inner}))`);

        // Square and cube polynomials: sqr(x), cube(x)
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])sqr\s*\(/, (inner) => `((${inner}) * (${inner}))`);
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])cube\s*\(/, (inner) => `((${inner}) * (${inner}) * (${inner}))`);

        // Roots, abs, exp
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])cbrt\s*\(/, (inner) => `Math.cbrt(${inner})`);
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])sqrt\s*\(/, (inner) => `Math.sqrt(${inner})`);
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])abs\s*\(/, (inner) => `Math.abs(${inner})`);
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])exp\s*\(/, (inner) => `Math.exp(${inner})`);

        // Ceiling, Floor, Round, Truncation, Fractional (Decimal Part)
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])ceil\s*\(/, (inner) => `Math.ceil(${inner})`);
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])floor\s*\(/, (inner) => `Math.floor(${inner})`);
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])round\s*\(/, (inner) => `Math.round(${inner})`);
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])trunc\s*\(/, (inner) => `Math.trunc(${inner})`);
        s = this._replaceBalancedCall(s, /(?<![a-zA-Z\.])frac\s*\(/, (inner) => `((${inner}) - Math.trunc(${inner}))`);

        return s;
    }

    /**
     * Calculates the factorial of an integer n (n!).
     * Guarded with bounds check to prevent CPU exhaustion.
     * 
     * @param {number} n - Non-negative integer (capped at 170 to stay within IEEE-754 range).
     * @returns {number} Factorial result, or NaN if input is negative/non-integer.
     */
    static factorial(n) {
        if (n < 0 || !Number.isInteger(n) || n > 170) return NaN;
        if (n === 0 || n === 1) return 1;
        let r = 1;
        for (let i = 2; i <= n; i++) r *= i;
        return r;
    }

    /**
     * Safely evaluates a mathematical expression string and returns the computed result.
     * Supports factorials, trigonometric angle modes, and IEEE-754 precision correction.
     * 
     * @param {string} expression - The math expression string to evaluate.
     * @param {'DEG'|'RAD'} [angleMode='DEG'] - Selected angle mode.
     * @returns {string} String representation of evaluated number, or 'Error'.
     */
    static evaluate(expression, angleMode = 'DEG') {
        if (!expression || typeof expression !== 'string') return 'Error';

        try {
            // Pre-process factorial notation (e.g. "5!" becomes "120")
            let exp = expression.replace(/(\d+)!/g, (_, num) => {
                const f = this.factorial(parseInt(num, 10));
                return Number.isFinite(f) ? f.toString() : 'NaN';
            });

            const sanitized = this.sanitize(exp, angleMode);

            // Strict Whitelist Security Validation
            if (!this.validateExpression(sanitized)) {
                return 'Error';
            }

            // Execute within a hardened sandbox where browser environment globals are shadowed
            const sandbox = new Function(
                ...this.#SANDBOX_ARGUMENTS,
                `"use strict"; return (${sanitized});`
            );

            const result = sandbox(...this.#SANDBOX_ARGUMENTS.map(() => undefined));
            if (typeof result !== 'number' || !Number.isFinite(result)) return 'Error';

            // Trim float rounding drift up to 10 decimal places
            return parseFloat(result.toFixed(10)).toString();
        } catch (e) {
            return 'Error';
        }
    }
}

// Freeze class definition against runtime tampering
Object.freeze(MathEvaluator);
Object.freeze(MathEvaluator.prototype);

/**
 * Backward-compatible exports matching existing codebase signatures.
 */
export const sanitizeForEval = (expr, angleMode = 'DEG') => MathEvaluator.sanitize(expr, angleMode);
export const factorial = (n) => MathEvaluator.factorial(n);
export const evaluateMath = (expr, angleMode = 'DEG') => MathEvaluator.evaluate(expr, angleMode);
