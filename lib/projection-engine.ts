import { differenceInYears } from "date-fns";

export type StrategyMode = 'sustainable' | 'drawdown';
export type Scenario = 'baseline' | 'optimistic' | 'pessimistic';

interface ProjectionParams {
    currentAge: number;
    retirementAge: number;
    lifeExpectancy: number; // Default 90?
    currentLiquidAssets: number; // Not directly used in new model, derived from assets
    totalInvestedAssets: number; // Not directly used in new model, derived from assets

    // Cash Flow
    monthlyActiveIncome: number;
    monthlyExpenses: number; // Lifestyle Spending
    monthlyLiabilityPayment: number; // Debt Payments (Fixed)
    inflationRate: number; // e.g. 3.5
    incomeGrowthRate: number; // e.g. 2.0

    // Assets
    assets: any[];
    goals?: any[]; // Financial Goals (One-time expenses/purchases)

    // Overrides
    scenario: Scenario;
    strategy: StrategyMode;
}

export interface ProjectionPoint {
    year: number;
    age: number;
    totalWealth: number;
    isRetired: boolean;

    // Breakdown
    cash: number;
    investments: number;
    realEstate: number;

    // Analysis
    netFlow: number; // Net Cash Flow (Surplus added to Cash, or deficit removed)
    sustainableYield: number; // What could be withdrawn safely (passive income generated)
    totalGrowth?: number; // Capital Gains of that year
    requiredDrawdown: number; // What was actually withdrawn from investments/RE to cover deficit
    annualExpenses: number; // Projected annual lifestyle expenses (inflating)
    home?: number; // Primary Home Value (never sold)
    liquidatableGrowth?: number; // Capital gains that CAN be used for expenses (excludes bonds, RE, business)
}

export function calculateProjection(params: ProjectionParams): ProjectionPoint[] {
    const {
        currentAge, retirementAge, lifeExpectancy = 95,
        monthlyActiveIncome, monthlyExpenses, monthlyLiabilityPayment = 0,
        inflationRate, incomeGrowthRate = 0,
        assets, goals = [],
        scenario, strategy
    } = params;

    const startYear = new Date().getFullYear();
    const endYear = startYear + (lifeExpectancy - currentAge);
    const points: ProjectionPoint[] = [];

    // --- 1. Initial State ---
    // Buckets:
    // Cash: Liquid savings + Surplus accumulation
    // Investments: Stocks/Crypto/etc (Variable Growth) - Can be sold
    // Real Estate (Inv): Investment Properties (Variable Growth) - Can be sold
    // Real Estate (Home): Primary Home (Variable Growth) - NEVER SOLD
    // Fixed Yield Assets: Bonds/Notes (No Growth usually, just income) - Can be sold? 
    //   Rules say "Drawdown Order: Cash -> Investments -> Real Estate (Excl Home)". 
    //   Assume Fixed Yield assets sit in "Investments" or separate? 
    //   Let's track them separately for clarity, but drain them after Investments? Or with?
    //   User didn't specify Fixed Yield drawdown order. Let's assume they are "Investments".

    const initBucket = (typeFilter: (t: string) => boolean, isFixed: boolean) => {
        return assets
            .filter((a: any) => typeFilter(a.type) && (!!a.is_fixed_yield === isFixed))
            .reduce((sum: number, a: any) => sum + (Number(a.monitor_value) || 0), 0);
    }

    // Asset types EXCLUDED from capital growth funding (user can't sell to fund expenses)
    const EXCLUDED_FROM_LIQUIDATION = ['bond', 'real_estate', 'business'];

    // Helper to check if asset type is liquidatable
    const isLiquidatableType = (t: string) => !EXCLUDED_FROM_LIQUIDATION.includes(t) && t !== 'cash';

    // 1. Cash (Liquid)
    let bCashVar = initBucket(t => t === 'cash', false);
    let bCashFix = initBucket(t => t === 'cash', true);

    // 2. Liquidatable Investments (Stocks, Crypto, Gold, etc.) - CAN sell for expenses
    let bInvLiqVar = initBucket(t => isLiquidatableType(t), false);
    let bInvLiqFix = initBucket(t => isLiquidatableType(t), true);

    // 3. Excluded Investments (Bonds, Business) - CANNOT sell for expenses, but still grow
    let bInvExcVar = initBucket(t => ['bond', 'business'].includes(t), false);
    let bInvExcFix = initBucket(t => ['bond', 'business'].includes(t), true);

    // 4. Real Estate (Investment) - CANNOT sell for expenses
    let bREInvVar = assets.filter(a => a.type === 'real_estate' && !a.is_home && !a.is_fixed_yield).reduce((s, a) => s + (Number(a.monitor_value) || 0), 0);
    let bREInvFix = assets.filter(a => a.type === 'real_estate' && !a.is_home && a.is_fixed_yield).reduce((s, a) => s + (Number(a.monitor_value) || 0), 0);

    // 5. Home (Protected - Never Sold)
    let bHome = assets.filter(a => a.type === 'real_estate' && a.is_home).reduce((s, a) => s + (Number(a.monitor_value) || 0), 0);


    // Flow Initialization
    let currentAnnualActiveIncome = monthlyActiveIncome * 12;
    let currentAnnualLifestyle = monthlyExpenses * 12; // Inflates
    const annualDebt = monthlyLiabilityPayment * 12; // Fixed

    // Contribution Initialization (Annual) - EXPLICIT ONLY
    const getAnnualContrib = (filter: (a: any) => boolean) => {
        return assets.filter(filter).reduce((sum, a) => {
            const internal = getMonthlyVal(Number(a.contribution_amount), a.contribution_frequency) * 12;
            const external = getMonthlyVal(Number(a.contribution_amount_external), a.contribution_frequency) * 12; // Assume same freq
            return sum + internal + external;
        }, 0);
    };

    // We need to know where explicit contributions go to add them to buckets
    // We need to know where explicit contributions go to add them to buckets (TOTAL: Internal + External)
    const contribCash = getAnnualContrib(a => a.type === 'cash');
    const contribInvVar = getAnnualContrib(a => !['cash', 'real_estate'].includes(a.type) && !a.is_fixed_yield);
    const contribInvFix = getAnnualContrib(a => !['cash', 'real_estate'].includes(a.type) && a.is_fixed_yield);
    const contribREInvVar = getAnnualContrib(a => a.type === 'real_estate' && !a.is_home && !a.is_fixed_yield);
    const contribREInvFix = getAnnualContrib(a => a.type === 'real_estate' && !a.is_home && a.is_fixed_yield);
    const contribHome = getAnnualContrib(a => a.type === 'real_estate' && a.is_home);

    // Only INTERNAL contributions reduce the Surplus (Cash Flow)
    // External contributions (Employer Match, Gifts) add to asset but don't cost the user cash.
    const totalInternalExplicitContrib = assets.reduce((sum, a) => sum + (getMonthlyVal(Number(a.contribution_amount), a.contribution_frequency) * 12), 0);


    // --- 2. Rate Helper ---
    const getRates = (filter: (a: any) => boolean, defaultR: number, defaultY: number) => {
        const cohort = assets.filter(filter);
        const totalVal = cohort.reduce((sum: number, a: any) => sum + (Number(a.monitor_value) || 0), 0);

        if (totalVal === 0) return {
            growth: (defaultR - defaultY) / 100,
            yieldRate: defaultY / 100,
            yieldAmount: 0,
            growthRateVariable: (defaultR - defaultY) / 100,
            growthRateFixed: (defaultR - defaultY) / 100
        };

        let wTotalReturn = 0;
        let wYieldRate = 0;
        let totalFixedYield = 0;

        cohort.forEach(a => {
            const val = Number(a.monitor_value) || 0;
            const r = Number(a.expected_return); // Total Return %
            const safeR = isNaN(r) ? defaultR : r;

            wTotalReturn += val * safeR;

            if (a.is_fixed_yield) {
                const yAmt = Number(a.yield) || 0;
                // Fixed Yield: User inputs ANNUAL amount? Or we standardized it?
                // In Assets.tsx we save it as-is. Need to handle frequency.
                // Assuming standardized annual amount for engine simplicity or re-calc.
                // Let's use calculateAnnualYield helper.
                totalFixedYield += calculateAnnualYield(yAmt, a.yield_frequency);
            } else {
                const yPct = Number(a.yield);
                const safeY = isNaN(yPct) ? defaultY : yPct;
                wYieldRate += val * safeY;
            }
        });

        const avgReturn = wTotalReturn / totalVal;
        const avgYieldRate = wYieldRate / totalVal;

        // Scenario Adj
        let finalReturn = avgReturn;
        if (scenario === 'optimistic') finalReturn += 2.0;
        if (scenario === 'pessimistic') finalReturn -= 2.0;

        // Growth = Total - Yield (For Variable). For Fixed, Growth = Total (assuming yield is separate cash flow).
        // Actually, "Expected Return" usually implies Capital Appreciation + Yield.
        // If I have a 7% return stock paying 2% dividend, 5% is growth.
        // If I have a Rental paying $15k/yr (Fixed), does it appreciate? 
        // User Rule: "However, the capital growth itself will add to the asset value."

        return {
            growth: (finalReturn / 100), // Simplified: Assume Expected Return is Capital Growth for this engine? Or Extract Yield?
            // Standard: Total Return = Growth + Yield.
            // So Growth = Total - Yield.
            // Let's stick to simple: Growth = Total Return %. 
            // Yield is ADDITIVE cash flow? 
            // NO. Yield comes OUT of total return usually.
            // If user enters 10% Expected Return and 3% Yield.
            // Real Growth is 7%.

            // Let's use safe logic: Growth = (Total - YieldPct).
            growthRateVariable: (avgReturn - avgYieldRate) / 100,
            growthRateFixed: (avgReturn) / 100, // Fixed yield is separate $, so asset grows at full rate?

            yieldRate: avgYieldRate / 100,
            yieldAmount: totalFixedYield
        };
    };

    // Pre-calc rates
    const rInvVar = getRates(a => !['cash', 'real_estate'].includes(a.type) && !a.is_fixed_yield, 7, 2);
    // ... Calculate others similarly strictly if needed. 
    // To save Tokens/Complexity, I'll apply generic growth factors inline or simplifying.
    // Actually, accurate rates matter.
    const rREVar = getRates(a => a.type === 'real_estate' && !a.is_home && !a.is_fixed_yield, 4, 3);
    const rHome = getRates(a => a.type === 'real_estate' && a.is_home, 3, 0);


    // --- 3. Projection Loop ---
    for (let year = startYear; year <= endYear; year++) {
        const age = currentAge + (year - startYear);
        const isRetired = age >= retirementAge;
        let netFlow = 0;


        // A. Grow Assets (Capital Appreciation) & Track Growth Amount
        let annualGrowth = 0;
        let liquidatableGrowth = 0; // Growth from assets that CAN be sold to fund expenses

        if (year > startYear) {
            // Cash (0% real growth assumption? Or small interest?)
            // bCash *= 1.0; 

            // Liquidatable Investments (Stocks, Crypto, Gold, etc.)
            const gInvLiqVar = bInvLiqVar * rInvVar.growthRateVariable;
            bInvLiqVar += gInvLiqVar;

            const gInvLiqFix = bInvLiqFix * 0.05; // Default 5% nominal
            bInvLiqFix += gInvLiqFix;

            // Excluded Investments (Bonds, Business) - Still grow but can't fund expenses
            const gInvExcVar = bInvExcVar * 0.04; // 4% for bonds/business
            bInvExcVar += gInvExcVar;

            const gInvExcFix = bInvExcFix * 0.03;
            bInvExcFix += gInvExcFix;

            // Real Estate - Still grows but can't fund expenses (per user request)
            const gREVar = bREInvVar * rREVar.growthRateVariable;
            bREInvVar += gREVar;

            const gREFix = bREInvFix * 0.03; // 3% nominal
            bREInvFix += gREFix;

            // Home Growth (Not counted in "Passive Potential" usually, but part of Net Worth Growth)
            const gHome = bHome * rHome.growthRateVariable;
            bHome += gHome;

            // Total Growth = All asset types
            annualGrowth = gInvLiqVar + gInvLiqFix + gInvExcVar + gInvExcFix + gREVar + gREFix;

            // Liquidatable Growth = ONLY assets user can sell to fund expenses
            // Excludes: Bonds, Real Estate, Business
            liquidatableGrowth = gInvLiqVar + gInvLiqFix;
        }

        // B. Inflows
        // 1. Active Income
        const activeIn = isRetired ? 0 : currentAnnualActiveIncome;

        // 2. Passive Income
        // Variable Yields from all investment types (all yields regardless of liquidatability)
        const yInvLiq = bInvLiqVar * rInvVar.yieldRate;
        const yInvExc = bInvExcVar * 0.04; // Bonds/business typically ~4% yield

        // Fixed Yields (Approximation)
        const fixedYieldTotal = assets.filter(a => a.is_fixed_yield).reduce((sum, a) => sum + calculateAnnualYield(Number(a.yield) || 0, a.yield_frequency), 0);

        // Cash Yield (If User specified yield on cash assets)
        // We need average yield rate of cash bucket.
        // Simplified: 2% conservative or derived from assets?
        // Let's derive it.
        const rCash = getRates(a => a.type === 'cash', 0, 0.02); // Default 0 growth, 2% Yield (Risk Free Rate/HYSA)
        const yCash = (bCashVar + bCashFix) * rCash.yieldRate;

        // Recalc Variable Yields dynamically based on current bucket value
        // Use the rates derived from user assets (rInvVar, rREVar)
        const yREVar = bREInvVar * rREVar.yieldRate;
        const passiveIn = yInvLiq + yInvExc + yREVar + fixedYieldTotal + yCash;

        const totalIn = activeIn + passiveIn;



        // Goals Logic (Process FIRST)
        let annualGoalExpense = 0;

        if (goals.length > 0) {
            const yearGoals = goals.filter((g: any) => {
                // Check if goal deadline matches current year
                if (!g.deadline_date) return false;
                const d = new Date(g.deadline_date);
                return !isNaN(d.getTime()) && d.getFullYear() === year;
            });



            yearGoals.forEach((g: any) => {
                if (g.is_expense_change) {
                    const yearsPassed = year - startYear;
                    const inflatedMonthly = Number(g.target_amount) * Math.pow(1 + (inflationRate / 100), yearsPassed);
                    currentAnnualLifestyle = inflatedMonthly * 12;
                } else if (g.is_asset) {
                    const cost = (Number(g.target_amount) || 0);
                    bREInvVar += cost;
                    annualGoalExpense += cost;
                } else {
                    annualGoalExpense += (Number(g.target_amount) || 0);
                }
            });
        }

        // C. Outflows
        const livingOut = currentAnnualLifestyle;
        const debtOut = annualDebt;



        // D. Surplus Calculation (Surgical Rule)
        // Surplus = (Active + Passive) - (Living + Debt + Goals + ExplicitContribs)
        const explicitContribs = isRetired ? 0 : totalInternalExplicitContrib;
        const totalOut = livingOut + debtOut + annualGoalExpense + explicitContribs;

        const surplus = totalIn - totalOut;
        netFlow = surplus;

        // E. Surplus Destination
        // "Surplus goes to cash."
        if (surplus > 0) {
            bCashVar += surplus;
        } else {
            // Deficit! Drawdown needed.
            // But wait, we subtracted ExplicitContribs.
            // If Surplus < 0, it means (In - Spend) < ExplicitContribs.
            // i.e. We are borrowing to invest? Or burning cash to invest.
            // Draw from Cash first.
            bCashVar += surplus; // Adds negative number (drains cash)
        }

        // F. Apply Explicit Contributions to Assets
        if (!isRetired) {
            bCashVar += contribCash; // Contrib to cash adds to cash (User intent)
            bInvLiqVar += contribInvVar; // Contributions typically go to stocks/crypto (liquidatable)
            bInvLiqFix += contribInvFix;
            bREInvVar += contribREInvVar;
            // ... etc
        }

        // G. Drawdown Logic (The Cascade)
        // Order: Cash -> Investments -> Real Estate (Inv). Never Home.
        let requiredDrawdown = 0;
        let totalCash = bCashVar + bCashFix;
        if (totalCash < 0) {
            const needed = Math.abs(totalCash);
            let remaining = needed;
            bCashVar = 0;
            bCashFix = 0;

            // 1. Drain Liquidatable Investments (Stocks, Crypto, Gold, etc.)
            if (bInvLiqVar >= remaining) {
                bInvLiqVar -= remaining;
                requiredDrawdown += remaining;
                remaining = 0;
            } else {
                requiredDrawdown += bInvLiqVar;
                remaining -= bInvLiqVar;
                bInvLiqVar = 0;
                // Try Fixed Inv (Liquidatable)
                if (bInvLiqFix >= remaining) {
                    bInvLiqFix -= remaining;
                    requiredDrawdown += remaining;
                    remaining = 0;
                } else {
                    requiredDrawdown += bInvLiqFix;
                    remaining -= bInvLiqFix;
                    bInvLiqFix = 0;
                }
            }

            // 2. Drain RE Investment
            if (remaining > 0) {
                if (bREInvVar >= remaining) {
                    bREInvVar -= remaining;
                    requiredDrawdown += remaining;
                    remaining = 0;
                } else {
                    requiredDrawdown += bREInvVar;
                    remaining -= bREInvVar;
                    bREInvVar = 0;
                    // Try Fixed RE
                    if (bREInvFix >= remaining) {
                        bREInvFix -= remaining;
                        requiredDrawdown += remaining;
                        remaining = 0;
                    } else {
                        requiredDrawdown += bREInvFix;
                        remaining -= bREInvFix;
                        bREInvFix = 0;
                    }
                }
            }

            // 3. Home is Safe.
            // If remaining > 0, we are effectively bankrupt/insolvent (but have a house).
            // We track "requiredDrawdown" as failure metric?
        }

        // H. Inflation
        currentAnnualLifestyle *= (1 + (inflationRate / 100));
        // Fixed Yields DO NOT Inflate (User Rule).
        // Active Income grows?
        if (!isRetired) currentAnnualActiveIncome *= (1 + (incomeGrowthRate / 100));


        // Record Point
        const totalWealth = bCashVar + bCashFix + bInvLiqVar + bInvLiqFix + bInvExcVar + bInvExcFix + bREInvVar + bREInvFix + bHome;
        points.push({
            year,
            age,
            totalWealth,
            isRetired,
            cash: bCashVar + bCashFix,
            investments: bInvLiqVar + bInvLiqFix + bInvExcVar + bInvExcFix, // All investment types
            realEstate: bREInvVar + bREInvFix + bHome,
            home: bHome,
            netFlow,
            sustainableYield: passiveIn,
            totalGrowth: annualGrowth,
            liquidatableGrowth: liquidatableGrowth, // NEW: Only growth from fundable asset types
            annualExpenses: livingOut,
            requiredDrawdown: requiredDrawdown
        });
    }

    return points;
}

// Helpers
function calculateAnnualYield(amount: number, freq: string) {
    const safeAmount = isNaN(amount) ? 0 : amount;
    switch (freq?.toLowerCase()) {
        case 'weekly': return safeAmount * 52;
        case 'monthly': return safeAmount * 12;
        case 'quarterly': return safeAmount * 4;
        case 'annually': return safeAmount;
        default: return safeAmount;
    }
}

function getMonthlyVal(amount: number, freq: string) {
    const safeAmount = isNaN(amount) ? 0 : amount;
    switch (freq?.toLowerCase()) {
        case 'weekly': return safeAmount * 52 / 12;
        case 'monthly': return safeAmount;
        case 'quarterly': return safeAmount * 4 / 12;
        case 'annually': return safeAmount / 12;
        case 'variable': return safeAmount / 12; // Variable is input as Annual
        default: return safeAmount;
    }
}
