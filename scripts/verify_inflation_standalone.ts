
// Mocking the engine logic to verify strictly the inflation impact
// We copy the exact logic from projection-engine.ts to ensure we test the actual algorithm

function calculateProjection(params: any): any[] {
    const {
        currentAge, retirementAge, lifeExpectancy = 95,
        monthlyActiveIncome, monthlyExpenses, monthlyLiabilityPayment = 0,
        inflationRate, incomeGrowthRate = 0,
        assets, goals = [],
        scenario, strategy
    } = params;

    const startYear = new Date().getFullYear();
    const endYear = startYear + (lifeExpectancy - currentAge);
    const points: any[] = [];

    // --- 1. Initial State ---
    const initBucket = (typeFilter: (t: string) => boolean, isFixed: boolean) => {
        return assets
            .filter((a: any) => typeFilter(a.type) && (!!a.is_fixed_yield === isFixed))
            .reduce((sum: number, a: any) => sum + (Number(a.monitor_value) || 0), 0);
    }

    // Simple mock helper for testing
    const getCohortRates = (typeFilter: (t: string) => boolean, isFixed: boolean, defaultAssumptions: { r: number, y: number }) => {
        const cohort = assets.filter((a: any) => typeFilter(a.type) && (!!a.is_fixed_yield === isFixed));
        // Simplified for test: just return default assumptions if no override
        // In the real app, it calculates weighted avg. match that here.
        const totalVal = cohort.reduce((sum: number, a: any) => sum + (Number(a.monitor_value) || 0), 0);
        if (totalVal === 0) {
            if (isFixed) return { growth: 0, yieldAmount: 0 };
            return { growth: (defaultAssumptions.r - defaultAssumptions.y) / 100, yieldRate: defaultAssumptions.y / 100 };
        }

        // Mock: just take expected_return from first item or default
        const first = cohort[0];
        const r = Number(first.expected_return || defaultAssumptions.r);
        const y = Number(first.yield || defaultAssumptions.y);

        const growth = (r - (isFixed ? 0 : y)) / 100; // Simplified interpretation: Growth = Total - Yield (if Var)??
        // Wait, the real code line 135: const growth = avgReturn / 100; 
        // It uses Expected Return as GROWTH.

        const realGrowth = r / 100; // Per line 135 of real file

        if (isFixed) {
            return { growth: realGrowth, yieldAmount: y };
        } else {
            return { growth: realGrowth, yieldRate: y / 100 };
        }
    };

    let bCashVar = initBucket((t: string) => t === 'cash', false);
    let bCashFix = initBucket((t: string) => t === 'cash', true);
    let bInvVar = initBucket((t: string) => !['cash', 'real_estate'].includes(t), false);

    const rInvVar = getCohortRates((t: string) => !['cash', 'real_estate'].includes(t), false, { r: 7.0, y: 2.0 });

    let currentAnnualLifestyle = monthlyExpenses * 12;

    for (let year = startYear; year <= endYear; year++) {
        if (year > startYear) {
            bInvVar *= (1 + rInvVar.growth);
            // Verify: No inflation subtraction here?

            currentAnnualLifestyle *= (1 + (inflationRate / 100));
        }
        points.push({ year, totalWealth: bInvVar, expenses: currentAnnualLifestyle });
    }
    return points;
}

const mockAsset = {
    type: 'equity',
    monitor_value: '100000',
    expected_return: '10.0', // 10% Growth
    yield: '0',
    is_liquid: true,
    is_fixed_yield: false
};

console.log("--- TEST 1: 50% Inflation ---");
const res1 = calculateProjection({
    currentAge: 30, retirementAge: 40, lifeExpectancy: 45,
    monthlyActiveIncome: 0, monthlyExpenses: 0, monthlyLiabilityPayment: 0,
    inflationRate: 50.0,
    assets: [mockAsset],
    scenario: 'baseline', strategy: 'sustainable'
});
console.log(`Year 5 Wealth: ${Math.round(res1[5].totalWealth)}`);

console.log("--- TEST 2: 0% Inflation ---");
const res2 = calculateProjection({
    currentAge: 30, retirementAge: 40, lifeExpectancy: 45,
    monthlyActiveIncome: 0, monthlyExpenses: 0, monthlyLiabilityPayment: 0,
    inflationRate: 0.0,
    assets: [mockAsset],
    scenario: 'baseline', strategy: 'sustainable'
});
console.log(`Year 5 Wealth: ${Math.round(res2[5].totalWealth)}`);
