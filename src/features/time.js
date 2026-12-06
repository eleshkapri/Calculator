/**
 * ============================================================================
 * CalVerse Pro - Time Calculation & Stopwatch Engine (OOP Architecture)
 * File: src/features/time.js
 * ============================================================================
 * 
 * MODULE OVERVIEW:
 * Object-oriented multi-tool temporal calculation and chronometer engine:
 * 1. Time Unit Keypad: Dedicated keypad accepting hours, minutes, seconds, and milliseconds
 *    with compound duration grouping, scalar multiplication/division, and ratio calculation.
 * 2. Time Duration & Shift: Computes elapsed duration between clock times and shifts times.
 * 3. Unix Epoch Converter: Real-time live UTC epoch counter with bidirectional converters.
 * 4. Precision Digital Stopwatch: Millisecond chronometer with Lap times recording.
 * 
 * OOP PRINCIPLES:
 * 1. Inheritance: Extends BaseCalculator.
 * 2. Encapsulation: Stopwatch intervals, epoch ticker timers, and keypad state buffers
 *    are protected instance properties of TimeCalculator.
 * 3. Security: Evaluates temporal arithmetic inside a strict sandbox with expression token validation.
 * ============================================================================
 */

import { BaseCalculator } from './base.js';
import { SoundFx } from '../core/sound.js';
import { copyToClipboard, escapeHtml } from '../core/dom.js';
import { addHistory } from './standard.js';

export class TimeCalculator extends BaseCalculator {
    static #SANDBOX_ARGS = Object.freeze([
        'window', 'document', 'globalThis', 'self', 'top', 'parent', 'frames',
        'location', 'fetch', 'XMLHttpRequest', 'localStorage', 'sessionStorage',
        'indexedDB', 'alert', 'prompt', 'confirm', 'process'
    ]);

    constructor(id = 'time') {
        super(id);
        this.swStartTime = 0;
        this.swElapsedTime = 0;
        this.swTimerInterval = null;
        this.swIsRunning = false;
        this.swLaps = [];
        this.epochTickerInterval = null;

        // Keypad State
        this.keypadExpr = '';
        this.keypadBuffer = '';
        this.keypadFormatMode = 'HMS'; // 'HMS', 'DEC', 'MIN', 'SEC'
        this.keypadLastSeconds = 0;
        this.isCalculated = false;
        this.lastIsRatio = false;
    }

    /**
     * Bootstraps default displays and starts the live epoch ticker.
     */
    init() {
        if (!this.isInitialized) {
            this.markInitialized();

            ['timeStart', 'timeEnd', 'timeBreak'].forEach(id => {
                const el = document.getElementById(id);
                if (el) {
                    el.addEventListener('input', () => this.calculateDuration(false));
                    el.addEventListener('change', () => this.calculateDuration(false));
                }
            });

            ['t1Hours', 't1Mins', 't1Secs', 't2Hours', 't2Mins', 't2Secs', 'timeMathOp'].forEach(id => {
                const el = document.getElementById(id);
                if (el) {
                    el.addEventListener('input', () => this.calculateMath(false));
                    el.addEventListener('change', () => this.calculateMath(false));
                }
            });

            const epIn = document.getElementById('epochInput');
            if (epIn) epIn.addEventListener('input', () => this.convertEpochToDate(false));

            const dtEpIn = document.getElementById('dateToEpochInput');
            if (dtEpIn) {
                dtEpIn.addEventListener('input', () => this.convertDateToEpoch(false));
                dtEpIn.addEventListener('change', () => this.convertDateToEpoch(false));
            }
        }

        this.updateKeypadScreen();
        this.calculateDuration(false);
        this.calculateMath(false);
        this.startEpochTicker();
    }

    // --- Time Keypad Methods ---
    inputKeypad(val) {
        this.playFeedback(500);

        if (['+', '−', '×', '÷', '%'].includes(val)) {
            if (this.isCalculated) {
                // Chain from previous calculated answer
                const prevFormatted = this.lastIsRatio 
                    ? this.keypadLastSeconds.toString() 
                    : this.formatSeconds(this.keypadLastSeconds, 'HMS');
                this.keypadExpr = `${prevFormatted} ${val} `;
                this.keypadBuffer = '';
                this.isCalculated = false;
            } else {
                if (this.keypadBuffer) {
                    this.keypadExpr += this.keypadBuffer + ' ';
                    this.keypadBuffer = '';
                }
                this.keypadExpr = this.keypadExpr.trimEnd() + ` ${val} `;
            }
        } else if (val === '.') {
            if (this.isCalculated) {
                this.keypadExpr = '';
                this.keypadBuffer = '0.';
                this.isCalculated = false;
            } else if (!this.keypadBuffer.includes('.')) {
                this.keypadBuffer = (this.keypadBuffer || '0') + '.';
            }
        } else {
            // Numeric Digits (0-9)
            if (this.isCalculated) {
                this.keypadExpr = '';
                this.keypadBuffer = val;
                this.isCalculated = false;
            } else {
                this.keypadBuffer += val;
            }
        }
        this.updateKeypadScreen();
        this.calculateKeypad(false);
    }

    inputUnit(unit) {
        this.playFeedback(550);
        if (this.isCalculated) {
            this.keypadExpr = '';
            this.keypadBuffer = '';
            this.isCalculated = false;
        }

        const num = this.keypadBuffer || (this.keypadExpr ? '' : '1');
        if (!num && !this.keypadExpr) return;

        this.keypadExpr += num + unit + ' ';
        this.keypadBuffer = '';
        this.updateKeypadScreen();
        this.calculateKeypad(false);
    }

    clearKeypad() {
        this.playFeedback(450);
        this.keypadExpr = '';
        this.keypadBuffer = '';
        this.keypadLastSeconds = 0;
        this.isCalculated = false;
        this.lastIsRatio = false;
        this.updateKeypadScreen();
    }

    backspaceKeypad() {
        this.playFeedback(480);
        if (this.isCalculated) {
            this.isCalculated = false;
        }
        if (this.keypadBuffer.length > 0) {
            this.keypadBuffer = this.keypadBuffer.slice(0, -1);
        } else if (this.keypadExpr.length > 0) {
            this.keypadExpr = this.keypadExpr.trimEnd();
            const units = ['m.sec', 'hour', 'min', 'sec'];
            let foundUnit = false;
            for (const u of units) {
                if (this.keypadExpr.endsWith(u)) {
                    this.keypadExpr = this.keypadExpr.slice(0, -u.length).trimEnd();
                    foundUnit = true;
                    break;
                }
            }
            if (!foundUnit) {
                this.keypadExpr = this.keypadExpr.slice(0, -1);
            }
        }
        this.updateKeypadScreen();
        this.calculateKeypad(false);
    }

    updateKeypadScreen() {
        const exprEl = document.getElementById('timeKeypadExpression');
        const resEl = document.getElementById('timeKeypadResult');
        const bdEl = document.getElementById('timeKeypadBreakdown');
        const fullDisplay = (this.keypadExpr + this.keypadBuffer).trim();
        if (exprEl) exprEl.textContent = fullDisplay;
        if (!fullDisplay) {
            this.keypadLastSeconds = 0;
            this.lastIsRatio = false;
            if (resEl) resEl.textContent = '--';
            if (bdEl) bdEl.innerHTML = '<span>-- Hours</span> • <span>-- Minutes</span> • <span>-- Seconds</span>';
        }
    }

    formatSeconds(totalSec, mode = 'HMS') {
        const isNeg = totalSec < 0;
        const absSec = Math.abs(totalSec);

        if (mode === 'DEC') {
            const dec = (absSec / 3600).toFixed(3);
            return `${isNeg ? '−' : ''}${parseFloat(dec)} Hours`;
        }
        if (mode === 'MIN') {
            const mins = (absSec / 60).toFixed(2);
            return `${isNeg ? '−' : ''}${parseFloat(mins).toLocaleString()} min`;
        }
        if (mode === 'SEC') {
            return `${isNeg ? '−' : ''}${parseFloat(absSec.toFixed(3)).toLocaleString()} sec`;
        }

        // HMS format (e.g. 6hour 20min 15sec)
        const ms = Math.round((absSec % 1) * 1000);
        const totalWholeSec = Math.floor(absSec);
        const h = Math.floor(totalWholeSec / 3600);
        const m = Math.floor((totalWholeSec % 3600) / 60);
        const s = totalWholeSec % 60;

        const parts = [];
        if (h > 0 || (m === 0 && s === 0 && ms === 0)) parts.push(`${h}hour`);
        if (m > 0 || (h > 0 && s > 0)) parts.push(`${m}min`);
        if (s > 0 || (h === 0 && m === 0 && ms === 0)) parts.push(`${s}sec`);
        if (ms > 0) parts.push(`${ms}m.sec`);

        const resStr = parts.join(' ') || '0hour 0min';
        return `${isNeg ? '− ' : ''}${resStr}`;
    }

    calculateKeypad(isFinal = true) {
        const rawExpr = (this.keypadExpr + this.keypadBuffer).trim();
        if (!rawExpr || rawExpr === '0') return;

        try {
            let s = rawExpr;

            // Normalize operator glyphs
            s = s.replace(/×/g, '*')
                 .replace(/÷/g, '/')
                 .replace(/−/g, '-');

            const unitMultipliers = {
                'hour': 3600,
                'min': 60,
                'sec': 1,
                'm.sec': 0.001
            };

            // 1. Tag each (number + unit) as an absolute seconds token: __T__<sec>__
            let tagged = s.replace(/(\d+(?:\.\d+)?)\s*(hour|min|sec|m\.sec)/g, (_, val, unit) => {
                const sec = parseFloat(val) * (unitMultipliers[unit] || 1);
                return `__T__${sec}__`;
            });

            // 2. Group adjacent time tokens with NO intervening operator into compound duration
            while (/__T__([0-9.]+)__\s+__T__([0-9.]+)__/.test(tagged)) {
                tagged = tagged.replace(/__T__([0-9.]+)__\s+__T__([0-9.]+)__/g, (m, a, b) => {
                    const sum = parseFloat(a) + parseFloat(b);
                    return `__T__${sum}__`;
                });
            }

            // 3. Detect if this is a division of duration by duration (e.g. 2hour / 30min -> 4)
            const isDurationDiv = /__T__([0-9.]+)__\s*\/\s*__T__([0-9.]+)__/.test(tagged) &&
                !/[\+\-]/.test(tagged);

            // 4. Convert all __T__<sec>__ tokens to parenthesized expressions (sec)
            let mathExpr = tagged.replace(/__T__([0-9.]+)__/g, '($1)');

            // 5. Handle percentage notation (e.g. * 50% -> * 0.5)
            mathExpr = mathExpr.replace(/([\*\/])\s*(\d+(?:\.\d+)?)\s*%/g, '$1 ($2 / 100)');
            mathExpr = mathExpr.replace(/([\+\-])\s*(\d+(?:\.\d+)?)\s*%/g, '$1 ($2 / 100)');
            mathExpr = mathExpr.replace(/(\d+(?:\.\d+)?)\s*%/g, '($1 / 100)');

            // Strip trailing operator for live evaluation while user is typing
            mathExpr = mathExpr.replace(/[\+\-\*\/%]\s*$/, '');

            // Token Whitelist Validation: only numbers, operators, parens, spaces
            const remainderChars = mathExpr.replace(/[0-9.]+/g, '').replace(/[\+\-\*\/\%\(\)\s]/g, '');
            if (remainderChars.length > 0) return;

            // Execute in hardened sandbox
            const sandbox = new Function(
                ...TimeCalculator.#SANDBOX_ARGS,
                `"use strict"; return (${mathExpr});`
            );
            const evaluatedSec = sandbox(...TimeCalculator.#SANDBOX_ARGS.map(() => undefined));

            if (typeof evaluatedSec === 'number' && Number.isFinite(evaluatedSec)) {
                this.keypadLastSeconds = evaluatedSec;
                this.lastIsRatio = isDurationDiv;

                let formatted = '';
                if (isDurationDiv) {
                    formatted = `${parseFloat(evaluatedSec.toFixed(4))}× (Ratio)`;
                } else {
                    formatted = this.formatSeconds(evaluatedSec, this.keypadFormatMode);
                }
                
                const resEl = document.getElementById('timeKeypadResult');
                const bdEl = document.getElementById('timeKeypadBreakdown');
                if (resEl) resEl.textContent = formatted;

                if (bdEl) {
                    if (isDurationDiv) {
                        bdEl.innerHTML = `<span>Ratio Multiplier: ${parseFloat(evaluatedSec.toFixed(4))}×</span> • <span>Dimensionless Result</span>`;
                    } else {
                        const decH = (evaluatedSec / 3600).toFixed(3);
                        const totM = (evaluatedSec / 60).toFixed(1);
                        const totS = evaluatedSec.toFixed(0);
                        bdEl.innerHTML = `<span>${parseFloat(decH).toLocaleString()} Hours</span> • <span>${parseFloat(totM).toLocaleString()} Minutes</span> • <span>${parseFloat(totS).toLocaleString()} Seconds</span>`;
                    }
                }

                if (isFinal) {
                    this.playFeedback(850, 'triangle', 0.05);
                    this.isCalculated = true;
                    addHistory(rawExpr, formatted);
                }
            }
        } catch (e) {
            if (isFinal) {
                const resEl = document.getElementById('timeKeypadResult');
                if (resEl) resEl.textContent = 'Invalid Time';
            }
        }
    }

    toggleFormat() {
        this.playFeedback(600);
        if (this.lastIsRatio) return;
        const modes = ['HMS', 'DEC', 'MIN', 'SEC'];
        const labels = { HMS: 'Format: H:M:S', DEC: 'Format: Dec Hours', MIN: 'Format: Total Mins', SEC: 'Format: Total Secs' };
        const nextIdx = (modes.indexOf(this.keypadFormatMode) + 1) % modes.length;
        this.keypadFormatMode = modes[nextIdx];

        const badge = document.getElementById('timeFormatModeBadge');
        if (badge) badge.textContent = labels[this.keypadFormatMode];

        const hasActiveExpr = Boolean((this.keypadExpr + this.keypadBuffer).trim() || this.isCalculated);
        if (!hasActiveExpr) return;

        const formatted = this.formatSeconds(this.keypadLastSeconds, this.keypadFormatMode);
        const resEl = document.getElementById('timeKeypadResult');
        if (resEl) resEl.textContent = formatted;
    }

    copyKeypadResult() {
        const resEl = document.getElementById('timeKeypadResult');
        if (resEl) this.copyText(resEl.textContent);
    }

    calculateDuration(withAudio = true) {
        if (withAudio) this.playFeedback(600);
        const sEl = document.getElementById('timeStart');
        const eEl = document.getElementById('timeEnd');
        const bEl = document.getElementById('timeBreak');
        if (!sEl || !eEl) return;

        const primEl = document.getElementById('timeDurationPrimary');
        const decEl = document.getElementById('timeDurationDecimal');
        const minEl = document.getElementById('timeDurationMinutes');
        const secEl = document.getElementById('timeDurationSeconds');

        const startVal = sEl.value;
        const endVal = eEl.value;
        const breakMins = parseInt(bEl ? bEl.value : '0', 10) || 0;

        if (!startVal || !endVal) {
            if (primEl) primEl.textContent = '--';
            if (decEl) decEl.textContent = '--';
            if (minEl) minEl.textContent = '--';
            if (secEl) secEl.textContent = '--';
            return;
        }

        const [sH, sM, sS = 0] = startVal.split(':').map(Number);
        const [eH, eM, eS = 0] = endVal.split(':').map(Number);

        let startTotalSec = sH * 3600 + sM * 60 + sS;
        let endTotalSec = eH * 3600 + eM * 60 + eS;

        if (endTotalSec < startTotalSec) {
            endTotalSec += 24 * 3600;
        }

        let netSec = (endTotalSec - startTotalSec) - (breakMins * 60);
        if (netSec < 0) netSec = 0;

        const h = Math.floor(netSec / 3600);
        const m = Math.floor((netSec % 3600) / 60);
        const s = netSec % 60;
        const decimalHrs = (netSec / 3600).toFixed(2);
        const totalMins = Math.floor(netSec / 60);

        if (primEl) primEl.textContent = `${h}h ${m}m ${String(s).padStart(2, '0')}s`;
        if (decEl) decEl.textContent = `${decimalHrs} hrs`;
        if (minEl) minEl.textContent = `${totalMins.toLocaleString()} mins`;
        if (secEl) secEl.textContent = `${netSec.toLocaleString()} sec`;
    }

    calculateMath(withAudio = true) {
        if (withAudio) this.playFeedback(600);
        const h1El = document.getElementById('t1Hours');
        const m1El = document.getElementById('t1Mins');
        const s1El = document.getElementById('t1Secs');
        const h2El = document.getElementById('t2Hours');
        const m2El = document.getElementById('t2Mins');
        const s2El = document.getElementById('t2Secs');
        const opEl = document.getElementById('timeMathOp');
        if (!h1El || !h2El || !opEl) return;

        const resEl = document.getElementById('timeMathResult');
        const sResEl = document.getElementById('timeMathSecs');
        const mResEl = document.getElementById('timeMathMins');

        const anyFilled = [h1El, m1El, s1El, h2El, m2El, s2El].some(el => el?.value?.trim() !== '');
        if (!anyFilled) {
            if (resEl) resEl.textContent = '--';
            if (sResEl) sResEl.textContent = '--';
            if (mResEl) mResEl.textContent = '--';
            return;
        }

        const t1H = parseInt(h1El.value, 10) || 0;
        const t1M = parseInt(m1El?.value, 10) || 0;
        const t1S = parseInt(s1El?.value, 10) || 0;
        const t2H = parseInt(h2El.value, 10) || 0;
        const t2M = parseInt(m2El?.value, 10) || 0;
        const t2S = parseInt(s2El?.value, 10) || 0;
        const op = opEl.value;

        const sec1 = t1H * 3600 + t1M * 60 + t1S;
        const sec2 = t2H * 3600 + t2M * 60 + t2S;

        let resSec = op === 'add' ? sec1 + sec2 : sec1 - sec2;
        const isNegative = resSec < 0;
        resSec = Math.abs(resSec);

        const h = Math.floor(resSec / 3600);
        const m = Math.floor((resSec % 3600) / 60);
        const s = resSec % 60;

        const prefix = isNegative ? '− ' : '';

        if (resEl) resEl.textContent = `${prefix}${h}h ${m}m ${String(s).padStart(2, '0')}s`;
        if (sResEl) sResEl.textContent = `${prefix}${resSec.toLocaleString()} s`;
        if (mResEl) mResEl.textContent = `${prefix}${(resSec / 60).toFixed(2)} m`;
    }

    // Stopwatch
    toggleStopwatch() {
        this.playFeedback(700);
        const startBtn = document.getElementById('swStartBtn');
        if (this.swIsRunning) {
            clearInterval(this.swTimerInterval);
            this.swElapsedTime += Date.now() - this.swStartTime;
            this.swIsRunning = false;
            if (startBtn) {
                startBtn.textContent = 'Resume';
                startBtn.classList.remove('running');
            }
        } else {
            this.swStartTime = Date.now();
            this.swTimerInterval = setInterval(() => this.updateStopwatchDisplay(), 10);
            this.swIsRunning = true;
            if (startBtn) {
                startBtn.textContent = 'Stop';
                startBtn.classList.add('running');
            }
        }
    }

    updateStopwatchDisplay() {
        const time = this.swElapsedTime + (Date.now() - this.swStartTime);
        const ms = Math.floor((time % 1000) / 10);
        const totalSec = Math.floor(time / 1000);
        const s = totalSec % 60;
        const m = Math.floor((totalSec / 60) % 60);
        const h = Math.floor(totalSec / 3600);

        const fmt = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
        const disp = document.getElementById('stopwatchDisplay');
        if (disp) disp.textContent = fmt;
    }

    lapStopwatch() {
        if (!this.swIsRunning) return;
        this.playFeedback(650);
        const time = this.swElapsedTime + (Date.now() - this.swStartTime);
        const prevTotal = this.swLaps.reduce((acc, l) => acc + l.splitMs, 0);
        const splitMs = time - prevTotal;

        this.swLaps.unshift({
            lapNum: this.swLaps.length + 1,
            splitMs,
            totalMs: time
        });
        this.renderLaps();
    }

    renderLaps() {
        const container = document.getElementById('swLapsContainer');
        if (!container) return;

        if (this.swLaps.length === 0) {
            container.innerHTML = '<div class="empty-laps">No lap times recorded</div>';
            return;
        }

        const formatMs = (ms) => {
            const centis = Math.floor((ms % 1000) / 10);
            const totalSec = Math.floor(ms / 1000);
            const s = totalSec % 60;
            const m = Math.floor((totalSec / 60) % 60);
            const h = Math.floor(totalSec / 3600);
            return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
        };

        const splits = this.swLaps.map(l => l.splitMs);
        const minSplit = Math.min(...splits);
        const maxSplit = Math.max(...splits);

        container.innerHTML = this.swLaps.map(l => {
            let badge = '';
            if (this.swLaps.length > 1) {
                if (l.splitMs === minSplit) badge = '<span class="lap-tag fastest">Fastest</span>';
                else if (l.splitMs === maxSplit) badge = '<span class="lap-tag slowest">Slowest</span>';
            }
            return `
                <div class="lap-row">
                    <span class="lap-number">Lap ${escapeHtml(l.lapNum)} ${badge}</span>
                    <span class="lap-split">+${formatMs(l.splitMs)}</span>
                    <span class="lap-total">${formatMs(l.totalMs)}</span>
                </div>
            `;
        }).join('');
    }

    resetStopwatch() {
        this.playFeedback(450);
        clearInterval(this.swTimerInterval);
        this.swIsRunning = false;
        this.swElapsedTime = 0;
        this.swLaps = [];
        const disp = document.getElementById('stopwatchDisplay');
        const startBtn = document.getElementById('swStartBtn');
        const container = document.getElementById('swLapsContainer');
        if (disp) disp.textContent = '00:00:00.00';
        if (startBtn) {
            startBtn.textContent = 'Start';
            startBtn.classList.remove('running');
        }
        if (container) container.innerHTML = '<div class="empty-laps">No lap times recorded</div>';
    }

    // Unix Epoch
    startEpochTicker() {
        const updateEpoch = () => {
            const el = document.getElementById('currentEpochVal');
            if (el) el.textContent = Math.floor(Date.now() / 1000);
        };
        updateEpoch();
        if (!this.epochTickerInterval) {
            this.epochTickerInterval = setInterval(updateEpoch, 1000);
        }
    }

    convertEpochToDate(withAudio = true) {
        if (withAudio) this.playFeedback(600);
        const inp = document.getElementById('epochInput');
        if (!inp) return;
        const primEl = document.getElementById('epochResultPrimary');
        const secEl = document.getElementById('epochResultSecondary');
        const raw = inp.value.trim();
        if (!raw) {
            if (primEl) primEl.textContent = '--';
            if (secEl) secEl.textContent = 'Select a conversion above';
            return;
        }
        const ep = parseInt(raw, 10);
        if (isNaN(ep)) return;

        const d = new Date(ep * 1000);
        if (isNaN(d.getTime())) return;
        if (primEl) primEl.textContent = d.toLocaleString();
        if (secEl) {
            secEl.innerHTML = `
                UTC: <strong>${escapeHtml(d.toUTCString())}</strong><br>
                ISO: <strong>${escapeHtml(d.toISOString())}</strong>
            `;
        }
    }

    convertDateToEpoch(withAudio = true) {
        if (withAudio) this.playFeedback(600);
        const dtInp = document.getElementById('dateToEpochInput');
        if (!dtInp) return;
        const primEl = document.getElementById('epochResultPrimary');
        const secEl = document.getElementById('epochResultSecondary');
        if (!dtInp.value) {
            if (primEl) primEl.textContent = '--';
            if (secEl) secEl.textContent = 'Select a conversion above';
            return;
        }

        const d = new Date(dtInp.value);
        if (isNaN(d.getTime())) return;
        const epochSec = Math.floor(d.getTime() / 1000);
        if (primEl) primEl.textContent = `${epochSec} Epoch`;
        if (secEl) secEl.textContent = `${d.toUTCString()} (Local: ${d.toLocaleString()})`;
    }
}

/** Default singleton instance of TimeCalculator */
export const TimeEngine = new TimeCalculator();
