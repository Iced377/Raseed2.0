
import { calculateProjection } from '../lib/projection-engine';

const currentYear = new Date().getFullYear();
const currentAge = 40;
const monthlyExpenses = 9000;
const monthlyIncome = 20000; // Guess based on surplus
const inflationRate = 1; // From screenshot
const assets = [
    { type: 'cash', monitor_value: 233000, is_liquid: true, growth_rate: 0, yield: 0 },
    { type: 'investments', monitor_value: 650000, is_liquid: true, growth_rate: 7, yield: 2 },
    { type: 'property', monitor_value: 446000, is_liquid: false, growth_rate: 3, yield: 3 } // Home?
];

const data = calculateProjection({
    currentAge,
    retirementAge: 100, // TimeToFreedom uses 100
    lifeExpectancy: 95,
    currentLiquidAssets: 0,
    totalInvestedAssets: 0,
    monthlyActiveIncome: monthlyIncome,
    monthlyExpenses,
    monthlyLiabilityPayment: 0,
    inflationRate,
    incomeGrowthRate: 2,
    assets: assets as any[],
    goals: [],
    scenario: 'baseline',
    strategy: 'drawdown'
});

console.log("DEBUG FREEDOM CALCULATION (4% Rule)");
console.log("------------------------------------------------");
console.log(`Start Age: ${currentAge}`);
console.log(`Monthly Expenses: ${monthlyExpenses}`);
console.log(`Target (Today): ${monthlyExpenses * 12 * 25}`);

data.forEach(point => {
    const liquidWealth = point.totalWealth - (point.home || 0);
    const required = point.annualExpenses * 25;
    const isFree = liquidWealth >= required;

    // Log relevant years or crossing candidates
    // if (point.year < currentYear + 10 || isFree || point.year % 10 === 0) {
    console.log(`Year ${point.year} (Age ${point.age}): ` +
        `Liquid: ${Math.round(liquidWealth)} vs Req: ${Math.round(required)} ` +
        `(${Math.round(liquidWealth / required * 100)}%) ` +
        `[Expenses: ${Math.round(point.annualExpenses)}] ` +
        `[Home: ${Math.round(point.home || 0)}] ` +
        (isFree ? " <--- FREE" : "")
    );
    // }
});
