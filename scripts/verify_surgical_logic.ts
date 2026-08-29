
import { calculateProjection } from '../lib/projection-engine';

const mockAssets = [
    {
        type: 'real_estate',
        name: 'My Home',
        monitor_value: 1000000,
        is_home: true,
        // Home grows but doesn't yield
        expected_return: 3.0,
        yield: 0
    },
    {
        type: 'cash',
        name: 'Savings',
        monitor_value: 50000,
        expected_return: 0,
        yield: 2.0
    }
];

const params = {
    currentAge: 30,
    retirementAge: 60,
    lifeExpectancy: 90,
    monthlyActiveIncome: 10000, // $120k/yr
    monthlyExpenses: 5000,      // $60k/yr -> $60k Surplus
    monthlyLiabilityPayment: 0,
    inflationRate: 3.0,
    incomeGrowthRate: 0,
    assets: mockAssets,
    scenario: 'baseline',
    strategy: 'sustainable'
};

console.log("--- TEST: Surplus Logic ---");
// We expect $60k surplus to go to CASH.
//@ts-ignore
const res = calculateProjection(params);
const year1 = res[1]; // Year 1 (Year 0 is start)

console.log(`Year 0 Cash: 50000`);
console.log(`Year 1 Cash: ${Math.round(year1.cash)}`);
console.log(`Expected Cash ~: 50000 + 60000 (Surplus) + Interest = 111000 approx`);

if (year1.cash > 100000 && year1.investments < 1000) {
    console.log("PASS: Surplus went to Cash.");
} else {
    console.log(`FAIL: Cash is ${year1.cash}. Investments is ${year1.investments}`);
}

console.log("--- TEST: Home Protection in Drawdown ---");
// Force a deficit
const deficitParams = {
    ...params,
    monthlyActiveIncome: 0, // No income
    monthlyExpenses: 10000, // High burn
    currentLiquidAssets: 0,
    totalInvestedAssets: 0
};
//@ts-ignore
const resDeficit = calculateProjection(deficitParams);
const finalYear = resDeficit[resDeficit.length - 1];

console.log(`Start Home Value: 1,000,000`);
console.log(`Final Home Value (Age 90): ${Math.round(finalYear.realEstate)}`);

// Even if we are bankrupt (Cash is 0), Home should remain and grow
if (finalYear.realEstate > 1000000) {
    console.log("PASS: Home was preserved and grew.");
} else {
    console.log(`FAIL: Home value is ${finalYear.realEstate}`);
}
