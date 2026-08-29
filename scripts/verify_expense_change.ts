
import { calculateProjection } from '../lib/projection-engine';

const params = {
    currentAge: 40,
    retirementAge: 60,
    lifeExpectancy: 90,
    monthlyActiveIncome: 10000,
    monthlyExpenses: 5000,      // Start: $60k/yr
    monthlyLiabilityPayment: 0,
    inflationRate: 3.0,
    incomeGrowthRate: 0,
    assets: [
        { type: 'cash', monitor_value: 100000, is_fixed_yield: false, expected_return: 0, yield: 0 }
    ],
    // Future Expense Change: At Age 43 (3 years), drop to 3000 (Today's Value)
    goals: [
        {
            deadline_date: new Date(new Date().getFullYear() + 3, 0, 1).toISOString(), // Jan 1st of Future Year
            target_amount: 3000, // New Monthly Spend
            is_expense_change: true
        }
    ],
    scenario: 'baseline',
    strategy: 'sustainable'
};

// @ts-ignore
const res = calculateProjection(params);

// Check Year 0 (Age 40)
const y0 = res[0];
console.log(`Age 40 Exp: ${Math.round(y0.annualExpenses)} (Expected ~60k * 1.03)`);

// Check Year 2 (Age 42) - Before switch
const y2 = res[2];
console.log(`Age 42 Exp: ${Math.round(y2.annualExpenses)}`);

// Check Year 3 (Age 43) - SWITCH YEAR
const y3 = res[3];
const expectedNominal = 3000 * 12 * Math.pow(1.03, 3); // 36k * 1.0927 = ~39337
console.log(`Age 43 Exp: ${Math.round(y3.annualExpenses)} (Expected ~${Math.round(expectedNominal)})`);

if (Math.abs(y3.annualExpenses - expectedNominal) < 1000) {
    console.log("PASS: Expenses updated correctly with inflation.");
} else {
    console.log("FAIL: Expenses did not match expectation.");
}

// Check Year 4 (Age 44) - Should inflate from new base
const y4 = res[4];
const expectedNext = expectedNominal * 1.03;
console.log(`Age 44 Exp: ${Math.round(y4.annualExpenses)} (Expected ~${Math.round(expectedNext)})`);
