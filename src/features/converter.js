/**
 * ============================================================================
 * CalVerse Pro - Unit Converter Engine (OOP Architecture)
 * File: src/features/converter.js
 * ============================================================================
 * 
 * MODULE OVERVIEW:
 * Object-oriented unit conversion engine across 7 physical dimensions:
 * Length, Mass, Temperature, Area, Speed, Digital, and Time.
 * 
 * OOP PRINCIPLES:
 * 1. Inheritance: Extends BaseCalculator.
 * 2. Encapsulation: Unit matrices, category selection, and conversion logic
 *    are encapsulated in UnitConverter methods.
 * ============================================================================
 */

import { BaseCalculator } from './base.js';
import { CONVERTER_UNITS } from '../core/constants.js';
import { SoundFx } from '../core/sound.js';
import { showToast } from '../core/dom.js';

export class UnitConverter extends BaseCalculator {
    constructor(id = 'converter') {
        super(id);
        this.currentCategory = 'length';
        this.units = CONVERTER_UNITS;
        this.lastSource = 'from';
        this.hasConverted = false;
    }

    /**
     * Initializes UI event listeners for categories and unit swapping without auto-converting.
     */
    init() {
        if (this.isInitialized) return;
        this.markInitialized();

        const catBtns = document.querySelectorAll('.cat-btn');
        catBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                catBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.currentCategory = btn.dataset.cat;
                this.hasConverted = false;
                this.populateUnits();
                const fromIn = document.getElementById('convertValFrom');
                const toIn = document.getElementById('convertValTo');
                const formEl = document.getElementById('conversionFormula');
                if (fromIn) fromIn.value = '';
                if (toIn) toIn.value = '';
                if (formEl) formEl.textContent = 'Enter value and click Convert Units';
            });
        });

        // Track last edited box without live auto-conversion
        document.getElementById('convertValFrom')?.addEventListener('input', () => { this.lastSource = 'from'; });
        document.getElementById('convertValTo')?.addEventListener('input', () => { this.lastSource = 'to'; });

        // Swap units button
        document.getElementById('swapUnitsBtn')?.addEventListener('click', () => {
            SoundFx.playClick(600);
            const fromUnit = document.getElementById('convertUnitFrom');
            const toUnit = document.getElementById('convertUnitTo');
            if (fromUnit && toUnit) {
                const temp = fromUnit.value;
                fromUnit.value = toUnit.value;
                toUnit.value = temp;
                if (this.hasConverted) {
                    this.convert(this.lastSource);
                }
            }
        });

        // Initial setup (units populated cleanly without pre-converting)
        this.populateUnits();
    }

    /**
     * Rebuilds <option> elements in source and target dropdowns when the active category changes.
     */
    populateUnits() {
        const uList = Object.keys(this.units[this.currentCategory] || {});
        const fromSelect = document.getElementById('convertUnitFrom');
        const toSelect = document.getElementById('convertUnitTo');

        if (fromSelect && toSelect) {
            fromSelect.innerHTML = uList.map(u => `<option value="${u}">${u}</option>`).join('');
            toSelect.innerHTML = uList.map(u => `<option value="${u}">${u}</option>`).join('');

            fromSelect.selectedIndex = 0;
            toSelect.selectedIndex = Math.min(1, uList.length - 1);
        }
    }

    /**
     * Executes bidirectional unit conversion.
     * @param {'from'|'to'} source - Identifies which input field triggered conversion.
     */
    convert(source = this.lastSource) {
        const cat = this.currentCategory;
        const fromSelect = document.getElementById('convertUnitFrom');
        const toSelect = document.getElementById('convertUnitTo');
        const fromInput = document.getElementById('convertValFrom');
        const toInput = document.getElementById('convertValTo');
        if (!fromSelect || !toSelect || !fromInput || !toInput) return;

        let activeSource = source || 'from';
        if (activeSource === 'from' && fromInput.value.trim() === '' && toInput.value.trim() !== '') {
            activeSource = 'to';
        } else if (activeSource === 'to' && toInput.value.trim() === '' && fromInput.value.trim() !== '') {
            activeSource = 'from';
        }

        const rawStr = activeSource === 'from' ? fromInput.value.trim() : toInput.value.trim();
        if (!rawStr) {
            showToast('Please enter a value to convert');
            return;
        }
        const val = parseFloat(rawStr);
        if (isNaN(val)) {
            showToast('Please enter a valid number');
            return;
        }

        SoundFx.playClick(600);
        this.hasConverted = true;

        const fromUnit = fromSelect.value;
        const toUnit = toSelect.value;

        // Temperature uses affine shift/scale formulas
        if (cat === 'temperature') {
            if (activeSource === 'from') {
                const res = this.convertTemp(val, fromUnit, toUnit);
                toInput.value = parseFloat(res.toFixed(3));
            } else {
                const res = this.convertTemp(val, toUnit, fromUnit);
                fromInput.value = parseFloat(res.toFixed(3));
            }
        } else {
            // Standard SI linear multiplier conversion
            const uMap = this.units[cat] || {};
            const fromFactor = uMap[fromUnit] || 1;
            const toFactor = uMap[toUnit] || 1;

            if (activeSource === 'from') {
                const baseVal = val * fromFactor;
                const res = baseVal / toFactor;
                toInput.value = parseFloat(res.toFixed(6));
            } else {
                const baseVal = val * toFactor;
                const res = baseVal / fromFactor;
                fromInput.value = parseFloat(res.toFixed(6));
            }
        }

        // Update formula summary label
        const fromVal = fromInput.value || '0';
        const toVal = toInput.value || '0';
        const formEl = document.getElementById('conversionFormula');
        if (formEl) formEl.textContent = `${fromVal} ${fromUnit} = ${toVal} ${toUnit}`;
    }

    /**
     * Converts temperature values between Celsius, Fahrenheit, and Kelvin.
     * @param {number} val
     * @param {string} from
     * @param {string} to
     * @returns {number}
     */
    convertTemp(val, from, to) {
        if (from === to) return val;
        let c = val;
        if (from === 'Fahrenheit') c = (val - 32) * (5 / 9);
        if (from === 'Kelvin') c = val - 273.15;

        if (to === 'Celsius') return c;
        if (to === 'Fahrenheit') return c * (9 / 5) + 32;
        if (to === 'Kelvin') return c + 273.15;
        return c;
    }
}

/** Default singleton instance of UnitConverter */
export const ConverterEngine = new UnitConverter();
