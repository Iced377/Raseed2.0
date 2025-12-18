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
    requiredDrawdown: number; // What was actually withdrawn from investments/RE to cover deficit
    annualExpenses: number; // Projected annual lifestyle expenses (inflating)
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
    // Internally track 6 buckets to handle Fixed Yield vs Compounding Yield mechanics
    // Fixed: Yield is a constant $ amount (does not grow with asset value).
    // Variable: Yield is a % of asset value (grows with asset value).

    const initBucket = (typeFilter: (t: string) => boolean, isFixed: boolean) => {
        return assets
            .filter((a: any) => typeFilter(a.type) && (!!a.is_fixed_yield === isFixed))
            .reduce((sum: number, a: any) => sum + (Number(a.monitor_value) || 0), 0);
    }

    let bCashVar = initBucket(t => t === 'cash', false);
    let bCashFix = initBucket(t => t === 'cash', true);

    let bREVar = initBucket(t => t === 'real_estate', false);
    let bREFix = initBucket(t => t === 'real_estate', true);

    let bInvVar = initBucket(t => !['cash', 'real_estate'].includes(t), false);
    let bInvFix = initBucket(t => !['cash', 'real_estate'].includes(t), true);

    // Flow Initialization
    let currentAnnualIncome = monthlyActiveIncome * 12;
    let currentAnnualLifestyle = monthlyExpenses * 12; // Inflates
    const annualDebt = monthlyLiabilityPayment * 12; // Fixed

    // Contribution Initialization (Annual)
    const getAnnualContrib = (typeFilter: (t: string) => boolean) => {
        return assets.filter(a => typeFilter(a.type)).reduce((sum, a) => sum + (getMonthlyVal(Number(a.contribution_amount), a.contribution_frequency) * 12), 0);
    };
    const contribRealEstate = getAnnualContrib(t => t === 'real_estate');
    const contribInvestments = getAnnualContrib(t => !['cash', 'real_estate'].includes(t));
    const totalOutwardContrib = contribRealEstate + contribInvestments;

    // --- 2. Rate Helper ---
    // Calculates Weighted Growth % and Yield % (for Var) OR Yield $ (for Fix)
    const getCohortRates = (typeFilter: (t: string) => boolean, isFixed: boolean, defaultAssumptions: { r: number, y: number }) => {
        const cohort = assets.filter(a => typeFilter(a.type) && (!!a.is_fixed_yield === isFixed));
        const totalVal = cohort.reduce((sum, a) => sum + (Number(a.monitor_value) || 0), 0);

        if (totalVal === 0) {
            // Default fallbacks if empty (won't be used but prevents NaN)
            if (isFixed) return { growth: 0, yieldAmount: 0 };
            return { growth: (defaultAssumptions.r - defaultAssumptions.y) / 100, yieldRate: defaultAssumptions.y / 100 };
        }

        let wTotalReturn = 0;
        let totalFixedYield = 0;
        let wYieldRate = 0;

        cohort.forEach(a => {
            const val = Number(a.monitor_value) || 0;
            const expRet = Number(a.expected_return);
            const r = isNaN(expRet) ? defaultAssumptions.r : expRet;

            wTotalReturn += val * r;

            if (isFixed) {
                // For Fixed, we sum the absolute dollar yield
                // Interpretation: If is_fixed_yield is true, 'a.yield' holds the DOLLAR amount
                const yAmt = Number(a.yield) || 0;
                totalFixedYield += calculateAnnualYield(yAmt, a.yield_frequency);
            } else {
                // For Variable, we weigh the Percentage
                const yPct = Number(a.yield);
                const safeY = isNaN(yPct) ? defaultAssumptions.y : yPct;
                wYieldRate += val * safeY;
            }
        });

        // Scenario Adjustment on Total Return
        let avgReturn = wTotalReturn / totalVal;
        if (scenario === 'optimistic') avgReturn += 2.0;
        if (scenario === 'pessimistic') avgReturn -= 2.0;

        // Growth = Expected Return (Since UI treats it as Capital Growth)
        const growth = avgReturn / 100;

        if (isFixed) {
            return { growth, yieldAmount: totalFixedYield };
        } else {
            return { growth, yieldRate: (wYieldRate / totalVal) / 100 };
        }
    };

    // Calculate Rates
    const rCashVar = getCohortRates(t => t === 'cash', false, { r: 0, y: 2.0 });
    const rCashFix = getCohortRates(t => t === 'cash', true, { r: 0, y: 0 });

    const rREVar = getCohortRates(t => t === 'real_estate', false, { r: 4.0, y: 3.0 });
    const rREFix = getCohortRates(t => t === 'real_estate', true, { r: 4.0, y: 0 });

    const rInvVar = getCohortRates(t => !['cash', 'real_estate'].includes(t), false, { r: 7.0, y: 2.0 });
    const rInvFix = getCohortRates(t => !['cash', 'real_estate'].includes(t), true, { r: 7.0, y: 0 });

    // --- 3. Projection Loop ---
    for (let year = startYear; year <= endYear; year++) {
        const age = currentAge + (year - startYear);
        const isRetired = age >= retirementAge;
        let netFlow = 0;
        let sustainableYieldAmount = 0;
        let requiredDrawdown = 0;
        let annualGoalExpense = 0;

        // Year 0: Pure Opening Balance. Skip logic.
        if (year > startYear) {

            // A. Asset Growth (Capital Appreciation only)
            bCashVar *= (1 + rCashVar.growth);
            bCashFix *= (1 + rCashFix.growth);

            bREVar *= (1 + rREVar.growth);
            bREFix *= (1 + rREFix.growth);

            bInvVar *= (1 + rInvVar.growth);
            bInvFix *= (1 + rInvFix.growth);

            // B. Calculate Inflows (Cash)
            let activeIn = isRetired ? 0 : currentAnnualIncome;

            // Passive Yields
            //@ts-ignore
            const yieldCash = (bCashVar * rCashVar.yieldRate) + rCashFix.yieldAmount;
            //@ts-ignore
            const yieldInvest = (bInvVar * rInvVar.yieldRate) + rInvFix.yieldAmount;
            //@ts-ignore
            const yieldRE = (bREVar * rREVar.yieldRate) + rREFix.yieldAmount;

            const passiveIn = yieldCash + yieldInvest + yieldRE;
            sustainableYieldAmount = passiveIn;
            const totalIn = activeIn + passiveIn;

            // C. Outflows
            const livingOut = currentAnnualLifestyle;
            const debtOut = annualDebt;

            // Goal Commitments
            if (goals && goals.length > 0) {
                const yearGoals = goals.filter((g: any) => new Date(g.deadline_date).getFullYear() === year);
                yearGoals.forEach((g: any) => {
                    const cost = Number(g.target_amount) || 0;
                    if (!g.is_asset) {
                        annualGoalExpense += cost;
                    }
                    else {
                        annualGoalExpense += cost;
                        bREVar += cost;
                    }
                });
            }

            const contribOut = isRetired ? 0 : totalOutwardContrib;

            // D. Net Cash Flow
            const totalOut = livingOut + debtOut + annualGoalExpense + contribOut;
            const surplus = totalIn - totalOut;
            netFlow = surplus;

            // Surplus goes to Cash Var
            bCashVar += surplus;

            // E. Apply Contributions
            if (!isRetired) {
                bInvVar += contribInvestments;
                bREVar += contribRealEstate;
            }

            // F. Solvency / Drawdown
            let totalCash = bCashVar + bCashFix;

            if (totalCash < 0) {
                const deficit = Math.abs(totalCash);
                let remainingDeficit = deficit;

                // Drain Var Inv
                if (bInvVar >= remainingDeficit) {
                    bInvVar -= remainingDeficit;
                    remainingDeficit = 0;
                } else {
                    remainingDeficit -= bInvVar;
                    bInvVar = 0;
                    // Drain Fix Inv
                    if (bInvFix >= remainingDeficit) {
                        bInvFix -= remainingDeficit;
                        remainingDeficit = 0;
                    } else {
                        remainingDeficit -= bInvFix;
                        bInvFix = 0;
                        // Drain Var RE
                        if (bREVar >= remainingDeficit) {
                            bREVar -= remainingDeficit;
                            remainingDeficit = 0;
                        } else {
                            remainingDeficit -= bREVar;
                            bREVar = 0;
                            // Drain Fix RE
                            if (bREFix >= remainingDeficit) {
                                bREFix -= remainingDeficit;
                                remainingDeficit = 0;
                            } else {
                                bREFix = 0; // Bankruptcy
                            }
                        }
                    }
                }

                requiredDrawdown = deficit - remainingDeficit;
                bCashVar = -remainingDeficit;
                bCashFix = 0;
            } else {
                // Balance Cash Buckets if needed
                if (bCashVar < 0 && bCashFix > 0) {
                    const cover = Math.min(Math.abs(bCashVar), bCashFix);
                    bCashVar += cover;
                    bCashFix -= cover;
                }
            }

            if (!isRetired) currentAnnualIncome *= (1 + (incomeGrowthRate / 100));
            currentAnnualLifestyle *= (1 + (inflationRate / 100));
        }

        points.push({
            year,
            age,
            totalWealth: (bCashVar + bCashFix) + (bInvVar + bInvFix) + (bREVar + bREFix),
            isRetired,
            cash: bCashVar + bCashFix,
            investments: bInvVar + bInvFix,
            realEstate: bREVar + bREFix,
            netFlow,
            sustainableYield: sustainableYieldAmount,
            requiredDrawdown,
            annualExpenses: currentAnnualLifestyle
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
        default: return safeAmount;
    }
}
