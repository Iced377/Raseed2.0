
"use client";

import { useMemo, useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { ForecastGraph } from "./ForecastGraph";

// Asset types excluded from capital growth funding
const EXCLUDED_FROM_LIQUIDATION = ['bond', 'real_estate', 'business'];

interface ExpenseEvent {
    age: number;
    monthly_expenses: number;
}

interface Goal {
    id: string;
    title: string;
    target_amount: number;
    deadline_date: string;
    contribution_amount?: number;
}

export interface ForecastRow {
    year: number;
    age: number;
    startAssets: number;
    contribution: number;
    capitalGain: number;
    liquidatableGrowth: number;
    yieldIncome: number;
    yieldPlusLiquidGrowth: number;  // Combined yield + liquidatable growth for graphing
    endAssets: number;
    startLiabilities: number;
    debtPaydown: number;
    endLiabilities: number;
    netWorth: number;
    availableFunds: number;
    yearlyExpenses: number;
    goalsFromLiquid: number;
    goalsFromCashflow: number;
    goalsPaidThisYear: string[];
    activeIncome: number;
    surplus: number;
    fiTarget1: number;  // FI Method 1: Fixed until 69, reduces 1/25 per year from 70
    fiTarget2: number;  // FI Method 2: Sum of 25yr until 69, sum of remaining from 70
}

interface Income {
    amount: number;
    frequency: string;
}

export function ForecastTable({
    initialAssets,
    initialLiabilities = [],
    incomes = [],
    retirementAge,
    currentAge,
    monthlyExpenses = 5000,
    inflationRate = 3.5,
    expenseEvents = [],
    goals = [],
    compactMode = false,
    showGraph = true,
    showTable = true,
    showFilter = true
}: {
    initialAssets: any[],
    initialLiabilities?: any[],
    incomes?: Income[],
    retirementAge: number,
    currentAge: number,
    monthlyExpenses?: number,
    inflationRate?: number,
    expenseEvents?: ExpenseEvent[],
    goals?: Goal[],
    compactMode?: boolean,
    showGraph?: boolean,
    showTable?: boolean,
    showFilter?: boolean
}) {
    const [selectedAssetId, setSelectedAssetId] = useState<string>('all');
    const [selectedFIMethod, setSelectedFIMethod] = useState<'traditional' | 'actual'>('actual');

    // Get current month (1-12)
    const currentMonth = new Date().getMonth() + 1;
    const monthsRemainingThisYear = 12 - currentMonth;
    const partialYearFraction = monthsRemainingThisYear / 12;

    // Filter assets based on selection
    const assetsToSimulate = useMemo(() => {
        if (selectedAssetId === 'all') return initialAssets;
        return initialAssets.filter(a => a.id === selectedAssetId);
    }, [initialAssets, selectedAssetId]);

    // Calculate initial liquid assets pool
    const initialLiquidAssets = useMemo(() => {
        return initialAssets.filter(a => a.is_liquid === true).reduce((sum, a) => sum + (Number(a.monitor_value) || 0), 0);
    }, [initialAssets]);

    // Process goals with funding analysis (similar to GoalTimeline)
    const goalsAnalysis = useMemo(() => {
        const today = new Date();
        const startYear = today.getFullYear();
        let remainingLiquid = initialLiquidAssets;

        // Sort goals by deadline
        const sortedGoals = [...goals].sort((a, b) =>
            new Date(a.deadline_date).getTime() - new Date(b.deadline_date).getTime()
        );

        return sortedGoals.map(goal => {
            const deadline = new Date(goal.deadline_date);
            const deadlineYear = deadline.getFullYear();
            const monthsLeft = Math.max(1, (deadline.getFullYear() - today.getFullYear()) * 12 + (deadline.getMonth() - today.getMonth()));

            let amountNeeded = goal.target_amount;
            let fromLiquid = 0;

            // First: Draw from liquid assets
            if (remainingLiquid > 0) {
                fromLiquid = Math.min(amountNeeded, remainingLiquid);
                amountNeeded -= fromLiquid;
                remainingLiquid -= fromLiquid;
            }

            // Remaining: Monthly contributions
            const monthlyRequired = amountNeeded / monthsLeft;
            const annualRequired = monthlyRequired * 12;

            return {
                ...goal,
                deadlineYear,
                fromLiquid,
                annualCashflowNeeded: annualRequired,
                totalNeeded: goal.target_amount,
                funded: amountNeeded <= 0
            };
        });
    }, [goals, initialLiquidAssets]);

    // Calculate annual active income from income streams (Step 2/5)
    const annualActiveIncome = useMemo(() => {
        let total = 0;
        incomes.forEach(i => {
            let amt = Number(i.amount) || 0;
            const freq = i.frequency || 'monthly';
            if (freq === 'monthly') amt *= 12;
            else if (freq === 'annually') amt *= 1;
            else if (freq === 'quarterly') amt *= 4;
            else if (freq === 'weekly') amt *= 52;
            total += amt;
        });
        return total;
    }, [incomes]);

    // 1. Run Granular Simulation
    const forecastData: ForecastRow[] = useMemo(() => {
        const yearsToProject = Math.max(50, 95 - currentAge);  // Ensure forecast goes until age 95
        const startYear = new Date().getFullYear();

        // Calculate initial totals from filtered assets
        const totalStartAssets = assetsToSimulate.reduce((sum, a) => sum + (Number(a.monitor_value) || 0), 0);
        const totalStartLiabilities = selectedAssetId === 'all'
            ? initialLiabilities.reduce((sum, l) => sum + (Number(l.balance) || 0), 0)
            : 0;

        // Separate liquidatable vs excluded asset values
        const liquidatableAssetValue = assetsToSimulate
            .filter(a => !EXCLUDED_FROM_LIQUIDATION.includes(a.type))
            .reduce((sum, a) => sum + (Number(a.monitor_value) || 0), 0);
        const excludedAssetValue = totalStartAssets - liquidatableAssetValue;

        // Calculate annual contributions from filtered assets (Internal vs External)
        let annualInternalContrib = 0;
        let annualExternalContrib = 0;
        assetsToSimulate.forEach(asset => {
            const internalMonthly = Number(asset.contribution_amount) || 0;
            const externalMonthly = Number(asset.contribution_amount_external) || 0;
            const freq = asset.contribution_frequency || 'monthly';

            let mult = 12;
            if (freq === 'weekly') mult = 52;
            else if (freq === 'quarterly') mult = 4;
            else if (freq === 'annually') mult = 1;

            annualInternalContrib += internalMonthly * mult;
            annualExternalContrib += externalMonthly * mult;
        });
        const annualTotalContrib = annualInternalContrib + annualExternalContrib;

        // Calculate weighted average growth/yield rates from filtered assets
        let weightedGrowth = 0;
        let weightedYield = 0;
        let liquidatableWeightedGrowth = 0;
        let excludedWeightedGrowth = 0;

        assetsToSimulate.forEach(asset => {
            const val = Number(asset.monitor_value) || 0;
            const growth = Number(asset.expected_return) || 0;
            const yieldRate = asset.is_fixed_yield ? 0 : (Number(asset.yield) || 0);
            weightedGrowth += val * growth;
            weightedYield += val * yieldRate;

            if (!EXCLUDED_FROM_LIQUIDATION.includes(asset.type)) {
                liquidatableWeightedGrowth += val * growth;
            } else {
                excludedWeightedGrowth += val * growth;
            }
        });

        const avgGrowthRate = totalStartAssets > 0 ? (weightedGrowth / totalStartAssets) / 100 : 0.07;
        const avgYieldRate = totalStartAssets > 0 ? (weightedYield / totalStartAssets) / 100 : 0.02;
        const liquidatableGrowthRate = liquidatableAssetValue > 0 ? (liquidatableWeightedGrowth / liquidatableAssetValue) / 100 : 0.07;
        const excludedGrowthRate = excludedAssetValue > 0 ? (excludedWeightedGrowth / excludedAssetValue) / 100 : 0;

        // Fixed yield sum (annual) from filtered assets
        const totalFixedYield = assetsToSimulate
            .filter(a => a.is_fixed_yield)
            .reduce((sum, a) => sum + (Number(a.yield) || 0), 0);

        // Calculate annual debt payments (only for portfolio view)
        const annualDebtPayment = selectedAssetId === 'all'
            ? initialLiabilities.reduce((sum, l) => sum + ((Number(l.monthly_payment) || 0) * 12), 0)
            : 0;

        // Track which goals have been paid
        const paidGoalIds = new Set<string>();

        // PRE-CALCULATE: All yearly expenses for FI Method 2 lookups
        const preCalcExpenses: number[] = [];
        let tempAnnualExpenses = monthlyExpenses * 12;
        for (let j = 0; j <= yearsToProject; j++) {
            const tempAge = currentAge + j;
            const tempYearFraction = j === 0 ? partialYearFraction : 1;

            // Check for expense event at this age
            const eventAtTempAge = expenseEvents.find(e => e.age === tempAge);
            if (eventAtTempAge) {
                tempAnnualExpenses = (eventAtTempAge.monthly_expenses || 0) * 12;
            }

            preCalcExpenses.push(tempAnnualExpenses * tempYearFraction);
            tempAnnualExpenses *= (1 + inflationRate / 100);
        }

        // FI Method 1 base: current expenses × 25
        const fiMethod1Base = monthlyExpenses * 12 * 25;

        // Simulate
        let currentLiquidatableAssets = liquidatableAssetValue;
        let currentExcludedAssets = excludedAssetValue;
        let currentLiabilities = totalStartLiabilities;
        let currentAnnualExpenses = monthlyExpenses * 12;
        const rows: ForecastRow[] = [];

        for (let i = 0; i <= yearsToProject; i++) {
            const year = startYear + i;
            const age = currentAge + i;
            const isRetired = age >= retirementAge;

            // Fraction of year to apply (first year is partial)
            const yearFraction = i === 0 ? partialYearFraction : 1;

            const startLiquidatable = currentLiquidatableAssets;
            const startExcluded = currentExcludedAssets;
            const startAssets = startLiquidatable + startExcluded;
            const startLiabilities = currentLiabilities;

            // Asset Growth (prorated for first year)
            const liquidatableGrowth = startLiquidatable * liquidatableGrowthRate * yearFraction;
            const excludedGrowth = startExcluded * excludedGrowthRate * yearFraction;
            const capitalGain = liquidatableGrowth + excludedGrowth;

            // Yield Income (prorated for first year)
            const variableYield = startAssets * avgYieldRate * yearFraction;
            const fixedYield = totalFixedYield * yearFraction;
            const yieldIncome = variableYield + fixedYield;

            // Contributions (prorated, stop at retirement)
            const internalContrib = isRetired ? 0 : annualInternalContrib * yearFraction;
            const externalContrib = isRetired ? 0 : annualExternalContrib * yearFraction;
            const totalContrib = internalContrib + externalContrib;

            // GOALS FUNDING LOGIC
            let goalsFromLiquid = 0;
            let goalsFromCashflow = 0;
            const goalsPaidThisYear: string[] = [];

            if (selectedAssetId === 'all') {
                // Process goals that are due this year or need funding
                goalsAnalysis.forEach(goal => {
                    if (paidGoalIds.has(goal.id)) return; // Already paid

                    if (goal.deadlineYear === year) {
                        // Goal is due this year
                        goalsPaidThisYear.push(goal.title);
                        paidGoalIds.add(goal.id);

                        // Liquid withdrawal happens when goal is DUE (deadline year)
                        goalsFromLiquid += goal.fromLiquid;
                    }

                    // Annual cashflow contribution (from now until goal deadline)
                    // Only if there's an unfunded portion requiring monthly savings
                    if (goal.deadlineYear > year && !isRetired && goal.annualCashflowNeeded > 0) {
                        goalsFromCashflow += goal.annualCashflowNeeded * yearFraction;
                    }
                    // In deadline year, show partial cashflow
                    if (goal.deadlineYear === year && goal.annualCashflowNeeded > 0 && !isRetired) {
                        goalsFromCashflow += goal.annualCashflowNeeded * yearFraction;
                    }
                });
            }

            // Debt Paydown (prorated for first year)
            const debtPaydown = Math.min(currentLiabilities, annualDebtPayment * yearFraction);
            currentLiabilities = Math.max(0, startLiabilities - debtPaydown);

            // Check for expense event at this age (Life Sculptor)
            const eventAtAge = expenseEvents.find(e => e.age === age);
            if (eventAtAge) {
                currentAnnualExpenses = (eventAtAge.monthly_expenses || 0) * 12;
            }

            // Yearly Expenses (inflating each year)
            const yearlyExpenses = currentAnnualExpenses * yearFraction;

            // Active Income (only for portfolio view, stops at retirement)
            const activeIncome = (selectedAssetId === 'all' && !isRetired) ? annualActiveIncome * yearFraction : 0;

            // Surplus Calculation (Cash Left Over)
            // Surplus = (Active Income - Expenses - Internal Contributions)
            // This is the additional cash the user is *not* intentionally contributing but still has left over.
            const surplus = Math.max(0, activeIncome - yearlyExpenses - internalContrib);

            // Total Growth (already calculated above)
            // yieldIncome (already calculated above)

            // End Assets = Start Assets + Growth + Yield + Contributions + Surplus - Goals
            // Corrected Math:
            // 1. All growth stays in the asset.
            // 2. All yield is assumed to be reinvested in the asset.
            // 3. User intentional contributions are added.
            // 4. Any leftover surplus cash is added to assets (assumed invested).
            // 5. If expenses exceed income, assets are drained (handled by negative surplus if we allow it, or separate logic).

            const netCashFlow = activeIncome - yearlyExpenses; // Total savings capacity
            const endAssets = startAssets + capitalGain + yieldIncome + netCashFlow + externalContrib - goalsFromLiquid;

            // Track internal buckets
            currentLiquidatableAssets = startLiquidatable + liquidatableGrowth + yieldIncome + netCashFlow + externalContrib - goalsFromLiquid;
            currentExcludedAssets = startExcluded + excludedGrowth;

            // Available Funds = Liquidatable assets + yield
            const availableFunds = currentLiquidatableAssets + yieldIncome;

            // FI Target Method 1: Fixed until 69, reduces 1/25 per year from 70
            let fiTarget1 = fiMethod1Base;
            if (age >= 70) {
                const yearsOver70 = age - 69;
                const remainingYears = Math.max(0, 25 - yearsOver70);
                fiTarget1 = (fiMethod1Base / 25) * remainingYears;
            }

            // FI Target Method 2: Sum of 25yr until 69, sum of remaining from 70
            let fiTarget2 = 0;
            if (age < 70) {
                // Sum of next 25 years of expenses
                for (let k = i; k < Math.min(i + 25, preCalcExpenses.length); k++) {
                    fiTarget2 += preCalcExpenses[k];
                }
            } else {
                // Sum of ALL remaining expenses
                for (let k = i; k < preCalcExpenses.length; k++) {
                    fiTarget2 += preCalcExpenses[k];
                }
            }

            rows.push({
                year,
                age,
                startAssets,
                contribution: totalContrib,
                capitalGain,
                liquidatableGrowth,
                yieldIncome,
                yieldPlusLiquidGrowth: yieldIncome + liquidatableGrowth,  // Combined for graphing
                endAssets,
                startLiabilities,
                debtPaydown,
                endLiabilities: currentLiabilities,
                netWorth: endAssets - currentLiabilities,
                availableFunds,
                yearlyExpenses,
                goalsFromLiquid,
                goalsFromCashflow,
                goalsPaidThisYear,
                activeIncome,
                surplus,
                fiTarget1,
                fiTarget2
            });

            // Inflate expenses for next year
            currentAnnualExpenses *= (1 + inflationRate / 100);
        }

        return rows;
    }, [assetsToSimulate, initialLiabilities, currentAge, retirementAge, partialYearFraction, monthlyExpenses, inflationRate, expenseEvents, selectedAssetId, goalsAnalysis]);

    const currency = (val: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val);

    const hasLiabilities = initialLiabilities.length > 0 && selectedAssetId === 'all';
    const hasGoals = goals.length > 0 && selectedAssetId === 'all';

    // FI Number Calculations
    const currentAnnualExpenses = monthlyExpenses * 12;

    // Method 1: Traditional 4% Rule (using current expenses)
    const fiNumber4Percent = currentAnnualExpenses * 25;

    // Method 2: Actual Forecast (sum of next 25 years of inflated expenses)
    // This captures inflation AND expense changes from Life Sculptor
    const next25YearsExpenses = forecastData.slice(0, 25);
    const fiNumberActual = next25YearsExpenses.reduce((sum, row) => sum + row.yearlyExpenses, 0);
    const avgExpenseNext25 = fiNumberActual / 25;

    // MILESTONE CALCULATIONS based on selected FI method
    // Skip the first row (current partial year) for milestone calculations
    const futureYearsData = forecastData.slice(1);
    const getFITarget = (row: ForecastRow) => selectedFIMethod === 'traditional' ? row.fiTarget1 : row.fiTarget2;

    // Milestone 1: Net Worth >= FI Target (Total net worth can cover expenses)
    const milestone1Row = futureYearsData.find(row => row.netWorth >= getFITarget(row));

    // Milestone 2: Available >= FI Target (Sustainable FI - liquid assets cover FI)
    const milestone2Row = futureYearsData.find(row => row.availableFunds >= getFITarget(row));

    // Milestone 3: Yield + Liq Growth >= Expenses + Goals (Investments cover lifestyle)
    const milestone3Row = futureYearsData.find(row => {
        const investmentIncome = row.yieldIncome + row.liquidatableGrowth;
        const lifeStyleCosts = row.yearlyExpenses + row.goalsFromCashflow;
        return investmentIncome >= lifeStyleCosts;
    });

    return (
        <Card className="bg-zinc-950 border-zinc-800">
            <CardHeader>
                <div className="flex items-center justify-between">
                    <div>
                        <CardTitle>Wealth Forecast</CardTitle>
                        <p className="text-xs text-zinc-500 mt-1">
                            Starting from month {currentMonth} of {new Date().getFullYear()} ({monthsRemainingThisYear} months remaining this year)
                        </p>
                    </div>
                    {showFilter && (
                        <div className="flex items-center gap-2">
                            <select
                                className="bg-zinc-900 border border-zinc-700 text-xs rounded px-2 py-1 text-zinc-300 outline-none focus:border-emerald-500"
                                value={selectedAssetId}
                                onChange={(e) => setSelectedAssetId(e.target.value)}
                            >
                                <option value="all">📊 Entire Portfolio</option>
                                <optgroup label="Individual Assets">
                                    {initialAssets.map(a => (
                                        <option key={a.id} value={a.id}>🔹 {a.name}</option>
                                    ))}
                                </optgroup>
                            </select>
                        </div>
                    )}
                </div>
            </CardHeader>
            <CardContent>
                {/* Forecast Graph Carousel - Only in portfolio view */}
                {showGraph && selectedAssetId === 'all' && (
                    <div className="mb-10">
                        <ForecastGraph
                            forecastData={forecastData}
                            retirementAge={retirementAge}
                            milestone1Age={milestone1Row?.age ?? null}
                            milestone2Age={milestone2Row?.age ?? null}
                            milestone3Age={milestone3Row?.age ?? null}
                            selectedFIMethod={selectedFIMethod}
                            onFIMethodChange={setSelectedFIMethod}
                        />
                    </div>
                )}

                {showTable && (
                    <div className="rounded-md border border-zinc-800 overflow-x-auto max-h-[600px] overflow-y-auto">
                        <Table>
                            <TableHeader className="bg-zinc-900/50 sticky top-0 z-10">
                                <TableRow className="border-zinc-800 hover:bg-transparent">
                                    <TableHead className="text-zinc-400 w-[80px]">Year</TableHead>
                                    <TableHead className="text-zinc-400 w-[60px]">Age</TableHead>
                                    <TableHead className="text-zinc-400 text-right">Assets (Start)</TableHead>
                                    <TableHead className="text-emerald-400 text-right">+ Contrib</TableHead>
                                    <TableHead className="text-blue-400 text-right">+ Growth</TableHead>
                                    <TableHead className="text-cyan-400 text-right">Liq. Growth</TableHead>
                                    <TableHead className="text-yellow-400 text-right">+ Yield</TableHead>
                                    {hasGoals && (
                                        <>
                                            <TableHead className="text-pink-400 text-right">Goals (Liq)</TableHead>
                                            <TableHead className="text-amber-400 text-right">Goals (CF)</TableHead>
                                        </>
                                    )}
                                    <TableHead className="text-zinc-300 text-right font-semibold">Assets (End)</TableHead>
                                    {hasLiabilities && (
                                        <>
                                            <TableHead className="text-red-400 text-right">Liabilities</TableHead>
                                            <TableHead className="text-red-300 text-right">- Paydown</TableHead>
                                        </>
                                    )}
                                    <TableHead className="text-white text-right font-bold bg-emerald-500/10">Net Worth</TableHead>
                                    {selectedAssetId === 'all' && (
                                        <>
                                            <TableHead className="text-teal-400 text-right">Active Inc</TableHead>
                                            <TableHead className="text-lime-400 text-right font-semibold">Surplus</TableHead>
                                        </>
                                    )}
                                    <TableHead className="text-purple-400 text-right">Available</TableHead>
                                    <TableHead className="text-orange-400 text-right">Expenses</TableHead>
                                    {selectedAssetId === 'all' && (
                                        <>
                                            <TableHead className="text-sky-400 text-right">FI Target 1</TableHead>
                                            <TableHead className="text-indigo-400 text-right">FI Target 2</TableHead>
                                        </>
                                    )}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {forecastData.map((row, idx) => (
                                    <TableRow
                                        key={row.year}
                                        className={cn(
                                            "border-zinc-800 hover:bg-zinc-900/30 transition-colors group",
                                            idx === 0 && "bg-zinc-900/20",
                                            row.age === retirementAge && "bg-amber-500/5 border-amber-500/20",
                                            row.goalsPaidThisYear.length > 0 && "bg-pink-500/5"
                                        )}
                                    >
                                        <TableCell className="font-mono text-zinc-500">
                                            {row.year}
                                            {idx === 0 && <span className="text-xs text-amber-500 ml-1">(partial)</span>}
                                            {row.goalsPaidThisYear.length > 0 && (
                                                <span className="text-xs text-pink-400 ml-1" title={row.goalsPaidThisYear.join(', ')}>🎯</span>
                                            )}
                                        </TableCell>
                                        <TableCell className={cn("text-zinc-500", row.age === retirementAge && "text-amber-400 font-bold")}>
                                            {row.age}
                                            {row.age === retirementAge && <span className="text-xs ml-1">🎉</span>}
                                        </TableCell>
                                        <TableCell className="text-right text-zinc-400 font-mono text-xs">{currency(row.startAssets)}</TableCell>
                                        <TableCell className="text-right text-emerald-500/70 font-mono text-xs">
                                            {row.contribution > 0 ? `+${currency(row.contribution)}` : '-'}
                                        </TableCell>
                                        <TableCell className="text-right text-blue-500/70 font-mono text-xs">
                                            +{currency(row.capitalGain)}
                                        </TableCell>
                                        <TableCell className="text-right text-cyan-500/70 font-mono text-xs">
                                            {currency(row.liquidatableGrowth)}
                                        </TableCell>
                                        <TableCell className="text-right text-yellow-500/70 font-mono text-xs">
                                            {currency(row.yieldIncome)}
                                        </TableCell>
                                        {hasGoals && (
                                            <>
                                                <TableCell className="text-right text-pink-500/70 font-mono text-xs">
                                                    {row.goalsFromLiquid > 0 ? `-${currency(row.goalsFromLiquid)}` : '-'}
                                                </TableCell>
                                                <TableCell className="text-right text-amber-500/70 font-mono text-xs">
                                                    {row.goalsFromCashflow > 0 ? currency(row.goalsFromCashflow) : '-'}
                                                </TableCell>
                                            </>
                                        )}
                                        <TableCell className="text-right text-zinc-300 font-mono text-xs font-semibold">
                                            {currency(row.endAssets)}
                                        </TableCell>
                                        {hasLiabilities && (
                                            <>
                                                <TableCell className="text-right text-red-500/70 font-mono text-xs">
                                                    {row.startLiabilities > 0 ? `-${currency(row.startLiabilities)}` : '-'}
                                                </TableCell>
                                                <TableCell className="text-right text-red-300/70 font-mono text-xs">
                                                    {row.debtPaydown > 0 ? `-${currency(row.debtPaydown)}` : '-'}
                                                </TableCell>
                                            </>
                                        )}
                                        <TableCell className="text-right text-white font-mono text-xs font-bold bg-emerald-500/5">
                                            {currency(row.netWorth)}
                                        </TableCell>
                                        {selectedAssetId === 'all' && (
                                            <>
                                                <TableCell className="text-right text-teal-500/70 font-mono text-xs">
                                                    {row.activeIncome > 0 ? currency(row.activeIncome) : '-'}
                                                </TableCell>
                                                <TableCell className={cn(
                                                    "text-right font-mono text-xs font-semibold",
                                                    row.surplus >= 0 ? "text-lime-500" : "text-red-500"
                                                )}>
                                                    {row.surplus >= 0 ? `+${currency(row.surplus)}` : currency(row.surplus)}
                                                </TableCell>
                                            </>
                                        )}
                                        <TableCell className="text-right text-purple-500/70 font-mono text-xs">
                                            {currency(row.availableFunds)}
                                        </TableCell>
                                        <TableCell className="text-right text-orange-500/70 font-mono text-xs">
                                            {currency(row.yearlyExpenses)}
                                        </TableCell>
                                        {selectedAssetId === 'all' && (
                                            <>
                                                <TableCell className="text-right text-sky-500/70 font-mono text-xs">
                                                    {currency(row.fiTarget1)}
                                                </TableCell>
                                                <TableCell className="text-right text-indigo-500/70 font-mono text-xs">
                                                    {currency(row.fiTarget2)}
                                                </TableCell>
                                            </>
                                        )}
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                )}

            </CardContent>
        </Card>
    );
}
