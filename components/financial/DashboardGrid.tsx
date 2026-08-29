"use client";

import { useState, useMemo } from "react";
import { calculateYieldAmount } from "@/lib/financial-math";
import { LifestyleSculptor } from "@/components/financial/LifestyleSculptor";
import { NetWorthBreakdown } from "@/components/financial/NetWorthBreakdown";
import { GoalTimeline } from "@/components/financial/GoalTimeline";
import { AssetsLiabilities } from "@/components/financial/AssetsLiabilities";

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

export function DashboardGrid({
    initialAssets,
    initialIncomes,
    initialLiabilities,
    serverGlacierData,
    initialInflationRate,
    initialExpenseEvents,
    initialAge,
    initialGoals,
    initialRetirementAge
}: any) {
    const [spending, setSpending] = useState(5000);
    const [inflationRate, setInflationRate] = useState(initialInflationRate);
    const [expenseEvents, setExpenseEvents] = useState(initialExpenseEvents);
    const [fiDate, setFiDate] = useState<Date | null>(null);
    const [retirementAge, setRetirementAge] = useState(initialRetirementAge || 65);

    // Calculate Financials on the fly
    const financials = useMemo(() => {
        // 1. Income
        const activeIncome = initialIncomes.reduce((sum: number, i: any) => sum + getMonthlyVal(Number(i.amount), i.frequency), 0);

        // Passive Yield from Assets
        const eligibleAssetsForYield = initialAssets.filter((a: any) => a.type !== 'retirement');

        const passiveIncome = eligibleAssetsForYield.reduce((sum: number, a: any) => {
            const val = Number(a.monitor_value) || 0;
            const yieldRaw = Number(a.yield || a.yield_rate) || 0; // Handle both field names
            const freq = a.yield_frequency || 'annually';

            if (a.is_fixed_yield) {
                let monthlyAmt = 0;
                switch (freq) {
                    case 'monthly': monthlyAmt = yieldRaw; break;
                    case 'quarterly': monthlyAmt = yieldRaw / 3; break;
                    case 'annually': monthlyAmt = yieldRaw / 12; break;
                    default: monthlyAmt = yieldRaw / 12;
                }
                return sum + monthlyAmt;
            } else {
                return sum + (calculateYieldAmount(val, yieldRaw, freq) / 12);
            }
        }, 0);

        const totalIncome = activeIncome + passiveIncome;

        // 2. Debt
        const totalDebtPayments = initialLiabilities.reduce((sum: number, l: any) => sum + (Number(l.monthly_payment) || 0), 0);
        const totalLiabilitiesBalance = initialLiabilities.reduce((sum: number, l: any) => sum + (Number(l.balance || l.amount) || 0), 0);

        // 3. Surplus
        const surplus = totalIncome - totalDebtPayments - spending;

        // 4. Assets Logic
        const totalAssets = initialAssets.reduce((sum: number, a: any) => sum + (Number(a.monitor_value) || 0), 0);
        const nonHomeAssets = initialAssets.filter((a: any) => a.is_home !== true).reduce((sum: number, a: any) => sum + (Number(a.monitor_value) || 0), 0);
        const investableAssets = Math.max(0, nonHomeAssets - totalLiabilitiesBalance);

        return {
            totalIncome,
            activeIncome,
            totalDebtPayments,
            surplus,
            totalAssets,
            investableAssets,
            totalLiquidAssets: initialAssets.filter((a: any) => a.is_liquid === true || a.type === 'cash').reduce((sum: number, a: any) => sum + (Number(a.monitor_value) || 0), 0),
            monthlyContribution: initialAssets.reduce((sum: number, a: any) => sum + (Number(a.contribution_amount) || 0), 0),
            passiveIncome
        };
    }, [initialAssets, initialIncomes, initialLiabilities, spending]);


    return (
        <div className="flex flex-col gap-6 max-w-7xl mx-auto w-full h-[calc(100vh-120px)]">
            {/* Row 1: Financial Timeline */}
            <div className="w-full">
                <GoalTimeline
                    monthlySurplus={financials.surplus}
                    liquidAssets={financials.totalLiquidAssets}
                    fiDate={fiDate}
                    expenseEvents={expenseEvents}
                    currentAge={initialAge}
                    retirementAge={retirementAge}
                    initialGoals={initialGoals}
                />
            </div>

            {/* Row 2: Net Worth + Assets & Liabilities */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1">
                <div>
                    <NetWorthBreakdown
                        initialAssets={initialAssets}
                        initialLiabilities={initialLiabilities}
                    />
                </div>
                <div>
                    <AssetsLiabilities
                        initialAssets={initialAssets}
                        initialLiabilities={initialLiabilities}
                    />
                </div>
            </div>
        </div>
    );
}
