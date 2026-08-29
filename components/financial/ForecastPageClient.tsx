"use client";

import { useState } from "react";
import { ForecastTable } from "./ForecastTable";
import { LifestyleSculptor } from "./LifestyleSculptor";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

interface ForecastPageClientProps {
    assets: any[];
    liabilities: any[];
    incomes: any[];
    goals: any[];
    profile: any;
    expenseEvents: any[];
    currentAge: number;
    liquidAssets: number;
}

// Helper function for monthly calculation
const getMonthlyVal = (amount: number, freq: string) => {
    const safeAmount = isNaN(amount) ? 0 : amount;
    switch (freq?.toLowerCase()) {
        case 'weekly': return safeAmount * 52 / 12;
        case 'monthly': return safeAmount;
        case 'quarterly': return safeAmount * 4 / 12;
        case 'annually': return safeAmount / 12;
        case 'variable': return safeAmount / 12; // Variable is input as Annual
        default: return safeAmount;
    }
};

export function ForecastPageClient({
    assets,
    liabilities,
    incomes,
    goals,
    profile,
    expenseEvents: initialExpenseEvents,
    currentAge,
    liquidAssets
}: ForecastPageClientProps) {
    // State for LifestyleSculptor - synced with ForecastTable
    const [spending, setSpending] = useState(profile?.monthly_expenses || 5000);
    const [inflationRate, setInflationRate] = useState(profile?.inflation_rate || 3.5);
    const [expenseEvents, setExpenseEvents] = useState(initialExpenseEvents);
    const [retirementAge, setRetirementAge] = useState(profile?.retirement_age || 65);
    const [selectedFIMethod, setSelectedFIMethod] = useState<'traditional' | 'actual'>('actual');

    // Calculate monthly surplus for LifestyleSculptor
    const monthlySurplus = assets.reduce((sum: number, a: any) => sum + (Number(a.contribution_amount) || 0), 0);

    // Calculate active income
    const activeIncome = incomes.reduce((sum: number, i: any) => sum + getMonthlyVal(Number(i.amount), i.frequency), 0);

    return (
        <div className="h-screen bg-black text-foreground p-4 overflow-hidden">
            <div className="max-w-7xl mx-auto h-full flex flex-col gap-4">
                {/* Header */}
                <div className="flex items-center gap-4 shrink-0">
                    <Link href="/" className="p-2 rounded-full bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 transition-colors">
                        <ArrowLeft className="h-4 w-4 text-zinc-400" />
                    </Link>
                    <div>
                        <h1 className="text-xl font-bold text-white">Wealth Forecast</h1>
                        <p className="text-zinc-500 text-xs">Year-by-year projection with life events</p>
                    </div>
                </div>

                {/* Main Content - 2 Column Layout */}
                <div className="flex gap-4 flex-1 min-h-0">
                    {/* Left Column: Graph + LifestyleSculptor (wider) */}
                    <div className="flex-1 flex flex-col gap-4 min-w-0 overflow-y-auto">
                        {/* Forecast Graph Only */}
                        <div className="shrink-0">
                            <ForecastTable
                                initialAssets={assets}
                                initialLiabilities={liabilities}
                                incomes={incomes}
                                retirementAge={retirementAge}
                                currentAge={currentAge}
                                monthlyExpenses={spending}
                                inflationRate={inflationRate}
                                expenseEvents={expenseEvents}
                                goals={goals}
                                compactMode={true}
                                showGraph={true}
                                showTable={false}
                                showFilter={false}
                            />
                        </div>

                        {/* Life Sculptor - Below Graph */}
                        <div className="shrink-0">
                            <LifestyleSculptor
                                spending={spending}
                                onSpendingChange={setSpending}
                                inflationRate={inflationRate}
                                onInflationChange={setInflationRate}
                                expenseEvents={expenseEvents}
                                onEventsChange={setExpenseEvents}
                                retirementAge={retirementAge}
                                onRetirementAgeChange={setRetirementAge}
                                liquidAssets={liquidAssets}
                                monthlySurplus={monthlySurplus}
                                initialGoals={goals}
                                compactMode={true}
                                initialAssets={assets}
                                monthlyActiveIncome={activeIncome}
                            />
                        </div>
                    </div>

                    {/* Right Column: Table Only (narrower) */}
                    <div className="w-[450px] shrink-0 overflow-y-auto">
                        <ForecastTable
                            initialAssets={assets}
                            initialLiabilities={liabilities}
                            incomes={incomes}
                            retirementAge={retirementAge}
                            currentAge={currentAge}
                            monthlyExpenses={spending}
                            inflationRate={inflationRate}
                            expenseEvents={expenseEvents}
                            goals={goals}
                            compactMode={true}
                            showGraph={false}
                            showTable={true}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}
