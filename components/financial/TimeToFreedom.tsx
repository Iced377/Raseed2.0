"use client";

import { useState, useMemo, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { motion } from "framer-motion";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Info, Calendar } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { calculateProjection, ProjectionPoint } from "@/lib/projection-engine";

interface Props {
    currentSavings: number; // For compatibility, though we prefer 'assets'
    monthlyExpenses: number;
    monthlyContribution: number; // Ignored in favor of calculated active income
    monthlyActiveIncome?: number;
    monthlyDebt?: number; // Added
    passiveIncome?: number; // Added
    currentAge?: number;
    inflationRate?: number;
    assets?: any[];
    incomes?: any[];
    financialGoals?: any[]; // Added
    expenseEvents?: any[]; // Added
    onFIDateChange?: (date: Date | null) => void;
}

type Strategy = "sustainable" | "drawdown";

export function TimeToFreedom({
    currentSavings,
    monthlyExpenses,
    monthlyDebt = 0,
    currentAge = 30,
    inflationRate = 3.5,
    monthlyActiveIncome = 0,
    assets = [],
    incomes = [],
    financialGoals = [],
    expenseEvents = [], // Added
    onFIDateChange
}: Props) {
    const [strategy, setStrategy] = useState<Strategy>("sustainable");
    const [includeGoals, setIncludeGoals] = useState(false);

    // Derived Data for Engine
    const totalLiquidAssets = useMemo(() => assets.filter(a => a.is_liquid).reduce((sum, a) => sum + (Number(a.monitor_value) || 0), 0) || currentSavings, [assets, currentSavings]);
    const totalInvestedAssets = useMemo(() => assets.reduce((sum, a) => sum + (Number(a.monitor_value) || 0), 0) || currentSavings, [assets, currentSavings]);

    const calculatedActiveIncome = useMemo(() => {
        if (monthlyActiveIncome > 0) return monthlyActiveIncome;
        let total = 0;
        incomes.forEach(i => {
            let amt = Number(i.amount) || 0;
            if (['quarterly', 'annually'].includes(i.frequency)) {
                if (i.frequency === 'quarterly') amt = amt / 3;
                if (i.frequency === 'annually') amt = amt / 12;
            }
            total += amt;
        });
        return total;
    }, [monthlyActiveIncome, incomes]);

    const result = useMemo(() => {
        const data = calculateProjection({
            currentAge,
            retirementAge: 100,
            lifeExpectancy: 95,
            currentLiquidAssets: totalLiquidAssets,
            totalInvestedAssets: totalInvestedAssets,
            monthlyActiveIncome: calculatedActiveIncome,
            monthlyExpenses,
            monthlyLiabilityPayment: monthlyDebt, // Passed
            inflationRate,
            incomeGrowthRate: 2.0,
            assets,
            goals: [...financialGoals, ...expenseEvents], // Merged
            scenario: 'baseline',
            strategy
        });

        // Find Crossover
        for (const point of data) {
            const { totalWealth, sustainableYield, annualExpenses, age } = point;

            let isFree = false;
            let target = 0;

            if (strategy === 'sustainable') {
                // Free when Yield covers Expenses
                isFree = sustainableYield >= annualExpenses;
                target = (annualExpenses / 0.04); // Rough target display
            } else {
                // Drawdown: Free when Wealth covers Remaining Life
                const yearsToLive = 95 - age;
                if (yearsToLive <= 0) {
                    isFree = true;
                } else {
                    // Simple annuity or linear drain?
                    // Engine uses detailed logic. Let's use simple PV formula here to approximate match.
                    // Or just check if wealth > yearsToLive * annualExpenses? (Zero growth assumption safe side)
                    // A bit too conservative.
                    // Let's use 4% real return annuity factor.
                    const realRate = 0.04;
                    const annuityFactor = (1 - Math.pow(1 + realRate, -yearsToLive)) / realRate;
                    target = annualExpenses * annuityFactor;
                    isFree = totalWealth >= target;
                }
            }

            if (isFree) {
                const yearsPassed = point.year - new Date().getFullYear();
                const totalMonths = yearsPassed * 12; // Approximation, precision is Year level now
                return {
                    years: yearsPassed,
                    months: 0,
                    reached: true,
                    target,
                    totalMonths
                };
            }
        }

        return { years: 99, months: 0, reached: false, target: 0, totalMonths: 999 };

    }, [currentAge, totalLiquidAssets, totalInvestedAssets, calculatedActiveIncome, monthlyExpenses, inflationRate, assets, strategy]);

    // Broadcast FI Date
    useEffect(() => {
        if (!onFIDateChange) return;
        if (result.reached) {
            const today = new Date();
            const futureDate = new Date(today.getFullYear() + result.years, today.getMonth(), today.getDate());
            onFIDateChange(futureDate);
        } else {
            onFIDateChange(null);
        }
    }, [result.reached, result.years, onFIDateChange]);

    const formatYears = result.years > 99 ? ">99" : result.years;
    const currency = (val: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val);

    return (
        <Card className="border-none bg-zinc-900/50 backdrop-blur-xl h-full flex flex-col">
            <CardHeader className="pb-2">
                <CardTitle className="text-zinc-400 font-medium text-sm flex items-center justify-between">
                    Time to Freedom
                    <div className="flex items-center gap-2">
                        <span className="text-[10px] uppercase tracking-wider text-zinc-600 font-bold">{strategy}</span>
                        <Info className="h-4 w-4 text-zinc-600" />
                    </div>
                </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center justify-center py-4 flex-1">

                <Tabs value={strategy} onValueChange={(v) => setStrategy(v as Strategy)} className="w-full mb-6">
                    <TabsList className="grid w-full grid-cols-2 bg-zinc-950/50">
                        <TabsTrigger value="sustainable" className="text-xs">Sustainable</TabsTrigger>
                        <TabsTrigger value="drawdown" className="text-xs">Drawdown</TabsTrigger>
                    </TabsList>
                </Tabs>

                <TooltipProvider>
                    <Tooltip delayDuration={0}>
                        <TooltipTrigger asChild>
                            <motion.div
                                key={strategy}
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="relative cursor-help text-center"
                            >
                                <div className={`absolute inset-0 blur-xl rounded-full ${result.reached ? 'bg-green-500/20' : 'bg-red-500/10'}`} />

                                {result.reached && result.years <= 0 ? (
                                    <h2 className="text-3xl font-bold text-green-400 relative z-10 flex items-center justify-center gap-2">
                                        FREEDOM! 🚀
                                    </h2>
                                ) : (
                                    <h2 className="text-4xl font-bold bg-gradient-to-r from-green-400 to-green-600 bg-clip-text text-transparent relative z-10">
                                        {formatYears}<span className="text-xl text-zinc-500 font-normal">y</span>
                                    </h2>
                                )}
                                <p className="text-zinc-500 text-xs mt-1">until financial independence</p>
                            </motion.div>
                        </TooltipTrigger>
                        <TooltipContent side="bottom" className="bg-zinc-950 border-zinc-800 p-4 w-72">
                            <div className="space-y-3">
                                <h4 className="font-semibold text-white text-xs uppercase tracking-wider">
                                    {strategy === 'sustainable' ? "Perpetual Growth Model" : "Capital Drawdown Model"}
                                </h4>
                                <div className="space-y-1 text-xs">
                                    <div className="flex justify-between text-zinc-400">
                                        <span>Target Wealth:</span>
                                        <span className="text-white font-mono">{currency(result.target || 0)}</span>
                                    </div>
                                    <div className="flex justify-between text-zinc-400">
                                        <span>Current Wealth:</span>
                                        <span className="text-emerald-400 font-mono">{currency(totalInvestedAssets)}</span>
                                    </div>
                                    <div className="flex justify-between text-zinc-400">
                                        <span>Monthly Expenses:</span>
                                        <span className="text-red-400 font-mono">-{currency(monthlyExpenses)}</span>
                                    </div>
                                    <div className="h-px bg-zinc-800 my-2" />
                                    <div className="text-[10px] text-zinc-500">
                                        {strategy === 'sustainable'
                                            ? "You are free when your Asset Yield > Annual Expenses. Principal is never touched."
                                            : "You are free when your Total Wealth > Remaining Life Expenses. Principal is consumed."}
                                    </div>
                                </div>
                            </div>
                        </TooltipContent>
                    </Tooltip>
                </TooltipProvider>

                <div className="flex items-center gap-2 mt-6 bg-zinc-950/50 px-3 py-1.5 rounded-full border border-zinc-800/50">
                    <Calendar className="h-3 w-3 text-zinc-500" />
                    <span className="text-xs text-zinc-400">
                        {result.reached
                            ? new Date(new Date().getFullYear() + result.years, 0, 1).getFullYear()
                            : "Never"}
                    </span>
                </div>
            </CardContent>
        </Card>
    )
}
