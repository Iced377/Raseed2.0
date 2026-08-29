/**
 * Tax Calculation Engine
 * 
 * Jurisdiction-agnostic tax calculations that apply rules from the database.
 * Core design: Assets declare tax characteristics, jurisdictions supply rules,
 * this engine combines the two.
 */

import {
    TaxBreakdown,
    IncomeClassification,
    ResidencyStatus,
    JurisdictionIncomeBand,
    JurisdictionAllowance,
    JurisdictionCGTRule,
} from './types/tax';

// ============================================================================
// TYPES
// ============================================================================

export interface IncomeSource {
    amount: number;
    classification: IncomeClassification;
    assetId?: string;
    assetName?: string;
}

export interface TaxCalculationInput {
    jurisdictionCode: string;
    residencyStatus: ResidencyStatus;
    incomeSources: IncomeSource[];
    capitalGains?: {
        shortTerm: number;
        longTerm: number;
        primaryResidenceSale?: number;
    };
    incomeBands: JurisdictionIncomeBand[];
    allowances: JurisdictionAllowance[];
    cgtRules: JurisdictionCGTRule[];
}

export interface TaxCalculationResult {
    grossIncome: number;
    taxableIncome: number;
    breakdown: TaxBreakdown;
    incomeByClassification: Record<string, number>;
    bandBreakdown: Array<{
        bandName: string;
        income: number;
        rate: number;
        tax: number;
    }>;
    allowancesApplied: Record<string, number>;
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Get allowance by type, applying taper if applicable
 */
function getEffectiveAllowance(
    allowances: JurisdictionAllowance[],
    type: string,
    totalIncome: number
): number {
    const allowance = allowances.find(a => a.allowance_type === type);
    if (!allowance) return 0;

    let amount = allowance.amount;

    // Apply income taper if defined (e.g., UK personal allowance taper at £100k)
    if (allowance.income_taper_threshold && allowance.taper_rate && totalIncome > allowance.income_taper_threshold) {
        const excessIncome = totalIncome - allowance.income_taper_threshold;
        const reduction = excessIncome * allowance.taper_rate;
        amount = Math.max(0, amount - reduction);
    }

    return amount;
}

/**
 * Calculate tax through progressive bands
 */
function calculateProgressiveTax(
    taxableIncome: number,
    bands: JurisdictionIncomeBand[]
): { total: number; bandBreakdown: TaxCalculationResult['bandBreakdown'] } {
    const sortedBands = [...bands].sort((a, b) => a.band_order - b.band_order);
    let remainingIncome = taxableIncome;
    let totalTax = 0;
    const bandBreakdown: TaxCalculationResult['bandBreakdown'] = [];

    for (const band of sortedBands) {
        if (remainingIncome <= 0) break;

        const bandWidth = (band.threshold_upper || Infinity) - (band.threshold_lower || 0);
        const incomeInBand = Math.min(remainingIncome, bandWidth);
        const taxInBand = incomeInBand * band.rate;

        if (incomeInBand > 0) {
            bandBreakdown.push({
                bandName: band.band_name || `Band ${band.band_order}`,
                income: incomeInBand,
                rate: band.rate,
                tax: taxInBand
            });
        }

        totalTax += taxInBand;
        remainingIncome -= incomeInBand;
    }

    return { total: totalTax, bandBreakdown };
}

// ============================================================================
// BAHRAIN-SPECIFIC LOGIC
// ============================================================================

function calculateBahrainTax(
    input: TaxCalculationInput,
    grossIncome: number,
    earnedIncome: number
): TaxCalculationResult {
    const incomeByClassification: Record<string, number> = {};
    input.incomeSources.forEach(src => {
        incomeByClassification[src.classification] = (incomeByClassification[src.classification] || 0) + src.amount;
    });

    // Bahrain: No income tax, no CGT
    let sioContribution = 0;

    // SIO only applies to locals on earned income
    if (input.residencyStatus === 'local') {
        const sioRate = input.allowances.find(a => a.allowance_type === 'sio_employee_rate')?.amount || 0.07;
        const sioCap = input.allowances.find(a => a.allowance_type === 'sio_salary_cap')?.amount || 4000;

        // SIO is capped at monthly salary of 4000 BHD (48,000 annual)
        const cappedEarnedIncome = Math.min(earnedIncome, sioCap * 12);
        sioContribution = cappedEarnedIncome * sioRate;
    }

    return {
        grossIncome,
        taxableIncome: grossIncome,
        breakdown: {
            income_tax: 0,
            capital_gains_tax: 0,
            dividend_tax: 0,
            social_insurance: sioContribution,
            other_taxes: 0,
            total_tax: sioContribution,
            effective_rate: grossIncome > 0 ? (sioContribution / grossIncome) * 100 : 0
        },
        incomeByClassification,
        bandBreakdown: [{ bandName: 'Zero Rate', income: grossIncome, rate: 0, tax: 0 }],
        allowancesApplied: input.residencyStatus === 'local'
            ? { 'SIO Employee (7%)': sioContribution }
            : {}
    };
}

// ============================================================================
// UK-SPECIFIC LOGIC
// ============================================================================

function calculateUKTax(
    input: TaxCalculationInput,
    grossIncome: number
): TaxCalculationResult {
    const incomeByClassification: Record<string, number> = {};
    input.incomeSources.forEach(src => {
        incomeByClassification[src.classification] = (incomeByClassification[src.classification] || 0) + src.amount;
    });

    const allowancesApplied: Record<string, number> = {};

    // Personal allowance with taper
    const personalAllowance = getEffectiveAllowance(input.allowances, 'personal_allowance', grossIncome);
    allowancesApplied['Personal Allowance'] = personalAllowance;

    // Taxable income after personal allowance
    const taxableIncome = Math.max(0, grossIncome - personalAllowance);

    // Calculate income tax through progressive bands
    const { total: incomeTax, bandBreakdown } = calculateProgressiveTax(taxableIncome, input.incomeBands);

    // Capital gains tax
    let cgtTax = 0;
    if (input.capitalGains) {
        const cgtAnnualExempt = getEffectiveAllowance(input.allowances, 'cgt_annual_exempt', grossIncome);
        allowancesApplied['CGT Annual Exempt'] = cgtAnnualExempt;

        const cgtRule = input.cgtRules[0]; // Get default rule
        if (cgtRule) {
            const totalGains = (input.capitalGains.shortTerm || 0) + (input.capitalGains.longTerm || 0);
            const taxableGains = Math.max(0, totalGains - cgtAnnualExempt);
            // UK CGT: Use higher rate (20%) for basic calculation
            cgtTax = taxableGains * (cgtRule.long_term_rate || 0.20);
        }
    }

    // Dividend tax (simplified - uses basic rate)
    const dividendIncome = incomeByClassification['dividends'] || 0;
    const dividendAllowance = getEffectiveAllowance(input.allowances, 'dividend_allowance', grossIncome);
    allowancesApplied['Dividend Allowance'] = dividendAllowance;
    const taxableDividends = Math.max(0, dividendIncome - dividendAllowance);
    const dividendTax = taxableDividends * 0.0875; // 8.75% basic rate

    const totalTax = incomeTax + cgtTax + dividendTax;

    return {
        grossIncome,
        taxableIncome,
        breakdown: {
            income_tax: incomeTax,
            capital_gains_tax: cgtTax,
            dividend_tax: dividendTax,
            social_insurance: 0, // NI would be separate
            other_taxes: 0,
            total_tax: totalTax,
            effective_rate: grossIncome > 0 ? (totalTax / grossIncome) * 100 : 0
        },
        incomeByClassification,
        bandBreakdown,
        allowancesApplied
    };
}

// ============================================================================
// US-SPECIFIC LOGIC (Simplified Federal)
// ============================================================================

function calculateUSTax(
    input: TaxCalculationInput,
    grossIncome: number
): TaxCalculationResult {
    const incomeByClassification: Record<string, number> = {};
    input.incomeSources.forEach(src => {
        incomeByClassification[src.classification] = (incomeByClassification[src.classification] || 0) + src.amount;
    });

    // Standard deduction (simplified)
    const standardDeduction = 14600; // 2024 single filer
    const taxableIncome = Math.max(0, grossIncome - standardDeduction);

    const allowancesApplied: Record<string, number> = {
        'Standard Deduction': Math.min(grossIncome, standardDeduction)
    };

    // Calculate income tax through progressive bands
    const { total: incomeTax, bandBreakdown } = calculateProgressiveTax(taxableIncome, input.incomeBands);

    // Capital gains tax (simplified)
    let cgtTax = 0;
    if (input.capitalGains) {
        const cgtRule = input.cgtRules[0];
        if (cgtRule) {
            const shortTermTax = (input.capitalGains.shortTerm || 0) * (cgtRule.short_term_rate || 0.22); // Use marginal rate
            const longTermTax = (input.capitalGains.longTerm || 0) * (cgtRule.long_term_rate || 0.15);
            cgtTax = shortTermTax + longTermTax;
        }
    }

    const totalTax = incomeTax + cgtTax;

    return {
        grossIncome,
        taxableIncome,
        breakdown: {
            income_tax: incomeTax,
            capital_gains_tax: cgtTax,
            dividend_tax: 0, // Included in income tax for US
            social_insurance: 0, // FICA would be separate
            other_taxes: 0,
            total_tax: totalTax,
            effective_rate: grossIncome > 0 ? (totalTax / grossIncome) * 100 : 0
        },
        incomeByClassification,
        bandBreakdown,
        allowancesApplied
    };
}

// ============================================================================
// MAIN CALCULATION FUNCTION
// ============================================================================

/**
 * Calculate tax liability based on income sources and jurisdiction rules
 */
export function calculateTax(input: TaxCalculationInput): TaxCalculationResult {
    // Aggregate income
    const grossIncome = input.incomeSources.reduce((sum, src) => sum + src.amount, 0);
    const earnedIncome = input.incomeSources
        .filter(src => src.classification === 'earned_income')
        .reduce((sum, src) => sum + src.amount, 0);

    // Route to jurisdiction-specific calculation
    switch (input.jurisdictionCode) {
        case 'BH':
            return calculateBahrainTax(input, grossIncome, earnedIncome);
        case 'UK':
            return calculateUKTax(input, grossIncome);
        case 'US':
            return calculateUSTax(input, grossIncome);
        default:
            // Default: No tax
            return {
                grossIncome,
                taxableIncome: grossIncome,
                breakdown: {
                    income_tax: 0,
                    capital_gains_tax: 0,
                    dividend_tax: 0,
                    social_insurance: 0,
                    other_taxes: 0,
                    total_tax: 0,
                    effective_rate: 0
                },
                incomeByClassification: {},
                bandBreakdown: [],
                allowancesApplied: {}
            };
    }
}

/**
 * Calculate effective tax rate
 */
export function calculateEffectiveRate(tax: number, income: number): number {
    if (income <= 0) return 0;
    return (tax / income) * 100;
}

/**
 * Format currency with jurisdiction-appropriate symbol
 */
export function formatCurrency(amount: number, currencyCode: string = 'USD'): string {
    const symbols: Record<string, string> = {
        'USD': '$',
        'GBP': '£',
        'BHD': 'BD ',
        'EUR': '€'
    };
    return `${symbols[currencyCode] || currencyCode + ' '}${amount.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

/**
 * Format percentage
 */
export function formatRate(rate: number): string {
    return `${(rate * 100).toFixed(1)}%`;
}
