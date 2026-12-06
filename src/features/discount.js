/**
 * ============================================================================
 * CalVerse Pro - Discount, Tax & Tip Calculation Engine (OOP Architecture)
 * File: src/features/discount.js
 * ============================================================================
 * 
 * MODULE OVERVIEW:
 * Object-oriented financial discount, coupon reduction, sales tax,
 * restaurant tipping, and multi-person bill splitting engine.
 * 
 * OOP PRINCIPLES:
 * 1. Inheritance: Extends BaseCalculator.
 * 2. Encapsulation: Currency preferences, coupon stacking math, and receipt formatting
 *    are encapsulated in DiscountCalculator methods.
 * ============================================================================
 */

import { BaseCalculator } from './base.js';
import { CURRENCY_CONFIG } from '../core/constants.js';
import { formatMoney } from '../core/format.js';
import { SoundFx } from '../core/sound.js';
import { copyToClipboard } from '../core/dom.js';

export class DiscountCalculator extends BaseCalculator {
    constructor(id = 'discount') {
        super(id);
        this.currentCurrency = localStorage.getItem('calverse_disc_currency') || 'INR';
    }

    /**
     * Initializes currency selection, updates DOM labels, and performs initial calculations.
     */
    init() {
        const curSelect = document.getElementById('discCurrencySelect');
        if (curSelect) {
            curSelect.value = this.currentCurrency;
        }
        this.updateLabels();
        this.calculateDiscount();
        this.calculateTip();
    }

    /**
     * Switches the active currency, saves to localStorage, and updates UI representations.
     * @param {string} code - ISO 4217 currency code (e.g., 'INR', 'USD', 'EUR').
     */
    setCurrency(code) {
        if (CURRENCY_CONFIG[code]) {
            this.currentCurrency = code;
            localStorage.setItem('calverse_disc_currency', code);
            const curSelect = document.getElementById('discCurrencySelect');
            if (curSelect) curSelect.value = code;
            this.updateLabels();
            this.calculateDiscount();
            this.calculateTip();
            SoundFx.playClick(650);
        }
    }

    /**
     * Helper to format amounts using the active discount currency.
     * @param {number} amount - Numeric amount to format.
     * @returns {string} Formatted localized currency string.
     */
    formatMoney(amount) {
        return formatMoney(amount, this.currentCurrency);
    }

    /**
     * Synchronizes form input labels to reflect the active currency symbol.
     */
    updateLabels() {
        const conf = CURRENCY_CONFIG[this.currentCurrency] || CURRENCY_CONFIG.INR;
        const origLabel = document.getElementById('discOriginalPriceLabel');
        const tipBillLabel = document.getElementById('tipBillAmountLabel');

        if (origLabel) origLabel.textContent = `Original Price (${conf.symbol.trim()})`;
        if (tipBillLabel) tipBillLabel.textContent = `Bill Amount (${conf.symbol.trim()})`;
    }

    /**
     * Calculates compounded discount, coupon reductions, and tax additions.
     */
    calculateDiscount() {
        const origRaw = document.getElementById('discOriginalPrice')?.value?.trim() || '';
        const pctRaw = document.getElementById('discPercent')?.value?.trim() || '';
        const coupRaw = document.getElementById('discCoupon')?.value?.trim() || '';
        const taxRaw = document.getElementById('discTax')?.value?.trim() || '';

        const chips = document.querySelectorAll('#subtab-discount-calc .quick-pct-chip');
        chips.forEach(c => c.classList.toggle('active', pctRaw !== '' && c.textContent.trim() === `${parseFloat(pctRaw)}%`));

        const finalEl = document.getElementById('discFinalPrice');
        const savingsEl = document.getElementById('discSavingsTag');
        const origEl = document.getElementById('discOrigShow');
        const amtEl = document.getElementById('discAmountShow');
        const coupRow = document.getElementById('discCouponRow');
        const coupEl = document.getElementById('discCouponShow');
        const taxRow = document.getElementById('discTaxRow');
        const taxEl = document.getElementById('discTaxShow');

        const orig = parseFloat(origRaw);
        if (!origRaw || !Number.isFinite(orig) || orig < 0) {
            if (finalEl) finalEl.textContent = '--';
            if (savingsEl) savingsEl.textContent = 'Enter price above';
            if (origEl) origEl.textContent = '--';
            if (amtEl) amtEl.textContent = '--';
            if (coupRow) coupRow.style.display = 'none';
            if (taxRow) taxRow.style.display = 'none';
            return;
        }

        const pct = Math.max(0, parseFloat(pctRaw) || 0);
        const coup = Math.max(0, parseFloat(coupRaw) || 0);
        const tax = Math.max(0, parseFloat(taxRaw) || 0);

        const discAmt = orig * (pct / 100);
        const afterDisc = orig - discAmt;
        const coupAmt = afterDisc * (coup / 100);
        const afterCoup = afterDisc - coupAmt;
        const taxAmt = afterCoup * (tax / 100);
        const finalPrice = afterCoup + taxAmt;
        const totalSaved = (orig - afterCoup);
        const savedPct = orig > 0 ? ((totalSaved / orig) * 100).toFixed(1) : '0';

        const formattedFinal = this.formatMoney(finalPrice);
        const formattedSaved = this.formatMoney(totalSaved);
        const formattedOrig = this.formatMoney(orig);
        const formattedDiscAmt = this.formatMoney(discAmt);
        const formattedCoupAmt = this.formatMoney(coupAmt);
        const formattedTaxAmt = this.formatMoney(taxAmt);

        if (finalEl) finalEl.textContent = formattedFinal;
        if (savingsEl) savingsEl.textContent = `You save ${formattedSaved} (${savedPct}%)`;
        if (origEl) origEl.textContent = formattedOrig;
        if (amtEl) amtEl.textContent = `-${formattedDiscAmt}`;

        if (coupRow) coupRow.style.display = coup > 0 ? 'flex' : 'none';
        if (coupEl) coupEl.textContent = `-${formattedCoupAmt}`;
        if (taxRow) taxRow.style.display = tax > 0 ? 'flex' : 'none';
        if (taxEl) taxEl.textContent = `+${formattedTaxAmt}`;
    }

    /**
     * Applies a quick percentage preset chip to the discount input.
     * @param {number} val - Discount percentage (e.g., 10, 20, 50).
     */
    setDiscountPct(val) {
        SoundFx.playClick(600);
        const el = document.getElementById('discPercent');
        if (el) el.value = val;
        this.calculateDiscount();
    }

    /**
     * Calculates bill tip, grand total, and per-person split amounts.
     */
    calculateTip() {
        const billRaw = document.getElementById('tipBillAmount')?.value?.trim() || '';
        const tipRaw = document.getElementById('tipPercent')?.value?.trim() || '';
        const peopleRaw = document.getElementById('tipPeopleCount')?.value?.trim() || '';

        const chips = document.querySelectorAll('#subtab-tip-calc .quick-pct-chip');
        chips.forEach(c => c.classList.toggle('active', tipRaw !== '' && c.textContent.trim() === `${parseFloat(tipRaw)}%`));

        const perPersonEl = document.getElementById('tipPerPersonVal');
        const perPersonTipEl = document.getElementById('tipPerPersonTipVal');
        const totalBillEl = document.getElementById('tipTotalBillShow');
        const totalTipEl = document.getElementById('tipTotalTipShow');
        const grandTotalEl = document.getElementById('tipGrandTotalShow');
        const peopleEl = document.getElementById('tipPeopleCountShow');

        const bill = parseFloat(billRaw);
        if (!billRaw || !Number.isFinite(bill) || bill < 0) {
            if (perPersonEl) perPersonEl.textContent = '--';
            if (perPersonTipEl) perPersonTipEl.textContent = '--';
            if (totalBillEl) totalBillEl.textContent = '--';
            if (totalTipEl) totalTipEl.textContent = '--';
            if (grandTotalEl) grandTotalEl.textContent = '--';
            if (peopleEl) peopleEl.textContent = peopleRaw || '--';
            return;
        }

        const tipPct = Math.max(0, parseFloat(tipRaw) || 0);
        const people = Math.max(1, parseInt(peopleRaw, 10) || 1);

        const tipAmt = bill * (tipPct / 100);
        const total = bill + tipAmt;
        const perPersonTotal = people > 0 ? total / people : total;
        const perPersonTip = people > 0 ? tipAmt / people : tipAmt;

        const formattedPerPerson = this.formatMoney(perPersonTotal);
        const formattedPerPersonTip = this.formatMoney(perPersonTip);
        const formattedBill = this.formatMoney(bill);
        const formattedTipAmt = this.formatMoney(tipAmt);
        const formattedTotal = this.formatMoney(total);

        if (perPersonEl) perPersonEl.textContent = formattedPerPerson;
        if (perPersonTipEl) perPersonTipEl.textContent = formattedPerPersonTip;
        if (totalBillEl) totalBillEl.textContent = formattedBill;
        if (totalTipEl) totalTipEl.textContent = formattedTipAmt;
        if (grandTotalEl) grandTotalEl.textContent = formattedTotal;
        if (peopleEl) peopleEl.textContent = people.toString();
    }

    /**
     * Applies a quick percentage preset chip to the tip input.
     * @param {number} val - Tip percentage (e.g., 10, 15, 20).
     */
    setTipPct(val) {
        SoundFx.playClick(600);
        const el = document.getElementById('tipPercent');
        if (el) el.value = val;
        this.calculateTip();
    }

    /**
     * Adjusts the number of people splitting the bill.
     * @param {number} delta - Positive or negative integer step (+1 or -1).
     */
    stepTipPeople(delta) {
        this.playFeedback(500);
        const el = document.getElementById('tipPeopleCount');
        if (!el) return;
        let val = parseInt(el.value, 10) || 1;
        val = Math.max(1, Math.min(100, val + delta));
        el.value = val;
        this.calculateTip();
    }

    /**
     * Copies a clean ASCII bill receipt to the clipboard.
     */
    copyTipSummary() {
        const bill = document.getElementById('tipTotalBillShow')?.textContent || this.formatMoney(0);
        const tip = document.getElementById('tipTotalTipShow')?.textContent || this.formatMoney(0);
        const grand = document.getElementById('tipGrandTotalShow')?.textContent || this.formatMoney(0);
        const people = document.getElementById('tipPeopleCountShow')?.textContent || '1';
        const perPerson = document.getElementById('tipPerPersonVal')?.textContent || this.formatMoney(0);

        const summary = `🧾 CalVerse Bill Split Receipt\nBill Amount: ${bill}\nTip Amount: ${tip}\nTotal with Tip: ${grand}\nSplit Between: ${people} person(s)\n👉 Each Person Pays: ${perPerson}`;
        copyToClipboard(summary);
    }
}

/** Default singleton instance of DiscountCalculator */
export const DiscountEngine = new DiscountCalculator();
