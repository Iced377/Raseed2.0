"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, Calendar } from "lucide-react";
import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    ReferenceLine,
    Legend
} from "recharts";

interface TaxProjectionChartProps {
    currentAge: number;
    retirementAge: number;
    annualActiveIncome: number;
    annualPassiveIncome: number;
    jurisdiction: string;
    residencyStatus: string;
    incomeGrowthRate?: number;
    inflationRate?: number;
}

// Tax calculation helper (simplified - reuses logic from TaxPageClient)
const calculateTaxForYear = (
    jurisdiction: string,
    residencyStatus: string,
    activeIncome: number,
    passiveIncome: number
) => {
    const totalIncome = activeIncome + passiveIncome;

    if (jurisdiction === 'BH') {
        if (residencyStatus === 'local') {
            const sioCap = 4000 * 12;
            const cappedIncome = Math.min(activeIncome, sioCap);
            return cappedIncome * 0.07;
        }
        return 0;
    }

    if (jurisdiction === 'UK') {
        const personalAllowance = 12570;
        const taperThreshold = 100000;

        let effectivePA = personalAllowance;
        if (totalIncome > taperThreshold) {
            const reduction = (totalIncome - taperThreshold) / 2;
            effectivePA = Math.max(0, personalAllowance - reduction);
        }

        const taxableIncome = Math.max(0, totalIncome - effectivePA);
        let tax = 0;
        let remaining = taxableIncome;

        // Basic 20%
        const basic = Math.min(remaining, 37700);
        tax += basic * 0.20;
        remaining -= basic;

        // Higher 40%
        const higher = Math.min(remaining, 125140 - 37700);
        tax += higher * 0.40;
        remaining -= higher;

        // Additional 45%
        tax += remaining * 0.45;

        // NI
        const niThreshold = 12570;
        const niUpper = 50270;
        let ni = 0;
        if (activeIncome > niThreshold) {
            const niableLower = Math.min(activeIncome - niThreshold, niUpper - niThreshold);
            const niableUpper = Math.max(0, activeIncome - niUpper);
            ni = (niableLower * 0.12) + (niableUpper * 0.02);
        }

        return tax + ni;
    }

    if (jurisdiction === 'US') {
        const standardDeduction = 14600;
        const taxableIncome = Math.max(0, totalIncome - standardDeduction);
        let tax = 0;
        let remaining = taxableIncome;

        const brackets = [
            { limit: 11600, rate: 0.10 },
            { limit: 47150, rate: 0.12 },
            { limit: 100525, rate: 0.22 },
            { limit: 191950, rate: 0.24 },
            { limit: 243725, rate: 0.32 },
            { limit: 609350, rate: 0.35 },
            { limit: Infinity, rate: 0.37 },
        ];

        let prevLimit = 0;
        for (const bracket of brackets) {
            const bandWidth = bracket.limit - prevLimit;
            const incomeInBand = Math.min(remaining, bandWidth);
            tax += incomeInBand * bracket.rate;
            remaining -= incomeInBand;
            prevLimit = bracket.limit;
            if (remaining <= 0) break;
        }

        // FICA
        const ssMax = 168600;
        const ssIncome = Math.min(activeIncome, ssMax);
        const fica = (ssIncome * 0.062) + (activeIncome * 0.0145);

        return tax + fica;
    }

    return 0;
};

export function TaxProjectionChart({
    currentAge,
    retirementAge,
    annualActiveIncome,
    annualPassiveIncome,
    jurisdiction,
    residencyStatus,
    incomeGrowthRate = 3,
    inflationRate = 3.5
}: TaxProjectionChartProps) {
    // Type for projection data
    interface ProjectionDataPoint {
        age: number;
        year: number;
        grossIncome: number;
        tax: number;
        netIncome: number;
        cumulativeTax: number;
        effectiveRate: number;
    }

    // Generate projection data
    const projectionData: ProjectionDataPoint[] = [];
    let cumulativeTax = 0;
    let currentActiveIncome = annualActiveIncome;
    let currentPassiveIncome = annualPassiveIncome;
    const currentYear = new Date().getFullYear();

    for (let age = currentAge; age <= retirementAge; age++) {
        const year = currentYear + (age - currentAge);
        const isRetired = age >= retirementAge;

        // After retirement, active income drops to 0
        const activeIncome = isRetired ? 0 : currentActiveIncome;
        const passiveIncome = currentPassiveIncome;
        const grossIncome = activeIncome + passiveIncome;

        const taxThisYear = calculateTaxForYear(
            jurisdiction,
            residencyStatus,
            activeIncome,
            passiveIncome
        );

        cumulativeTax += taxThisYear;

        projectionData.push({
            age,
            year,
            grossIncome: Math.round(grossIncome),
            tax: Math.round(taxThisYear),
            netIncome: Math.round(grossIncome - taxThisYear),
            cumulativeTax: Math.round(cumulativeTax),
            effectiveRate: grossIncome > 0 ? (taxThisYear / grossIncome) * 100 : 0
        });

        // Grow income for next year
        if (!isRetired) {
            currentActiveIncome *= (1 + incomeGrowthRate / 100);
        }
        currentPassiveIncome *= (1 + inflationRate / 100); // Passive income roughly tracks inflation
    }

    const currency = (val: number) =>
        new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val);

    const currencyK = (val: number) => {
        if (val >= 1000000) return `$${(val / 1000000).toFixed(1)}M`;
        if (val >= 1000) return `$${(val / 1000).toFixed(0)}K`;
        return `$${val.toFixed(0)}`;
    };

    const CustomTooltip = ({ active, payload, label }: any) => {
        if (!active || !payload?.length) return null;

        const data = projectionData.find(d => d.age === label);
        if (!data) return null;

        return (
            <div className="bg-zinc-900/95 border border-zinc-700 p-3 rounded-lg shadow-xl text-xs">
                <div className="font-bold text-zinc-200 mb-2">Age {label} ({data.year})</div>
                <div className="space-y-1">
                    <div className="flex justify-between gap-4">
                        <span className="text-emerald-400">Gross Income:</span>
                        <span className="font-mono text-white">{currency(data.grossIncome)}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                        <span className="text-red-400">Tax:</span>
                        <span className="font-mono text-white">-{currency(data.tax)}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                        <span className="text-blue-400">Net Income:</span>
                        <span className="font-mono text-white">{currency(data.netIncome)}</span>
                    </div>
                    <div className="border-t border-zinc-700 pt-1 mt-2">
                        <div className="flex justify-between gap-4">
                            <span className="text-amber-400">Effective Rate:</span>
                            <span className="font-mono text-white">{data.effectiveRate.toFixed(1)}%</span>
                        </div>
                        <div className="flex justify-between gap-4">
                            <span className="text-zinc-400">Cumulative Tax:</span>
                            <span className="font-mono text-zinc-300">{currency(data.cumulativeTax)}</span>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    const finalData = projectionData[projectionData.length - 1];
    const lifetimeTax = finalData?.cumulativeTax || 0;
    const yearsToRetirement = retirementAge - currentAge;

    return (
        <Card className="bg-zinc-900/30 border-zinc-800">
            <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                    <CardTitle className="text-sm text-zinc-400 flex items-center gap-2">
                        <TrendingUp className="h-4 w-4" />
                        Lifetime Tax Projection
                    </CardTitle>
                    <div className="flex items-center gap-4 text-xs">
                        <div className="flex items-center gap-2">
                            <Calendar className="h-3 w-3 text-zinc-500" />
                            <span className="text-zinc-500">{yearsToRetirement} years to retirement</span>
                        </div>
                        <div className="bg-amber-500/20 text-amber-400 px-2 py-1 rounded font-mono">
                            Lifetime: {currencyK(lifetimeTax)}
                        </div>
                    </div>
                </div>
            </CardHeader>
            <CardContent>
                <div className="h-[300px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                            data={projectionData}
                            margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
                        >
                            <defs>
                                <linearGradient id="incomeGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.05} />
                                </linearGradient>
                                <linearGradient id="taxGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.4} />
                                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0.1} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                            <XAxis
                                dataKey="age"
                                stroke="#52525b"
                                fontSize={11}
                                tickLine={false}
                                tickFormatter={(val) => `${val}`}
                            />
                            <YAxis
                                stroke="#52525b"
                                fontSize={11}
                                tickLine={false}
                                tickFormatter={(val) => currencyK(val)}
                                width={60}
                            />
                            <Tooltip content={<CustomTooltip />} />
                            <Area
                                type="monotone"
                                dataKey="grossIncome"
                                stroke="#10b981"
                                strokeWidth={2}
                                fill="url(#incomeGradient)"
                                name="Gross Income"
                            />
                            <Area
                                type="monotone"
                                dataKey="tax"
                                stroke="#ef4444"
                                strokeWidth={2}
                                fill="url(#taxGradient)"
                                name="Annual Tax"
                            />
                            <ReferenceLine
                                x={retirementAge}
                                stroke="#f59e0b"
                                strokeWidth={2}
                                strokeDasharray="5 5"
                                label={{
                                    value: `Retire`,
                                    position: 'top',
                                    fill: '#f59e0b',
                                    fontSize: 10
                                }}
                            />
                            <Legend
                                verticalAlign="bottom"
                                height={36}
                                formatter={(value) => (
                                    <span className="text-xs text-zinc-400">{value}</span>
                                )}
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>

                {/* Summary Stats */}
                <div className="grid grid-cols-3 gap-4 mt-4">
                    <div className="bg-zinc-950/50 rounded-lg p-3 text-center">
                        <div className="text-zinc-500 text-xs uppercase mb-1">Avg Annual Tax</div>
                        <div className="text-amber-400 font-bold font-mono">
                            {currencyK(lifetimeTax / yearsToRetirement)}
                        </div>
                    </div>
                    <div className="bg-zinc-950/50 rounded-lg p-3 text-center">
                        <div className="text-zinc-500 text-xs uppercase mb-1">Lifetime Tax</div>
                        <div className="text-red-400 font-bold font-mono">
                            {currencyK(lifetimeTax)}
                        </div>
                    </div>
                    <div className="bg-zinc-950/50 rounded-lg p-3 text-center">
                        <div className="text-zinc-500 text-xs uppercase mb-1">Avg Eff Rate</div>
                        <div className="text-blue-400 font-bold font-mono">
                            {(projectionData.reduce((sum, d) => sum + d.effectiveRate, 0) / projectionData.length).toFixed(1)}%
                        </div>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
