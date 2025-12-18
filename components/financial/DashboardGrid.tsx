"use client";

import { useState, useMemo } from "react";
import { calculateYieldAmount } from "@/lib/financial-math";
import { AssetGlacier } from "@/components/financial/AssetGlacier";
import { LifestyleSculptor } from "@/components/financial/LifestyleSculptor";
import { TimeToFreedom } from "@/components/financial/TimeToFreedom";
import { NetWorthBreakdown } from "@/components/financial/NetWorthBreakdown";
import { GoalTimeline } from "@/components/financial/GoalTimeline";
import { RetirementCompass } from "@/components/financial/RetirementCompass";

// Helper for monthly calc (duplicated from Review.tsx for now, ideally in utils)
const getMonthlyVal = (amount: number, freq: string) => {
    const safeAmount = isNaN(amount) ? 0 : amount;
    switch (freq?.toLowerCase()) {
        case 'weekly': return safeAmount * 52 / 12;
        case 'monthly': return safeAmount;
        case 'quarterly': return safeAmount * 4 / 12;
        case 'annually': return safeAmount / 12;
        case 'variable': return safeAmount / 12;
        default: return safeAmount;
    }
};

export function DashboardGrid({ initialAssets, initialIncomes, initialLiabilities, serverGlacierData, initialInflationRate, initialExpenseEvents, initialAge, initialGoals, initialRetirementAge }: any) {
    const [spending, setSpending] = useState(5000);
    const [inflationRate, setInflationRate] = useState(initialInflationRate);
    const [expenseEvents, setExpenseEvents] = useState(initialExpenseEvents);
    const [fiDate, setFiDate] = useState<Date | null>(null);
    const [retirementAge, setRetirementAge] = useState(initialRetirementAge || 65);

    // Calculate Financials on the fly
    const financials = useMemo(() => {
        // ... (existing helper logic)
        // Ensure this block remains functionally identical, or just context match around it
        // 1. Income
        // Active Income from Work
        const activeIncome = initialIncomes.reduce((sum: number, i: any) => sum + getMonthlyVal(Number(i.amount), i.frequency), 0);

        // Passive Yield from Assets (EXCLUDING Retirement funds if specified)
        // User Rule: "asset under category retirement will stop earning"
        const eligibleAssetsForYield = initialAssets.filter((a: any) => a.type !== 'retirement');

        const passiveIncome = eligibleAssetsForYield.reduce((sum: number, a: any) => sum + (calculateYieldAmount(Number(a.monitor_value), Number(a.yield), a.yield_frequency) / 12), 0);

        const totalIncome = activeIncome + passiveIncome;

        // 2. Debt
        const totalDebtPayments = initialLiabilities.reduce((sum: number, l: any) => sum + (Number(l.monthly_payment) || 0), 0);
        const totalLiabilitiesBalance = initialLiabilities.reduce((sum: number, l: any) => sum + (Number(l.amount) || 0), 0);

        // 3. Surplus
        const surplus = totalIncome - totalDebtPayments - spending;

        // 4. Assets Logic
        const totalAssets = initialAssets.reduce((sum: number, a: any) => sum + (Number(a.monitor_value) || 0), 0);

        // Investable Assets = (Assets - Home) - All Debt
        const nonHomeAssets = initialAssets.filter((a: any) => a.is_home !== true).reduce((sum: number, a: any) => sum + (Number(a.monitor_value) || 0), 0);
        const investableAssets = Math.max(0, nonHomeAssets - totalLiabilitiesBalance);

        return {
            totalIncome,
            activeIncome, // EXPOSED for TimeToFreedom optimization
            totalDebtPayments,
            surplus,

            // Raw Total Assets (Net Worth Component)
            totalAssets,

            // Investable Assets for FI
            investableAssets,

            totalLiquidAssets: initialAssets.filter((a: any) => a.is_liquid === true).reduce((sum: number, a: any) => sum + (Number(a.monitor_value) || 0), 0),

            monthlyContribution: initialAssets.reduce((sum: number, a: any) => sum + (Number(a.contribution_amount) || 0), 0),

            passiveIncome
        };
    }, [initialAssets, initialIncomes, initialLiabilities, spending]);


    // Retirement Compass uses Net Worth or Investable?
    // Usually standard retirement calculators use "Current Savings" which is Investable Assets.
    // If you have a $1M home and $0 cash, you can't retire unless you sell (Downsize).
    // So passing `financials.investableAssets` to Compass is more accurate for "Retirement Safety".
    // I will switch Compass to use Investable Assets too.

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-7xl mx-auto">
            {/* Top Row: Net Worth (2) + Compass (1) */}
            <NetWorthBreakdown />

            <div className="md:col-span-1">
                <RetirementCompass
                    currentSavings={financials.investableAssets}
                    monthlyContribution={financials.surplus}
                    targetAmount={2500000}
                    yearsToRetirement={Math.max(0, retirementAge - initialAge)}
                />
            </div>

            {/* Middle Row: Timeline (2) + Tools (1) */}
            <div className="md:col-span-2">
                <GoalTimeline
                    monthlySurplus={financials.surplus}
                    liquidAssets={financials.totalLiquidAssets}
                    fiDate={fiDate}
                    expenseEvents={expenseEvents}
                    currentAge={initialAge}
                    retirementAge={retirementAge}
                />
            </div>

            <div className="md:col-span-1 flex flex-col gap-6">
                <TimeToFreedom
                    currentSavings={financials.investableAssets}
                    monthlyExpenses={spending}
                    monthlyContribution={financials.surplus}
                    passiveIncome={financials.passiveIncome}
                    inflationRate={inflationRate}
                    expenseEvents={expenseEvents}
                    currentAge={initialAge}
                    monthlyActiveIncome={financials.activeIncome}
                    monthlyDebt={financials.totalDebtPayments}
                    financialGoals={initialGoals || []}
                    onFIDateChange={setFiDate}
                />
                <LifestyleSculptor
                    spending={spending}
                    onSpendingChange={setSpending}
                    inflationRate={inflationRate}
                    onInflationChange={setInflationRate}
                    expenseEvents={expenseEvents}
                    onEventsChange={setExpenseEvents}
                    retirementAge={retirementAge}
                    onRetirementAgeChange={setRetirementAge}
                />
            </div>

            {/* Bottom Row - Full Width Glacier */}
            <div className="md:col-span-3">
                <AssetGlacier
                    assets={initialAssets}
                    incomes={initialIncomes}
                    inflationRate={inflationRate}
                    currentAge={initialAge}
                    retirementAge={retirementAge}
                    monthlyExpenses={spending}
                    monthlyLiabilityPayment={financials.totalDebtPayments}
                    goals={initialGoals}
                />
            </div>

            {/* Future Integrations Container */}
            <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 opacity-50 pointer-events-none grayscale">
                <div className="h-32 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 flex items-center justify-center text-zinc-600 border-dashed">
                    Multi-Lens Viewer (Coming Soon)
                </div>
                <div className="h-32 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 flex items-center justify-center text-zinc-600 border-dashed">
                    Contribution Auto-Tuner
                </div>
                <div className="h-32 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 flex items-center justify-center text-zinc-600 border-dashed">
                    What If Playground
                </div>
                <div className="h-32 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 flex items-center justify-center text-zinc-600 border-dashed">
                    Tax Horizon Map
                </div>
            </div>
        </div>
    );
}
