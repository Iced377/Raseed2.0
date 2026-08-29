
import { calculateProjection } from '../lib/projection-engine';

const mockAsset = {
    type: 'equity',
    monitor_value: '100000',
    expected_return: '10.0',
    yield: '0',
    is_liquid: true,
    is_fixed_yield: false,
    contribution_amount: '0',
    contribution_frequency: 'monthly'
};

console.log("--- TEST 1: High Inflation, No Expenses ---");
const result1 = calculateProjection({
    currentAge: 30,
    retirementAge: 60,
    lifeExpectancy: 65,
    currentLiquidAssets: 100000,
    totalInvestedAssets: 100000,
    monthlyActiveIncome: 0,
    monthlyExpenses: 0, // Zero expenses, so inflation shouldn't matter
    monthlyLiabilityPayment: 0,
    inflationRate: 50.0, // 50% Inflation!
    incomeGrowthRate: 0,
    assets: [mockAsset],
    scenario: 'baseline',
    strategy: 'sustainable'
});

const year1_1 = result1.find(p => p.year === new Date().getFullYear() + 1);
console.log(`Year 1 Wealth (Exp 110k): ${year1_1?.totalWealth}`);

console.log("\n--- TEST 2: Low Inflation, No Expenses ---");
const result2 = calculateProjection({
    currentAge: 30,
    retirementAge: 60,
    lifeExpectancy: 65,
    currentLiquidAssets: 100000,
    totalInvestedAssets: 100000,
    monthlyActiveIncome: 0,
    monthlyExpenses: 0,
    monthlyLiabilityPayment: 0,
    inflationRate: 0.0,
    incomeGrowthRate: 0,
    assets: [mockAsset],
    scenario: 'baseline',
    strategy: 'sustainable'
});

const year1_2 = result2.find(p => p.year === new Date().getFullYear() + 1);
console.log(`Year 1 Wealth (Exp 110k): ${year1_2?.totalWealth}`);
