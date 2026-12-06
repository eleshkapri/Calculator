/**
 * ============================================================================
 * CalVerse Pro - Date & Age Calculation Engine (OOP Architecture)
 * File: src/features/date.js
 * ============================================================================
 * 
 * MODULE OVERVIEW:
 * Object-oriented calendar and chronological date calculation engine:
 * 1. Date Duration / Difference: Calculates absolute days, weeks, and hours between dates.
 * 2. Chronological Age Breakdown: Computes exact years, months, and days lived.
 * 3. Date Arithmetic: Computes future or past calendar dates by day offsets.
 * 
 * OOP PRINCIPLES:
 * 1. Inheritance: Extends BaseCalculator.
 * 2. Encapsulation: Date parsing, leap-year calculations, and day difference models
 *    are encapsulated in DateCalculator methods.
 * ============================================================================
 */

import { BaseCalculator } from './base.js';
import { showToast } from '../core/dom.js';

export class DateCalculator extends BaseCalculator {
    constructor(id = 'date') {
        super(id);
    }

    /**
     * Initializes date calculator cleanly without pre-filling dates or auto-calculating.
     */
    init() {
        if (this.isInitialized) return;
        this.markInitialized();
    }

    /**
     * Parses a YYYY-MM-DD date string strictly in UTC to avoid DST shifts.
     * @param {string} val
     * @returns {{ y: number, m: number, d: number, ms: number }|null}
     */
    #parseDateUTC(val) {
        if (!val) return null;
        const parts = String(val).split('-').map(Number);
        if (parts.length !== 3 || parts.some(isNaN)) return null;
        const [y, m, d] = parts;
        const ms = Date.UTC(y, m - 1, d);
        if (isNaN(ms)) return null;
        return { y, m, d, ms };
    }

    /**
     * Computes difference in days, weeks, and hours between two calendar dates.
     */
    calculateDiff() {
        const dFromEl = document.getElementById('dateFrom');
        const dToEl = document.getElementById('dateTo');
        if (!dFromEl || !dToEl) return;

        const d1 = this.#parseDateUTC(dFromEl.value);
        const d2 = this.#parseDateUTC(dToEl.value);
        if (!d1 || !d2) {
            showToast('Please select both Start Date and End Date');
            return;
        }
        this.playFeedback(600);

        const diffDays = Math.round(Math.abs(d2.ms - d1.ms) / (1000 * 60 * 60 * 24));
        const diffWeeks = (diffDays / 7).toFixed(1);
        const diffHours = (diffDays * 24).toLocaleString();

        const primEl = document.getElementById('diffPrimary');
        const breakEl = document.getElementById('diffBreakdown');

        if (primEl) primEl.textContent = `${diffDays.toLocaleString()} Days`;
        if (breakEl) breakEl.textContent = `${diffWeeks} Weeks • ${diffHours} Hours`;
    }

    /**
     * Computes exact chronological age taking into account varying month lengths and leap years.
     */
    calculateAge() {
        const birthEl = document.getElementById('birthDate');
        const asOfEl = document.getElementById('asOfDate');
        if (!birthEl || !asOfEl) return;

        const birth = this.#parseDateUTC(birthEl.value);
        const agePrim = document.getElementById('agePrimary');
        const ageBreak = document.getElementById('ageBreakdown');

        if (!birth) {
            showToast('Please select Date of Birth');
            return;
        }

        const todayIso = new Date().toISOString().split('T')[0];
        const asOf = this.#parseDateUTC(asOfEl.value || todayIso);
        if (!asOf) {
            showToast('Please enter a valid target date');
            return;
        }
        this.playFeedback(600);

        if (birth.ms > asOf.ms) {
            if (agePrim) agePrim.textContent = 'Invalid Date Range';
            if (ageBreak) ageBreak.textContent = 'Date of birth cannot be after target date';
            return;
        }

        let years = asOf.y - birth.y;
        let months = asOf.m - birth.m;
        let days = asOf.d - birth.d;

        if (days < 0) {
            months--;
            const prevMonthLastDay = new Date(Date.UTC(asOf.y, asOf.m - 1, 0)).getUTCDate();
            days += prevMonthLastDay;
        }

        if (months < 0) {
            years--;
            months += 12;
        }

        const totalDaysLived = Math.round((asOf.ms - birth.ms) / (1000 * 60 * 60 * 24));
        const totalWeeks = (totalDaysLived / 7).toFixed(1);

        if (agePrim) agePrim.textContent = `${years} Years, ${months} Months, ${days} Days`;
        if (ageBreak) ageBreak.textContent = `Total Days Lived: ${totalDaysLived.toLocaleString()} days • ${totalWeeks} weeks`;
    }

    /**
     * Adds or subtracts specified days from a date.
     */
    calculateAddSub() {
        const asDateEl = document.getElementById('addsubDate');
        const opEl = document.getElementById('addsubOperation') || document.getElementById('addsubOp');
        const daysEl = document.getElementById('addsubDays');

        if (!asDateEl || !opEl || !daysEl) return;

        const parsed = this.#parseDateUTC(asDateEl.value);
        const rawDays = daysEl.value.trim();
        if (!parsed || !rawDays) {
            showToast('Please select a Start Date and Number of Days');
            return;
        }

        const op = opEl.value;
        const days = parseInt(rawDays, 10);
        if (isNaN(days) || days < 0) {
            showToast('Please enter a valid number of days');
            return;
        }
        this.playFeedback(600);

        const resultDate = new Date(parsed.ms);
        if (op === 'add') {
            resultDate.setUTCDate(resultDate.getUTCDate() + days);
        } else {
            resultDate.setUTCDate(resultDate.getUTCDate() - days);
        }

        const options = { timeZone: 'UTC', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        const startDate = new Date(parsed.ms);
        const resEl = document.getElementById('addsubResult');
        const dayEl = document.getElementById('addsubDayOfWeek');
        if (resEl) resEl.textContent = resultDate.toLocaleDateString(undefined, options);
        if (dayEl) dayEl.textContent = `${op === 'add' ? '+' : '−'} ${days} days from ${startDate.toLocaleDateString(undefined, { timeZone: 'UTC' })}`;
    }
}

/** Default singleton instance of DateCalculator */
export const DateEngine = new DateCalculator();
