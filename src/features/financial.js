/**
 * ============================================================================
 * CalVerse Pro - Financial & Currency Calculation Engine (OOP Architecture)
 * File: src/features/financial.js
 * ============================================================================
 * 
 * MODULE OVERVIEW:
 * Object-oriented financial computation and currency exchange engine:
 * 1. Loan EMI (Equated Monthly Installment) Calculator: Amortization schedule.
 * 2. Compound Interest & SIP Growth Calculator: Future value compound projections.
 * 3. Live Foreign Exchange Rate Converter: Real-time queries with offline fallback cache.
 * 
 * OOP PRINCIPLES:
 * 1. Inheritance: Extends BaseCalculator.
 * 2. Encapsulation: Currency states, exchange rate matrices, and loan parameters
 *    are encapsulated within FinancialCalculator.
 * 3. Security: Sanitizes popular currency cards and inputs.
 * ============================================================================
 */

import { BaseCalculator } from './base.js';
import { CURRENCY_CONFIG } from '../core/constants.js';
import { formatMoney } from '../core/format.js';
import { getFloatVal, showToast, escapeHtml } from '../core/dom.js';

export class FinancialCalculator extends BaseCalculator {
    constructor(id = 'financial') {
        super(id);
        this.currentCurrency = localStorage.getItem('calverse_fin_currency') || 'INR';
        this.rates = {
            USD: 1.0,
            INR: 83.50,
            EUR: 0.92,
            GBP: 0.79,
            JPY: 155.20,
            AED: 3.67,
            CAD: 1.36,
            AUD: 1.51
        };
        this.ratesLastUpdated = null;
        this.hasCalculatedEMI = false;
        this.hasCalculatedCompound = false;
        this.hasConvertedCurrency = false;
        this.currencyLastSource = 'from';
    }

    /**
     * Bootstraps financial currency, synchronizes sliders, and runs models.
     */
    init() {
        if (this.isInitialized) return;
        this.markInitialized();

        const curSelect = document.getElementById('finCurrencySelect');
        if (curSelect) {
            curSelect.value = this.currentCurrency;
        }
        this.updateLabels();

        // Restore offline cached exchange rates
        try {
            const cachedRates = localStorage.getItem('calverse_rates_cache');
            if (cachedRates) {
                const parsed = JSON.parse(cachedRates);
                if (parsed && parsed.rates) {
                    this.rates = { ...this.rates, ...parsed.rates };
                    if (parsed.time) this.ratesLastUpdated = new Date(parsed.time);
                }
            }
        } catch (e) {}

        // Two-way visual synchronization between number input boxes and range sliders (no auto-calculate)
        const syncInputs = [
            ['loanAmount', 'loanAmountRange'],
            ['interestRate', 'interestRateRange'],
            ['loanTenure', 'loanTenureRange']
        ];

        syncInputs.forEach(([numId, rangeId]) => {
            const num = document.getElementById(numId);
            const range = document.getElementById(rangeId);
            if (num && range) {
                num.addEventListener('input', () => {
                    if (num.value.trim() !== '') range.value = num.value;
                });
                range.addEventListener('input', () => {
                    num.value = range.value;
                });
            }
        });

        // Track last edited currency input without auto-calculating
        document.getElementById('currencyValFrom')?.addEventListener('input', () => {
            this.currencyLastSource = 'from';
        });
        document.getElementById('currencyValTo')?.addEventListener('input', () => {
            this.currencyLastSource = 'to';
        });

        this.fetchLiveRates();
    }

    /**
     * Switches the active financial currency code.
     * @param {string} code
     */
    setCurrency(code) {
        if (CURRENCY_CONFIG[code]) {
            this.playFeedback(600);
            this.currentCurrency = code;
            localStorage.setItem('calverse_fin_currency', code);
            this.updateLabels();
            if (this.hasCalculatedEMI) this.calculateEMI();
            if (this.hasCalculatedCompound) this.calculateCompound();
        }
    }

    /**
     * Updates header currency symbol badges and input field labels.
     */
    updateLabels() {
        const symbol = (CURRENCY_CONFIG[this.currentCurrency]?.symbol || this.currentCurrency).trim();
        document.querySelectorAll('.fin-curr-symbol').forEach(el => {
            el.textContent = symbol;
        });
        const loanLbl = document.getElementById('loanAmountLabel');
        const ciPrinLbl = document.getElementById('ciPrincipalLabel');
        const ciMonLbl = document.getElementById('ciMonthlyLabel');
        if (loanLbl) loanLbl.textContent = `Loan Amount (${symbol})`;
        if (ciPrinLbl) ciPrinLbl.textContent = `Initial Principal (${symbol})`;
        if (ciMonLbl) ciMonLbl.textContent = `Monthly Contribution (${symbol})`;
    }

    /**
     * Formats an amount using active currency locale rules.
     * @param {number} amount
     * @returns {string}
     */
    formatMoney(amount) {
        return formatMoney(amount, this.currentCurrency);
    }

    /**
     * Computes loan EMI and updates breakdown charts.
     */
    calculateEMI() {
        const rawP = document.getElementById('loanAmount')?.value.trim() || '';
        const rawR = document.getElementById('interestRate')?.value.trim() || '';
        const rawT = document.getElementById('loanTenure')?.value.trim() || '';

        if (!rawP || !rawR || !rawT) {
            showToast('Please enter Loan Amount, Interest Rate, and Tenure');
            return;
        }

        const P = parseFloat(rawP);
        const annualRate = parseFloat(rawR);
        const tenureYears = parseFloat(rawT);

        if (isNaN(P) || isNaN(annualRate) || isNaN(tenureYears) || P <= 0 || annualRate < 0 || tenureYears <= 0) {
            showToast('Please enter valid positive loan values');
            return;
        }

        this.playFeedback(600);
        this.hasCalculatedEMI = true;

        const N = tenureYears * 12; // Total months
        const r = (annualRate / 12) / 100; // Monthly fractional interest

        let emi = 0;
        let totalPayment = 0;
        let totalInterest = 0;

        if (r === 0) {
            emi = P / N;
            totalPayment = P;
            totalInterest = 0;
        } else {
            const factor = Math.pow(1 + r, N);
            emi = (P * r * factor) / (factor - 1);
            totalPayment = emi * N;
            totalInterest = totalPayment - P;
        }

        const emiEl = document.getElementById('emiMonthly');
        const prinEl = document.getElementById('emiPrincipal');
        const intEl = document.getElementById('emiTotalInterest');
        const totEl = document.getElementById('emiTotalPayable');
        const ratioPrinEl = document.getElementById('ratioPrincipal');
        const ratioIntEl = document.getElementById('ratioInterest');
        const barPrin = document.getElementById('barPrincipal');
        const barInt = document.getElementById('barInterest');

        if (emiEl) emiEl.textContent = this.formatMoney(emi);
        if (prinEl) prinEl.textContent = this.formatMoney(P);
        if (intEl) intEl.textContent = this.formatMoney(totalInterest);
        if (totEl) totEl.textContent = this.formatMoney(totalPayment);

        if (totalPayment > 0) {
            const pPct = ((P / totalPayment) * 100).toFixed(1);
            const iPct = ((totalInterest / totalPayment) * 100).toFixed(1);
            if (ratioPrinEl) ratioPrinEl.textContent = `${pPct}%`;
            if (ratioIntEl) ratioIntEl.textContent = `${iPct}%`;
            if (barPrin) {
                barPrin.style.width = `${pPct}%`;
                barPrin.title = `Principal: ${pPct}%`;
            }
            if (barInt) {
                barInt.style.width = `${iPct}%`;
                barInt.title = `Interest: ${iPct}%`;
            }
        }
    }

    /**
     * Computes future value of compound lump sum plus recurring monthly contributions.
     */
    calculateCompound() {
        const rawP = document.getElementById('ciPrincipal')?.value.trim() || '';
        const rawPMT = document.getElementById('ciMonthly')?.value.trim() || '';
        const rawRate = document.getElementById('ciRate')?.value.trim() || '';
        const rawYears = document.getElementById('ciYears')?.value.trim() || '';

        if ((!rawP && !rawPMT) || !rawRate || !rawYears) {
            showToast('Please enter Principal/Contribution, Rate, and Years');
            return;
        }

        const P = rawP ? parseFloat(rawP) : 0;
        const PMT = rawPMT ? parseFloat(rawPMT) : 0;
        const annualRate = parseFloat(rawRate);
        const years = parseFloat(rawYears);
        const freqSelect = document.getElementById('ciCompoundFreq');
        const n = parseInt(freqSelect?.value || '12', 10);

        if ([P, PMT, annualRate, years].some(isNaN) || P < 0 || PMT < 0 || annualRate < 0 || years <= 0) {
            showToast('Please enter valid investment values');
            return;
        }

        this.playFeedback(600);
        this.hasCalculatedCompound = true;

        const r = annualRate / 100;
        const totalInvested = P + (PMT * 12 * years);

        // Future Value of Initial Principal
        const fvPrincipal = P * Math.pow(1 + (r / n), n * years);

        // Future Value of Monthly Contributions (Ordinary Annuity formula)
        let fvContributions = 0;
        if (PMT > 0) {
            const rMonth = r / 12;
            const totalMonths = years * 12;
            if (rMonth === 0) {
                fvContributions = PMT * totalMonths;
            } else {
                fvContributions = PMT * ((Math.pow(1 + rMonth, totalMonths) - 1) / rMonth);
            }
        }

        const totalFutureValue = fvPrincipal + fvContributions;
        const totalInterest = Math.max(0, totalFutureValue - totalInvested);

        const fvEl = document.getElementById('ciFutureValue');
        const invEl = document.getElementById('ciTotalInvested');
        const intEl = document.getElementById('ciTotalInterest');
        const barInv = document.getElementById('ciBarInvested');
        const barInt = document.getElementById('ciBarInterest');

        if (fvEl) fvEl.textContent = this.formatMoney(totalFutureValue);
        if (invEl) invEl.textContent = this.formatMoney(totalInvested);
        if (intEl) intEl.textContent = this.formatMoney(totalInterest);

        if (barInv && barInt && totalFutureValue > 0) {
            const invPct = ((totalInvested / totalFutureValue) * 100).toFixed(1);
            const intPct = ((totalInterest / totalFutureValue) * 100).toFixed(1);
            barInv.style.width = `${invPct}%`;
            barInt.style.width = `${intPct}%`;
        }
    }

    /**
     * Queries live foreign exchange rates from open.er-api.com.
     * @param {boolean} [showFeedback=false]
     */
    async fetchLiveRates(showFeedback = false) {
        const refreshBtn = document.querySelector('.refresh-rates-btn');
        const refreshIcon = document.getElementById('refreshIcon');
        const statusEl = document.getElementById('rateStatusText');
        const pulseDot = document.querySelector('#subtab-livecurrency .pulse-dot');

        if (refreshBtn) refreshBtn.classList.add('spinning');
        if (refreshIcon) refreshIcon.classList.add('spinning');
        if (statusEl) statusEl.textContent = 'Updating exchange rates...';

        try {
            const res = await fetch('https://open.er-api.com/v6/latest/USD');
            if (!res.ok) throw new Error('Network error');
            const data = await res.json();

            if (data && data.rates) {
                this.rates = data.rates;
                this.ratesLastUpdated = new Date();
                try {
                    localStorage.setItem('calverse_rates_cache', JSON.stringify({
                        rates: this.rates,
                        time: this.ratesLastUpdated.toISOString()
                    }));
                } catch (e) {}

                if (pulseDot) pulseDot.style.backgroundColor = '';
                if (statusEl) statusEl.textContent = `Updated: ${this.ratesLastUpdated.toLocaleTimeString()}`;
                if (showFeedback) showToast('Live exchange rates updated!');
                if (this.hasConvertedCurrency) this.convert(this.currencyLastSource, false);
                this.renderPopularPairs();
            } else {
                throw new Error('Invalid rates payload');
            }
        } catch (err) {
            if (pulseDot) pulseDot.style.backgroundColor = '#f59e0b';
            if (statusEl) {
                statusEl.textContent = this.ratesLastUpdated
                    ? `Offline (Cached: ${this.ratesLastUpdated.toLocaleDateString()})`
                    : 'Using offline fallback rates';
            }
            if (showFeedback) showToast('Using offline exchange rates');
            if (this.hasConvertedCurrency) this.convert(this.currencyLastSource, false);
            this.renderPopularPairs();
        } finally {
            if (refreshBtn) refreshBtn.classList.remove('spinning');
            if (refreshIcon) refreshIcon.classList.remove('spinning');
        }
    }

    /**
     * Converts active currency inputs bidirectionally on explicit button click.
     * @param {'from'|'to'} [source]
     * @param {boolean} [withAudio=true]
     */
    convert(source = this.currencyLastSource, withAudio = true) {
        const fromUnit = document.getElementById('currencyUnitFrom')?.value || 'USD';
        const toUnit = document.getElementById('currencyUnitTo')?.value || 'INR';
        const fromRate = this.rates[fromUnit] || 1;
        const toRate = this.rates[toUnit] || 1;

        const fromInput = document.getElementById('currencyValFrom');
        const toInput = document.getElementById('currencyValTo');
        const formulaEl = document.getElementById('currencyFormula');
        if (!fromInput || !toInput) return;

        let activeSource = source || 'from';
        if (activeSource === 'from' && fromInput.value.trim() === '' && toInput.value.trim() !== '') {
            activeSource = 'to';
        } else if (activeSource === 'to' && toInput.value.trim() === '' && fromInput.value.trim() !== '') {
            activeSource = 'from';
        }

        const rawStr = activeSource === 'from' ? fromInput.value.trim() : toInput.value.trim();
        if (!rawStr) {
            showToast('Please enter an amount to convert');
            return;
        }
        const val = parseFloat(rawStr);
        if (isNaN(val) || val < 0) {
            showToast('Please enter a valid positive amount');
            return;
        }

        if (withAudio) this.playFeedback(600);
        this.hasConvertedCurrency = true;

        if (activeSource === 'from') {
            const converted = (val / fromRate) * toRate;
            toInput.value = parseFloat(converted.toFixed(4));
        } else {
            const converted = (val / toRate) * fromRate;
            fromInput.value = parseFloat(converted.toFixed(4));
        }

        const oneUnitConverted = (1 / fromRate) * toRate;
        if (formulaEl) {
            formulaEl.textContent = `${fromInput.value} ${fromUnit} = ${toInput.value} ${toUnit}  (1 ${fromUnit} = ${oneUnitConverted.toLocaleString(undefined, { maximumFractionDigits: 4 })} ${toUnit})`;
        }
    }

    /**
     * Swaps From and To currencies.
     */
    swap() {
        this.playFeedback(600);
        const fromSelect = document.getElementById('currencyUnitFrom');
        const toSelect = document.getElementById('currencyUnitTo');
        const fromInput = document.getElementById('currencyValFrom');
        const toInput = document.getElementById('currencyValTo');
        if (fromSelect && toSelect) {
            const temp = fromSelect.value;
            fromSelect.value = toSelect.value;
            toSelect.value = temp;
            if (fromInput && toInput && this.hasConvertedCurrency) {
                this.convert(this.currencyLastSource, false);
            }
        }
    }

    /**
     * Renders popular currency pair quick conversion cards.
     */
    renderPopularPairs() {
        const pairsGrid = document.getElementById('popularPairsGrid');
        if (!pairsGrid) return;

        const popular = [
            ['USD', 'INR'],
            ['EUR', 'USD'],
            ['GBP', 'INR'],
            ['USD', 'AED'],
            ['EUR', 'INR'],
            ['USD', 'CAD'],
            ['USD', 'JPY'],
            ['AED', 'INR']
        ];

        pairsGrid.innerHTML = popular.map(([from, to]) => {
            const fRate = this.rates[from] || 1;
            const tRate = this.rates[to] || 1;
            const rate = (1 / fRate) * tRate;
            return `
                <div class="pair-card" onclick="CalVerse.setQuickPair('${escapeHtml(from)}', '${escapeHtml(to)}')">
                    <span class="pair-names">${escapeHtml(from)} / ${escapeHtml(to)}</span>
                    <span class="pair-rate">${rate.toLocaleString(undefined, { maximumFractionDigits: 3 })}</span>
                </div>
            `;
        }).join('');
    }

    /**
     * Activates a currency pair.
     * @param {string} from 
     * @param {string} to 
     */
    setQuickPair(from, to) {
        this.playFeedback(600);
        const fromSelect = document.getElementById('currencyUnitFrom');
        const toSelect = document.getElementById('currencyUnitTo');
        const toInput = document.getElementById('currencyValTo');
        const formulaEl = document.getElementById('currencyFormula');
        if (fromSelect && toSelect) {
            fromSelect.value = from;
            toSelect.value = to;
            this.hasConvertedCurrency = false;
            if (toInput) toInput.value = '';
            if (formulaEl) formulaEl.textContent = 'Enter amount and click Convert Currency';
            showToast(`Switched pair to ${from}/${to} — click Convert Currency`);
        }
    }
}

/** Default singleton instance of FinancialCalculator */
export const FinancialEngine = new FinancialCalculator();
