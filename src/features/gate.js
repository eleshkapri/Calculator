/**
 * ============================================================================
 * CalVerse Pro - GATE Virtual Calculator (TCS iON Examination Engine)
 * File: src/features/gate.js
 * ============================================================================
 * 
 * MODULE OVERVIEW:
 * 1:1 behavioral and visual replication of the official TCS iON Scientific Calculator
 * (`oscZenoedited.js`) used in the Graduate Aptitude Test in Engineering (GATE).
 * 
 * KEY EXAM-FAITHFUL MECHANICS:
 * 1. Strictly Postfix Unary Operations:
 *    - Clicking unary functions (`sin`, `cos`, `ln`, `√`, `x²`, etc.) evaluates
 *      immediately on the current operand, updates the lower display box, and
 *      writes/nests official notation in the upper expression box (e.g. `sind(30)`,
 *      `cosd(sind(30))`, `logXbase2(8)`, `powe(1)`, `powten(2)`, `reciproc(5)`).
 * 2. Official Binary Operator Behavior & Presentation:
 *    - `logᵧx`: Computes log_y(x) (`x` first, then base `y`: `8 logᵧx 2 =` -> `8logxBasey2`, `3`).
 *    - `ʸ√x` (`yroot`): Computes n-th root including negative odd roots (`-8 yroot 3 =` -> `-2`).
 *    - `Exp`: Enters scientific base-10 exponent (`2 Exp 3 =` -> `2e+3`, `2000`; `2 Exp 3 +/- =` -> `2e-3`, `0.002`).
 *    - `%`: Evaluates `x / 100 * y` with operator precedence above `*` and `/`.
 *    - Retains left operand in lower box while awaiting second operand; no trailing `=`.
 * 3. Operator Precedence & Parentheses Stack Machine:
 *    - Full `opCodeArray` / `stackArray` / `openArray` shunting evaluation with `(` / `)`.
 * 4. Precision, Domain & Error Handling:
 *    - Official `toFixed` noise trimmer (`0.1 + 0.2` -> `0.3`, full decimals on `1/3`).
 *    - Exact special trig angles (`sind(180)=0`, `cosd(90)=0`, `tand(90)=Math Error`).
 *    - Lanczos Gamma function for non-integer factorials (`2.5!` = `3.323350970447843`).
 *    - `Infinity` / `-Infinity` / `Math Error` lock state until `C` is pressed.
 * ============================================================================
 */

import { BaseCalculator } from './base.js';
import { state } from '../core/state.js';

export class GateCalculator extends BaseCalculator {
    static #STR_NAN = 'NaN';
    static #STR_INF = 'Infinity';
    static #STR_MATH_ERROR = 'Math Error';
    static #MAX_LENGTH = 8; // Allows up to 9 manually typed characters, matching TCS iON maxLength

    // TCS iON internal state machine registers
    #opCodeArray = [];
    #stackArray = [];
    #openArray = [];
    #trigDisplay = '';
    #displayString = '';
    #stackVal1 = 1;
    #stackVal2 = 0;
    #opCode = 0;
    #newOpCode = 0;
    #stackVal = 0;
    #boolClear = true;
    #trig = 0;

    // Mirror of lower (#keyPad_UserInput) and upper (#keyPad_UserInput1) displays
    #inBoxVal = '0';
    #inBox1Val = '';
    #minimized = false;

    constructor(id = 'gate') {
        super(id);
    }

    /**
     * Returns whether the calculator is locked in an Infinity or Math Error state.
     * Matches TCS iON `inBox.val().indexOf("Infinity") > -1 || inBox.val().indexOf(strMathError) > -1`.
     * @returns {boolean}
     */
    #isErrorLocked() {
        const val = String(this.#inBoxVal);
        return val.includes(GateCalculator.#STR_INF) || val.includes(GateCalculator.#STR_MATH_ERROR);
    }

    /**
     * Returns active angular unit ('deg' or 'rad').
     * @returns {'deg'|'rad'}
     */
    #getModeSelected() {
        return (state.gate && state.gate.angleMode === 'RAD') ? 'rad' : 'deg';
    }

    /**
     * Synchronizes internal registers with shared state and DOM display elements.
     */
    updateDisplay() {
        if (state.gate) {
            state.gate.expr = this.#inBox1Val;
            state.gate.current = String(this.#inBoxVal);
        }

        if (typeof document === 'undefined') return;

        const exprElem = document.getElementById('gateExpr');
        const dispElem = document.getElementById('gateDisplay');
        const memElem = document.getElementById('gateMemoryIndicator');
        const degRadio = document.getElementById('gateRadioDeg');
        const radRadio = document.getElementById('gateRadioRad');
        const gateCard = document.getElementById('gateCard');
        const minBtn = document.getElementById('gateMinBtn');

        if (exprElem) {
            exprElem.value = this.#inBox1Val;
            // Scroll right so newest tail of long formulas remains visible
            exprElem.scrollLeft = exprElem.scrollWidth;
        }

        if (dispElem) {
            dispElem.value = String(this.#inBoxVal);
            dispElem.scrollLeft = dispElem.scrollWidth;
        }

        const memVal = (state.memory && typeof state.memory.gate === 'number') ? state.memory.gate : 0;
        const hasMem = memVal !== 0;
        if (memElem) {
            memElem.textContent = 'M';
            memElem.title = hasMem ? `Memory Stored: ${memVal}` : '';
            memElem.classList.toggle('memoryshow', hasMem);
            memElem.classList.toggle('memoryhide', !hasMem);
        }

        const isDeg = this.#getModeSelected() === 'deg';
        if (degRadio) degRadio.checked = isDeg;
        if (radRadio) radRadio.checked = !isDeg;

        if (gateCard) {
            gateCard.classList.toggle('minimized', this.#minimized);
        }
        if (minBtn) {
            minBtn.textContent = this.#minimized ? '□' : '−';
            minBtn.title = this.#minimized ? 'Restore' : 'Minimize';
        }
    }

    /**
     * Sets trigonometric angle unit ('DEG' or 'RAD').
     * @param {'DEG'|'RAD'} mode
     */
    setAngleMode(mode) {
        this.playFeedback(550);
        if (!state.gate) return;
        state.gate.angleMode = (mode === 'RAD') ? 'RAD' : 'DEG';
        this.updateDisplay();
    }

    /**
     * Toggles minimized window state matching TCS iON's minimize control.
     */
    toggleMinimize() {
        this.playFeedback(500);
        this.#minimized = !this.#minimized;
        this.updateDisplay();
    }

    /**
     * Dispatches digits, decimal point, constants, binary operators, and parentheses.
     * @param {string} val
     */
    inputVal(val) {
        this.playFeedback(500);

        if (val === 'π' || val === 'e') {
            this.#handleConstant(val);
            this.updateDisplay();
            return;
        }

        if (['+', '-', '*', '/', '%', 'mod', 'Exp', '(', ')'].includes(val)) {
            this.#handleBinaryOp(val);
            this.updateDisplay();
            return;
        }

        if (/^[0-9]$/.test(val) || val === '.') {
            this.#handleNumeric(val);
            this.updateDisplay();
        }
    }

    /**
     * Dispatches unary and binary scientific functions matching TCS iON IDs/actions.
     * @param {string} fn
     */
    inputFunc(fn) {
        this.playFeedback(550);

        if (fn === 'pow' || fn === 'yroot' || fn === 'logyx') {
            this.#handleBinaryOp(fn);
            this.updateDisplay();
            return;
        }

        this.#handleUnaryOp(fn);
        this.updateDisplay();
    }

    /**
     * Toggles the sign (+/-) of the lower display value.
     */
    toggleSign() {
        this.playFeedback(500);
        this.#handleUnaryOp('negate');
        this.updateDisplay();
    }

    /**
     * Resets all stacks, flags, and displays (C / All Clear). Memory is preserved.
     */
    clear() {
        this.playFeedback(450);
        this.#inBoxVal = '0';
        this.#displayString = '';
        this.#trigDisplay = '';
        this.#stackArray = [];
        this.#opCodeArray = [];
        this.#openArray = [];
        this.#inBox1Val = '';
        this.#stackVal = 0;
        this.#stackVal1 = 1;
        this.#stackVal2 = 0;
        this.#newOpCode = 0;
        this.#opCode = 0;
        this.#boolClear = true;
        this.#trig = 0;
        this.updateDisplay();
    }

    /**
     * Removes trailing character during active number entry (←).
     */
    backspace() {
        this.playFeedback(480);
        if (this.#isErrorLocked()) return;

        const strInput = String(this.#inBoxVal);
        if (this.#stackVal1 === 1 || this.#stackVal2 === 3) {
            if (strInput.length > 1) {
                const next = strInput.substring(0, strInput.length - 1);
                this.#inBoxVal = (next === '-') ? '0' : next;
            } else {
                this.#inBoxVal = '0';
            }
        }
        this.updateDisplay();
    }

    /**
     * Evaluates all pending operations and displays the full expression without trailing '='.
     */
    calculate() {
        this.playFeedback(700);
        if (this.#isErrorLocked()) return;

        let strInput = String(this.#inBoxVal);

        while (this.#opCode || this.#opCodeArray.length > 0) {
            while (this.#stackArray.length > 0 && this.#stackArray[this.#stackArray.length - 1] === '{') {
                this.#stackArray.pop();
            }
            this.#oscBinaryOperation();
            this.#stackVal = this.#stackArray[this.#stackArray.length - 1];
            this.#opCode = this.#opCodeArray[this.#opCodeArray.length - 1];
            this.#stackArray.pop();
            this.#opCodeArray.pop();
        }

        this.#opCode = 0;
        this.#displayString = '';
        this.#trigDisplay = '';
        this.#stackVal = 0;
        this.#openArray = [];

        if (this.#stackVal1 !== 2) {
            if (this.#stackVal1 === 3 || this.#stackVal2 === 1) {
                if (this.#stackVal2 !== 3) strInput = '';
            }
            if (this.#newOpCode === 9) {
                if (strInput.indexOf('-') > -1) {
                    const lastPlus = this.#inBox1Val.lastIndexOf('+');
                    if (lastPlus > -1) {
                        this.#inBox1Val = this.#inBox1Val.substring(0, lastPlus);
                    }
                } else {
                    this.#inBox1Val = this.#inBox1Val.replace('e+0', 'e+');
                }
            }
            this.#inBox1Val = this.#inBox1Val + strInput;
        }

        this.#stackVal1 = 2;
        this.#newOpCode = 0;
        this.#stackVal2 = 0;
        this.#stackArray = [];
        this.#opCodeArray = [];
        this.updateDisplay();
    }

    // --- Memory Key Handlers (exact TCS iON behavior without intrusive UI popups) ---

    memClear() {
        this.playFeedback(500);
        if (this.#isErrorLocked()) return;
        if (state.memory) state.memory.gate = 0;
        this.#boolClear = true;
        this.updateDisplay();
    }

    memRecall() {
        this.playFeedback(500);
        if (this.#isErrorLocked()) return;
        const mem = parseFloat(state.memory?.gate ?? 0);
        this.#inBoxVal = String(Number.isNaN(mem) ? 0 : mem);
        this.#stackVal1 = 1;
        this.#boolClear = true;
        this.updateDisplay();
    }

    memStore() {
        this.playFeedback(500);
        if (this.#isErrorLocked()) return;
        const raw = String(this.#inBoxVal);
        const x = raw === '' ? 0 : parseFloat(raw);
        if (state.memory) state.memory.gate = Number.isNaN(x) ? 0 : x;
        this.#boolClear = true;
        this.updateDisplay();
    }

    memAdd() {
        this.playFeedback(500);
        if (this.#isErrorLocked()) return;
        const raw = String(this.#inBoxVal);
        const x = raw === '' ? 0 : parseFloat(raw);
        const currentMem = parseFloat(state.memory?.gate ?? 0);
        if (state.memory) state.memory.gate = (Number.isNaN(x) ? 0 : x) + (Number.isNaN(currentMem) ? 0 : currentMem);
        this.#boolClear = true;
        this.updateDisplay();
    }

    memSub() {
        this.playFeedback(500);
        if (this.#isErrorLocked()) return;
        const raw = String(this.#inBoxVal);
        const x = raw === '' ? 0 : parseFloat(raw);
        const currentMem = parseFloat(state.memory?.gate ?? 0);
        if (state.memory) state.memory.gate = (Number.isNaN(currentMem) ? 0 : currentMem) - (Number.isNaN(x) ? 0 : x);
        this.#boolClear = true;
        this.updateDisplay();
    }

    // --- Internal TCS iON State Machine Helpers ---

    #handleNumeric(btnVal) {
        if (this.#isErrorLocked()) return;
        const isDot = btnVal === '.';

        if (this.#boolClear) {
            this.#inBoxVal = '0';
            this.#boolClear = false;
        }

        const str = String(this.#inBoxVal);
        if (str.length > GateCalculator.#MAX_LENGTH) return;

        if (isDot && str.indexOf('.') >= 0 && this.#inBox1Val !== '') {
            this.#inBoxVal = '0.';
            this.#inBox1Val = '';
            return;
        }
        if (isDot && str.indexOf('.') >= 0) {
            return;
        }

        this.#displayCheck();

        if (str !== '0' || str.length > 1 || isDot) {
            this.#inBoxVal = str + btnVal;
        } else {
            this.#inBoxVal = btnVal;
        }
        this.#stackVal1 = 1;
    }

    #handleConstant(constName) {
        if (this.#isErrorLocked()) return;
        const retVal = constName === 'π' ? Math.PI : Math.E;
        this.#displayCheck();
        this.#stackVal1 = 1;
        this.#boolClear = true;
        this.#inBoxVal = String(retVal);
    }

    #handleBinaryOp(op) {
        if (this.#isErrorLocked()) return;

        switch (op) {
            case '+':
                this.#stackCheck('+');
                this.#newOpCode = 1;
                if (this.#opCode === 10 && this.#stackArray.length > 0 && this.#stackArray[this.#stackArray.length - 1] === '{') {
                    this.#opcodeChange();
                }
                this.#operation();
                this.#stackVal1 = 0;
                break;

            case '-':
                this.#stackCheck('-');
                this.#newOpCode = 2;
                if (this.#opCode === 10 && this.#stackArray.length > 0 && this.#stackArray[this.#stackArray.length - 1] === '{') {
                    this.#opcodeChange();
                }
                this.#operation();
                this.#stackVal1 = 0;
                break;

            case '*':
                this.#stackCheck('*');
                this.#newOpCode = 3;
                if (this.#opCode === 1 || this.#opCode === 2) {
                    this.#opcodeChange();
                }
                if (this.#opCode === 10) {
                    const topOp = this.#opCodeArray[this.#opCodeArray.length - 1];
                    if (topOp < 3 || (this.#stackArray.length > 0 && this.#stackArray[this.#stackArray.length - 1] === '{')) {
                        this.#opcodeChange();
                    } else {
                        this.#operation();
                    }
                }
                this.#stackVal1 = 0;
                break;

            case '/':
                this.#stackCheck('/');
                this.#newOpCode = 4;
                if (this.#opCode < 4 && this.#opCode) {
                    this.#opcodeChange();
                }
                if (this.#opCode === 10) {
                    const topOp = this.#opCodeArray[this.#opCodeArray.length - 1];
                    if (topOp < 4 || this.#stackVal1 === 5 || (this.#stackArray.length > 0 && this.#stackArray[this.#stackArray.length - 1] === '{')) {
                        this.#opcodeChange();
                    } else {
                        this.#operation();
                    }
                }
                this.#stackVal1 = 0;
                break;

            case '%':
                this.#stackCheck('%');
                this.#newOpCode = 11;
                if (this.#opCode < 6 && this.#opCode) {
                    this.#opcodeChange();
                }
                if (this.#opCode === 10) {
                    const topOp = this.#opCodeArray[this.#opCodeArray.length - 1];
                    if (topOp < 6 || (this.#stackArray.length > 0 && this.#stackArray[this.#stackArray.length - 1] === '{')) {
                        this.#opcodeChange();
                    } else {
                        this.#operation();
                    }
                }
                this.#stackVal1 = 0;
                break;

            case 'Exp':
                this.#stackCheck('e+0');
                this.#newOpCode = 9;
                if (this.#opCode < 6 && this.#opCode) {
                    this.#opcodeChange();
                }
                if (this.#opCode === 10) {
                    const topOp = this.#opCodeArray[this.#opCodeArray.length - 1];
                    if (topOp < 6 || (this.#stackArray.length > 0 && this.#stackArray[this.#stackArray.length - 1] === '{')) {
                        this.#opcodeChange();
                    } else {
                        this.#operation();
                    }
                }
                this.#stackVal1 = 1;
                this.#stackVal2 = 7;
                break;

            case 'pow':
                this.#stackCheck('^');
                this.#newOpCode = 6;
                if (this.#opCode < 6 && this.#opCode) {
                    this.#opcodeChange();
                }
                if (this.#opCode === 10) {
                    const topOp = this.#opCodeArray[this.#opCodeArray.length - 1];
                    if (topOp < 6 || (this.#stackArray.length > 0 && this.#stackArray[this.#stackArray.length - 1] === '{')) {
                        this.#opcodeChange();
                    } else {
                        this.#operation();
                    }
                }
                this.#stackVal1 = 0;
                break;

            case 'mod':
                this.#stackCheck('mod');
                this.#newOpCode = 5;
                if (this.#opCode === 1 || this.#opCode === 2) {
                    this.#opcodeChange();
                }
                if (this.#opCode === 10) {
                    const topOp = this.#opCodeArray[this.#opCodeArray.length - 1];
                    if (topOp === 1 || topOp === 2 || (this.#stackArray.length > 0 && this.#stackArray[this.#stackArray.length - 1] === '{')) {
                        this.#opcodeChange();
                    } else {
                        this.#operation();
                    }
                }
                this.#stackVal1 = 0;
                break;

            case 'yroot':
                this.#stackCheck('yroot');
                this.#newOpCode = 7;
                if (this.#opCode < 6 && this.#opCode) {
                    this.#opcodeChange();
                }
                if (this.#opCode === 10) {
                    const topOp = this.#opCodeArray[this.#opCodeArray.length - 1];
                    if (topOp < 6 || (this.#stackArray.length > 0 && this.#stackArray[this.#stackArray.length - 1] === '{')) {
                        this.#opcodeChange();
                    } else {
                        this.#operation();
                    }
                }
                this.#stackVal1 = 0;
                break;

            case 'logyx':
                this.#stackCheck('logxBasey');
                this.#newOpCode = 8;
                if (this.#opCode === 1 || this.#opCode === 2) {
                    this.#opcodeChange();
                }
                if (this.#opCode === 10) {
                    const topOp = this.#opCodeArray[this.#opCodeArray.length - 1];
                    if (topOp < 3 || (this.#stackArray.length > 0 && this.#stackArray[this.#stackArray.length - 1] === '{')) {
                        this.#opcodeChange();
                    } else {
                        this.#operation();
                    }
                }
                this.#stackVal1 = 0;
                break;

            case '(':
                this.#displayString = this.#inBox1Val + '(';
                this.#newOpCode = 0;
                this.#inBoxVal = '0';
                if (this.#opCode !== 0) {
                    this.#opcodeChange();
                }
                this.#openArray.push('{');
                this.#stackArray.push('{');
                this.#stackVal1 = 1;
                break;

            case ')':
                if (this.#stackVal2 === 6) {
                    this.#stackVal = parseFloat(this.#inBoxVal);
                    this.#displayString = this.#inBox1Val + this.#inBoxVal + ')';
                } else if (this.#newOpCode !== 10) {
                    if (this.#stackVal1 !== 3) {
                        if (this.#inBox1Val.includes('e+0') && String(this.#inBoxVal).includes('-')) {
                            this.#inBox1Val = this.#inBox1Val.replace('e+0', 'e');
                        } else if (this.#inBox1Val.includes('e+0')) {
                            this.#inBox1Val = this.#inBox1Val.replace('e+0', 'e+');
                        }
                        this.#displayString = this.#inBox1Val + this.#inBoxVal + ')';
                    } else {
                        this.#displayString = this.#inBox1Val + ')';
                    }
                } else {
                    this.#displayString = this.#inBox1Val + ')';
                }

                if (this.#openArray.length > 0) {
                    this.#openArray.pop();
                    this.#newOpCode = 10;
                    while (this.#opCodeArray.length > 0 || this.#openArray.length > 0) {
                        if (this.#stackArray[this.#stackArray.length - 1] === '{') {
                            this.#stackArray.pop();
                            break;
                        }
                        this.#oscBinaryOperation();
                        this.#stackVal = this.#stackArray[this.#stackArray.length - 1];
                        if (this.#stackVal === '{') {
                            this.#stackArray.pop();
                            this.#opCode = 0;
                            break;
                        }
                        this.#stackArray.pop();
                        this.#opCode = this.#opCodeArray[this.#opCodeArray.length - 1];
                        this.#opCodeArray.pop();
                        if (this.#opCodeArray.length === 0 && this.#stackArray.length > 0 && this.#stackArray[this.#stackArray.length - 1] !== '{') {
                            this.#stackVal = this.#stackArray[this.#stackArray.length - 1];
                        }
                    }
                } else {
                    return;
                }
                this.#stackVal2 = 1;
                this.#stackVal1 = 5;
                break;

            default:
                return;
        }

        if (this.#opCode) {
            this.#oscBinaryOperation();
        } else {
            this.#stackVal = parseFloat(this.#inBoxVal);
            this.#boolClear = true;
        }
        this.#opCode = this.#newOpCode;
        this.#inBox1Val = this.#displayString;
    }

    #handleUnaryOp(fn) {
        if (this.#isErrorLocked()) return;

        const x = parseFloat(this.#inBoxVal);
        const mode = this.#getModeSelected();
        let retVal;

        switch (fn) {
            case 'negate':
                retVal = -x;
                this.#trig = 1;
                this.#stackVal2 = 3;
                break;
            case 'inv':
                retVal = 1 / x;
                this.#displayTrignometric('reciproc', x);
                break;
            case 'sqr':
                retVal = x * x;
                this.#displayTrignometric('sqr', x);
                break;
            case 'sqrt':
                retVal = Math.sqrt(x);
                this.#displayTrignometric('sqrt', x);
                break;
            case 'cube':
                retVal = x * x * x;
                this.#displayTrignometric('cube', x);
                break;
            case 'cbrt':
                retVal = GateCalculator.#nthroot(x, 3);
                this.#displayTrignometric('cuberoot', x);
                break;
            case 'ln':
                retVal = Math.log(x);
                this.#displayTrignometric('ln', x);
                break;
            case 'log':
                retVal = Math.log(x) / Math.LN10;
                this.#displayTrignometric('log', x);
                break;
            case 'exp':
                retVal = Math.exp(x);
                this.#displayTrignometric('powe', x);
                break;
            case 'tenPow':
                retVal = Math.pow(10, x);
                if (retVal % 10 !== 0 && (Math.abs(retVal) < 0.00000001 || Math.abs(retVal) > 100000000) && (x % 1 === 0)) {
                    retVal = retVal.toPrecision(7);
                }
                this.#displayTrignometric('powten', x);
                break;
            case 'sin':
                retVal = GateCalculator.#sinCalc(mode, x);
                this.#modeText('sin', x);
                this.#trig = 1;
                break;
            case 'cos':
                retVal = GateCalculator.#cosCalc(mode, x);
                this.#modeText('cos', x);
                this.#trig = 1;
                break;
            case 'tan':
                retVal = GateCalculator.#tanCalc(mode, x);
                this.#modeText('tan', x);
                this.#trig = 1;
                break;
            case 'asin':
                retVal = GateCalculator.#sinInvCalc(mode, x);
                this.#modeText('asin', x);
                this.#trig = 1;
                break;
            case 'acos':
                retVal = GateCalculator.#cosInvCalc(mode, x);
                this.#modeText('acos', x);
                this.#trig = 1;
                break;
            case 'atan':
                retVal = GateCalculator.#tanInvCalc(mode, x);
                this.#modeText('atan', x);
                this.#trig = 1;
                break;
            case 'fact':
                retVal = GateCalculator.#factorial(x);
                this.#displayTrignometric('fact', x);
                break;
            case 'sinh':
                retVal = (Math.pow(Math.E, x) - Math.pow(Math.E, -x)) / 2;
                this.#modeText('sinh', x);
                break;
            case 'cosh':
                retVal = (Math.pow(Math.E, x) + Math.pow(Math.E, -x)) / 2;
                this.#modeText('cosh', x);
                break;
            case 'tanh':
                retVal = (Math.pow(Math.E, x) - Math.pow(Math.E, -x)) / (Math.pow(Math.E, x) + Math.pow(Math.E, -x));
                this.#modeText('tanh', x);
                break;
            case 'asinh':
                retVal = GateCalculator.#inverseSineH(x);
                this.#modeText('sinh-1', x);
                break;
            case 'acosh':
                retVal = Math.log(x + Math.sqrt(x + 1) * Math.sqrt(x - 1));
                this.#modeText('cosh-1', x);
                break;
            case 'atanh':
                retVal = 0.5 * (Math.log(1 + x) - Math.log(1 - x));
                this.#modeText('tanh-1', x);
                break;
            case 'abs':
                retVal = Math.abs(x);
                this.#displayTrignometric('abs', x);
                break;
            case 'log2':
                retVal = Math.log(x) / Math.log(2);
                this.#displayTrignometric('logXbase2', x);
                break;
            default:
                return;
        }

        if (this.#stackVal2 === 1) {
            this.#stackVal = retVal;
        }
        if (this.#stackVal2 !== 3) {
            this.#stackVal2 = 2;
        }
        this.#stackVal1 = 3;
        this.#boolClear = true;

        this.#inBoxVal = String(GateCalculator.#formatTcsResult(retVal, this.#trig));
        this.#trig = 0;
        this.#inBox1Val = this.#displayString;
    }

    #stackCheck(text) {
        if (this.#stackVal1 === 2) {
            this.#inBox1Val = '';
        }
        if (this.#stackVal1 === 0) {
            this.#opCode = 0;
            let x = 1;
            switch (this.#newOpCode) {
                case 5: x = 3; break; // 'mod'
                case 7: x = 5; break; // 'yroot'
                case 8: x = 9; break; // 'logxBasey'
                default: break;
            }
            if (!(this.#inBox1Val.indexOf('e+') > -1)) {
                this.#inBox1Val = this.#inBox1Val.substring(0, this.#inBox1Val.length - x);
            }
            this.#stackVal2 = 2;
        }
        if (this.#stackVal1 === 5 || this.#stackVal2 === 2) {
            this.#stackVal2 = 0;
            this.#displayString = this.#inBox1Val + text;
        } else {
            if (this.#inBox1Val.indexOf('e+0') > -1 && String(this.#inBoxVal).indexOf('-') > -1) {
                this.#inBox1Val = this.#inBox1Val.replace('e+0', 'e');
            } else if (this.#inBox1Val.indexOf('e+0') > -1) {
                this.#inBox1Val = this.#inBox1Val.replace('e+0', 'e+');
            }
            this.#displayString = this.#inBox1Val + this.#inBoxVal + text;
        }
    }

    #operation() {
        while (this.#opCodeArray.length > 0 && this.#opCode) {
            if (this.#opCode === 10) {
                this.#opCode = this.#opCodeArray[this.#opCodeArray.length - 1];
                this.#stackVal = this.#stackArray[this.#stackArray.length - 1];
                if (this.#newOpCode === 1 || this.#newOpCode === 2 || this.#newOpCode <= this.#opCode) {
                    this.#opCodeArray.pop();
                    this.#stackArray.pop();
                } else {
                    this.#opCode = 0;
                    break;
                }
            } else if (this.#stackArray[this.#stackArray.length - 1] === '{') {
                break;
            } else {
                this.#oscBinaryOperation();
                this.#stackVal = this.#stackArray[this.#stackArray.length - 1];
                if (this.#stackVal === '{') {
                    this.#opCode = 0;
                    break;
                }
                this.#opCode = this.#opCodeArray[this.#opCodeArray.length - 1];
                if (this.#newOpCode === 1 || this.#newOpCode === 2 || this.#newOpCode <= this.#opCode) {
                    this.#opCodeArray.pop();
                    this.#stackArray.pop();
                } else {
                    this.#opCode = 0;
                    break;
                }
                if (this.#opCodeArray.length === 0 && this.#stackArray.length > 0 && this.#stackArray[this.#stackArray.length - 1] !== '{') {
                    this.#stackVal = this.#stackArray[this.#stackArray.length - 1];
                }
            }
        }
    }

    #opcodeChange() {
        if (this.#opCode !== 10 && this.#opCode !== 0) {
            this.#opCodeArray.push(this.#opCode);
            this.#stackArray.push(this.#stackVal);
        }
        if (this.#opCode === 0) {
            this.#stackArray.push(this.#stackVal);
        }
        this.#opCode = 0;
    }

    #displayCheck() {
        switch (this.#stackVal1) {
            case 2:
                this.#inBox1Val = '';
                break;
            case 3:
                this.#inBox1Val = this.#inBox1Val.substring(0, this.#inBox1Val.length - this.#trigDisplay.length);
                this.#stackVal2 = 4;
                break;
            case 5: {
                let str = '';
                let remaining = this.#displayString;
                for (let i = this.#openArray.length; i >= 0; i--) {
                    str = str + remaining.substring(0, remaining.indexOf('(') + 1);
                    remaining = remaining.replace(str, '');
                }
                this.#displayString = str.substring(0, str.lastIndexOf('('));
                this.#inBox1Val = this.#displayString;
                this.#stackVal2 = 6;
                break;
            }
            default:
                break;
        }
    }

    #oscBinaryOperation() {
        const x2 = parseFloat(this.#inBoxVal);
        switch (this.#opCode) {
            case 9:
                this.#stackVal = parseFloat(this.#stackVal) * Math.pow(10, x2);
                break;
            case 1:
                this.#stackVal += x2;
                break;
            case 2:
                this.#stackVal -= x2;
                break;
            case 3:
                this.#stackVal *= x2;
                break;
            case 4:
                this.#stackVal /= x2;
                break;
            case 6: {
                const baseCheck = this.#stackVal;
                this.#stackVal = Math.pow(this.#stackVal, x2);
                if (baseCheck === 10 && this.#stackVal % 10 !== 0 &&
                    (Math.abs(this.#stackVal) < 0.00000001 || Math.abs(this.#stackVal) > 100000000) && x2 % 1 === 0) {
                    this.#stackVal = this.#stackVal.toPrecision(7);
                }
                break;
            }
            case 5:
                this.#stackVal = this.#stackVal % x2;
                break;
            case 7:
                this.#stackVal = GateCalculator.#nthroot(this.#stackVal, x2);
                break;
            case 8:
                this.#stackVal = Math.log(this.#stackVal) / Math.log(x2);
                break;
            case 11:
                this.#stackVal = (this.#stackVal / 100) * x2;
                break;
            case 0:
                this.#stackVal = x2;
                break;
            default:
                break;
        }

        this.#inBoxVal = String(GateCalculator.#formatTcsResult(this.#stackVal, 0, true));
        this.#boolClear = true;
        this.#trig = 0;
    }

    #modeText(text, x) {
        const mode = (this.#getModeSelected() !== 'deg') ? 'r' : 'd';
        this.#displayTrignometric(text + mode, x);
    }

    #displayTrignometric(text, x) {
        if (this.#stackVal2 === 1) {
            let str = '';
            let remaining = this.#displayString;
            for (let i = this.#openArray.length; i >= 0; i--) {
                str = str + remaining.substring(0, remaining.lastIndexOf('(') + 1);
                remaining = remaining.replace(str, '');
            }
            this.#displayString = str.substring(0, str.lastIndexOf('('));
            this.#trigDisplay = `${text}(${x})`;
        }

        if (this.#stackVal2 === 2 || this.#stackVal1 === 3) {
            if (this.#stackVal2 === 3) {
                this.#trigDisplay = `${text}(${x})`;
                this.#stackVal2 = 2;
            } else {
                this.#displayString = this.#displayString.replace(this.#trigDisplay, '');
                this.#trigDisplay = `${text}(${this.#trigDisplay})`;
            }
        } else {
            if (this.#stackVal2 === 4) {
                this.#displayString = '';
            }
            this.#trigDisplay = `${text}(${x})`;
        }

        this.#displayString = this.#displayString + this.#trigDisplay;
    }

    /**
     * Applies TCS iON's exact IEEE-754 floating-point noise trimmer and special value rules.
     */
    static #formatTcsResult(retVal, trigFlag = 0, isBinary = false) {
        if (!isBinary) {
            if (retVal === 0 || retVal === '0' || retVal === GateCalculator.#STR_MATH_ERROR || retVal === GateCalculator.#STR_INF) {
                return retVal === '0' ? 0 : retVal;
            }
        }

        if (typeof retVal === 'string') {
            return retVal;
        }

        if (Number.isNaN(retVal) || !Number.isFinite(retVal)) {
            return retVal;
        }

        const absVal = Math.abs(retVal);
        if ((absVal < 0.00000001 || absVal > 100000000) && (isBinary || trigFlag !== 1)) {
            return retVal === 0 ? 0 : retVal;
        }

        let out = retVal;
        if (retVal.toFixed(8) % 1 !== 0) {
            let i = 1;
            while (i < 10) {
                if ((retVal.toFixed(i) != 0) && (retVal.toFixed(i) / retVal.toFixed(i + 8) === 1)) {
                    out = retVal.toFixed(i);
                    break;
                }
                i++;
            }
        } else {
            out = retVal.toFixed(0);
        }

        if (out == -0) out = 0;
        return out;
    }

    static #nthroot(x, n) {
        const negate = n % 2 === 1 && x < 0;
        const val = negate ? -x : x;
        const possible = Math.pow(val, 1 / n);
        return negate ? -possible : possible;
    }

    static #inverseSineH(inputVal) {
        return Math.log(inputVal + Math.sqrt(inputVal * inputVal + 1));
    }

    static #changeXBasedOnMode(mode, inputValue) {
        return mode === 'deg' ? inputValue * (Math.PI / 180) : inputValue;
    }

    static #sinCalc(mode, inputVal) {
        const ipVal = GateCalculator.#changeXBasedOnMode(mode, inputVal);
        if ((ipVal.toFixed(8) % Math.PI).toFixed(8) == 0) {
            return '0';
        }
        return Math.sin(ipVal);
    }

    static #cosCalc(mode, inputVal) {
        const ipVal = GateCalculator.#changeXBasedOnMode(mode, inputVal);
        if (ipVal.toFixed(8) % (Math.PI / 2).toFixed(8) == 0) {
            if ((ipVal.toFixed(8) / (Math.PI / 2)).toFixed(8) % 2 == 0) {
                return Math.cos(ipVal);
            }
            return '0';
        }
        return Math.cos(ipVal);
    }

    static #tanCalc(mode, inputVal) {
        const ipVal = GateCalculator.#changeXBasedOnMode(mode, inputVal);
        if (ipVal % (Math.PI / 2) == 0) {
            if ((ipVal / (Math.PI / 2)) % 2 == 0) {
                return '0';
            }
            return GateCalculator.#STR_MATH_ERROR;
        }
        return Math.tan(ipVal);
    }

    static #changeValOfInvBasedOnMode(mode, ipVal) {
        return mode === 'deg' ? (180 / Math.PI) * ipVal : ipVal;
    }

    static #sinInvCalc(mode, inputVal) {
        const ipVal = Math.asin(inputVal);
        if (GateCalculator.#STR_NAN.indexOf(ipVal.toFixed(8)) > -1) {
            return GateCalculator.#STR_MATH_ERROR;
        }
        return GateCalculator.#changeValOfInvBasedOnMode(mode, ipVal);
    }

    static #cosInvCalc(mode, inputVal) {
        const ipVal = Math.acos(inputVal);
        if (GateCalculator.#STR_NAN.indexOf(ipVal.toFixed(8)) > -1) {
            return GateCalculator.#STR_MATH_ERROR;
        }
        return GateCalculator.#changeValOfInvBasedOnMode(mode, ipVal);
    }

    static #tanInvCalc(mode, inputVal) {
        const ipVal = Math.atan(inputVal);
        if (GateCalculator.#STR_NAN.indexOf(ipVal.toFixed(8)) > -1) {
            return GateCalculator.#STR_MATH_ERROR;
        }
        return GateCalculator.#changeValOfInvBasedOnMode(mode, ipVal);
    }

    static #factorial(n) {
        if (n > 170) return GateCalculator.#STR_INF;
        if (n === 1 || n === 0) return 1;
        if (n < 0) return GateCalculator.#STR_MATH_ERROR;
        if (n % 1 !== 0) return GateCalculator.#gamma(n + 1);
        return n * GateCalculator.#factorial(n - 1);
    }

    static #gamma(n) {
        const g = 7;
        const p = [
            0.99999999999980993, 676.5203681218851, -1259.1392167224028,
            771.32342877765313, -176.61502916214059, 12.507343278686905,
            -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7
        ];
        if (n < 0.5) {
            return Math.PI / Math.sin(n * Math.PI) / GateCalculator.#gamma(1 - n);
        }
        let z = n - 1;
        let x = p[0];
        for (let i = 1; i < g + 2; i++) {
            x += p[i] / (z + i);
        }
        const t = z + g + 0.5;
        return Math.sqrt(2 * Math.PI) * Math.pow(t, z + 0.5) * Math.exp(-t) * x;
    }

    // --- UI Modals & Mobile Layout Controls ---

    /**
     * Opens the official GATE Virtual Calculator Instructions modal.
     */
    openHelp() {
        this.playFeedback(600);
        const modal = document.getElementById('gateHelpModal');
        if (modal) modal.classList.add('open');
    }

    /**
     * Closes the official GATE Virtual Calculator Instructions modal.
     */
    closeHelp() {
        this.playFeedback(450);
        const modal = document.getElementById('gateHelpModal');
        if (modal) modal.classList.remove('open');
    }

    /**
     * Toggles between mobile stacked layout and 11-column exam replica layout on phones.
     * @param {'adaptive'|'exam'} mode
     */
    setMobileLayout(mode) {
        this.playFeedback(500);
        const container = document.getElementById('gateKeypadContainer');
        const pillAdaptive = document.getElementById('gateModeAdaptive');
        const pillExam = document.getElementById('gateModeExam');

        if (container) {
            container.classList.toggle('gate-exam-view', mode === 'exam');
            container.classList.toggle('gate-adaptive-view', mode === 'adaptive');
        }
        if (pillAdaptive) pillAdaptive.classList.toggle('active', mode === 'adaptive');
        if (pillExam) pillExam.classList.toggle('active', mode === 'exam');
    }
}

export const GateEngine = new GateCalculator();
