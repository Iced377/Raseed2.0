"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Link from "next/link";
import { ArrowLeft, Globe, Calculator, TrendingUp, PieChart, Receipt, AlertCircle } from "lucide-react";
import { TaxEvents } from "./TaxEvents";
import { TaxProjectionChart } from "./TaxProjectionChart";

interface TaxPageClientProps {
    assets: any[];
    liabilities: any[];
    incomes: any[];
    profile: any;
    currentAge: number;
    taxEvents: any[];
    userJurisdiction: any;
    userId: string;
}

// Helper to calculate monthly income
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

export function TaxPageClient({
    assets,
    liabilities,
    incomes,
    profile,
    currentAge,
    taxEvents,
    userJurisdiction,
    userId
}: TaxPageClientProps) {
    const [jurisdiction, setJurisdiction] = useState<string>(
        userJurisdiction?.jurisdictions?.code || 'BH'
    );
    const [residencyStatus, setResidencyStatus] = useState<string>(
        userJurisdiction?.residency_status || 'expat'
    );

    // Calculate totals
    const totalAssets = assets.reduce((sum, a) => sum + (Number(a.monitor_value) || 0), 0);
    const totalLiabilities = liabilities.reduce((sum, l) => sum + (Number(l.balance) || 0), 0);
    const netWorth = totalAssets - totalLiabilities;

    const monthlyActiveIncome = incomes.reduce((sum, i) => sum + getMonthlyVal(Number(i.amount), i.frequency), 0);
    const annualActiveIncome = monthlyActiveIncome * 12;

    // Calculate passive income from assets
    const annualPassiveIncome = assets.reduce((sum, a) => {
        const val = Number(a.monitor_value) || 0;
        const yieldRate = Number(a.yield) || 0;
        if (a.is_fixed_yield) {
            return sum + yieldRate;
        }
        return sum + (val * yieldRate / 100);
    }, 0);

    const totalAnnualIncome = annualActiveIncome + annualPassiveIncome;

    // Tax calculation based on jurisdiction
    const calculateTax = () => {
        if (jurisdiction === 'BH') {
            // Bahrain: 0% income tax, 0% CGT
            // SIO only for locals: 7% employee + 12% employer
            if (residencyStatus === 'local') {
                const sioCap = 4000 * 12; // Monthly cap
                const cappedIncome = Math.min(annualActiveIncome, sioCap);
                const sioEmployee = cappedIncome * 0.07;
                const sioEmployer = cappedIncome * 0.12;
                return {
                    incomeTax: 0,
                    capitalGainsTax: 0,
                    sioContribution: sioEmployee,
                    sioEmployer: sioEmployer,
                    totalTax: sioEmployee,
                    effectiveRate: totalAnnualIncome > 0 ? (sioEmployee / totalAnnualIncome) * 100 : 0,
                    bands: [{ name: 'SIO (7%)', income: cappedIncome, tax: sioEmployee }]
                };
            }
            // Expats: Zero everything
            return {
                incomeTax: 0,
                capitalGainsTax: 0,
                sioContribution: 0,
                sioEmployer: 0,
                totalTax: 0,
                effectiveRate: 0,
                bands: []
            };
        }

        if (jurisdiction === 'UK') {
            // UK 2024/25 tax bands (in GBP, shown as USD for simplicity)
            const personalAllowance = 12570;
            const taperThreshold = 100000;

            // Taper personal allowance above £100k
            let effectivePA = personalAllowance;
            if (totalAnnualIncome > taperThreshold) {
                const reduction = (totalAnnualIncome - taperThreshold) / 2;
                effectivePA = Math.max(0, personalAllowance - reduction);
            }

            const taxableIncome = Math.max(0, totalAnnualIncome - effectivePA);
            const bands = [];
            let remainingIncome = taxableIncome;
            let totalIncomeTax = 0;

            // Basic rate: 20% on £0 - £37,700
            const basicBand = Math.min(remainingIncome, 37700);
            if (basicBand > 0) {
                const tax = basicBand * 0.20;
                bands.push({ name: 'Basic (20%)', income: basicBand, tax });
                totalIncomeTax += tax;
                remainingIncome -= basicBand;
            }

            // Higher rate: 40% on £37,700 - £125,140
            const higherBand = Math.min(remainingIncome, 125140 - 37700);
            if (higherBand > 0) {
                const tax = higherBand * 0.40;
                bands.push({ name: 'Higher (40%)', income: higherBand, tax });
                totalIncomeTax += tax;
                remainingIncome -= higherBand;
            }

            // Additional rate: 45% above £125,140
            if (remainingIncome > 0) {
                const tax = remainingIncome * 0.45;
                bands.push({ name: 'Additional (45%)', income: remainingIncome, tax });
                totalIncomeTax += tax;
            }

            // National Insurance (simplified - Class 1)
            const niThreshold = 12570;
            const niUpper = 50270;
            let nationalInsurance = 0;
            if (annualActiveIncome > niThreshold) {
                const niableLower = Math.min(annualActiveIncome - niThreshold, niUpper - niThreshold);
                const niableUpper = Math.max(0, annualActiveIncome - niUpper);
                nationalInsurance = (niableLower * 0.12) + (niableUpper * 0.02);
            }

            return {
                incomeTax: totalIncomeTax,
                capitalGainsTax: 0,
                sioContribution: nationalInsurance,
                sioEmployer: 0,
                totalTax: totalIncomeTax + nationalInsurance,
                effectiveRate: totalAnnualIncome > 0 ? ((totalIncomeTax + nationalInsurance) / totalAnnualIncome) * 100 : 0,
                bands
            };
        }

        if (jurisdiction === 'US') {
            // US 2024 Federal tax bands (Single filer)
            const standardDeduction = 14600;
            const taxableIncome = Math.max(0, totalAnnualIncome - standardDeduction);
            const bands = [];
            let remainingIncome = taxableIncome;
            let totalIncomeTax = 0;

            // Federal brackets 2024
            const brackets = [
                { limit: 11600, rate: 0.10, name: '10%' },
                { limit: 47150, rate: 0.12, name: '12%' },
                { limit: 100525, rate: 0.22, name: '22%' },
                { limit: 191950, rate: 0.24, name: '24%' },
                { limit: 243725, rate: 0.32, name: '32%' },
                { limit: 609350, rate: 0.35, name: '35%' },
                { limit: Infinity, rate: 0.37, name: '37%' },
            ];

            let prevLimit = 0;
            for (const bracket of brackets) {
                const bandWidth = bracket.limit - prevLimit;
                const incomeInBand = Math.min(remainingIncome, bandWidth);
                if (incomeInBand > 0) {
                    const tax = incomeInBand * bracket.rate;
                    bands.push({ name: bracket.name, income: incomeInBand, tax });
                    totalIncomeTax += tax;
                    remainingIncome -= incomeInBand;
                }
                prevLimit = bracket.limit;
                if (remainingIncome <= 0) break;
            }

            // FICA (Social Security + Medicare) on earned income
            const ssMax = 168600;
            const ssIncome = Math.min(annualActiveIncome, ssMax);
            const fica = (ssIncome * 0.062) + (annualActiveIncome * 0.0145);

            return {
                incomeTax: totalIncomeTax,
                capitalGainsTax: 0,
                sioContribution: fica,
                sioEmployer: 0,
                totalTax: totalIncomeTax + fica,
                effectiveRate: totalAnnualIncome > 0 ? ((totalIncomeTax + fica) / totalAnnualIncome) * 100 : 0,
                bands
            };
        }

        // Default fallback
        return {
            incomeTax: 0,
            capitalGainsTax: 0,
            sioContribution: 0,
            sioEmployer: 0,
            totalTax: 0,
            effectiveRate: 0,
            bands: []
        };
    };

    const taxResult = calculateTax();
    const currency = (val: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val);

    return (
        <div className="min-h-screen bg-black text-foreground p-4">
            <div className="max-w-7xl mx-auto space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Link href="/" className="p-2 rounded-full bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 transition-colors">
                            <ArrowLeft className="h-4 w-4 text-zinc-400" />
                        </Link>
                        <div>
                            <h1 className="text-xl font-bold text-white">Tax Planning</h1>
                            <p className="text-zinc-500 text-xs">Jurisdiction-aware tax projections</p>
                        </div>
                    </div>

                    {/* Jurisdiction & Residency Selectors */}
                    <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2">
                            <Globe className="h-4 w-4 text-zinc-500" />
                            <Select value={jurisdiction} onValueChange={setJurisdiction}>
                                <SelectTrigger className="w-[140px] bg-zinc-900 border-zinc-700 text-sm">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="BH">🇧🇭 Bahrain</SelectItem>
                                    <SelectItem value="UK">🇬🇧 United Kingdom</SelectItem>
                                    <SelectItem value="US">🇺🇸 United States</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <Select value={residencyStatus} onValueChange={setResidencyStatus}>
                            <SelectTrigger className="w-[120px] bg-zinc-900 border-zinc-700 text-sm">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="expat">Expat</SelectItem>
                                <SelectItem value="local">Local</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                {/* Main 2-Column Layout */}
                <div className="flex gap-4 h-[calc(100vh-100px)]">
                    {/* Left Column: Chart + Tax Events (wider) */}
                    <div className="flex-1 flex flex-col gap-4 overflow-y-auto min-w-0">
                        {/* Lifetime Tax Projection Chart */}
                        <TaxProjectionChart
                            currentAge={currentAge}
                            retirementAge={profile?.target_retirement_age || 65}
                            annualActiveIncome={annualActiveIncome}
                            annualPassiveIncome={annualPassiveIncome}
                            jurisdiction={jurisdiction}
                            residencyStatus={residencyStatus}
                            incomeGrowthRate={3}
                            inflationRate={profile?.inflation_rate || 3.5}
                        />

                        {/* Jurisdiction Info */}
                        <Card className="bg-zinc-900/30 border-zinc-800">
                            <CardHeader className="pb-2">
                                <CardTitle className="text-sm text-zinc-400 flex items-center gap-2">
                                    <AlertCircle className="h-4 w-4" />
                                    {jurisdiction === 'BH' && '🇧🇭 Bahrain'}
                                    {jurisdiction === 'UK' && '🇬🇧 United Kingdom'}
                                    {jurisdiction === 'US' && '🇺🇸 United States'}
                                    {' '}Tax Rules
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {jurisdiction === 'BH' && (
                                    <div className="grid grid-cols-4 gap-3 text-sm">
                                        <div className="bg-zinc-950/50 rounded-lg p-2">
                                            <div className="text-zinc-500 text-xs uppercase mb-1">Income Tax</div>
                                            <div className="text-emerald-400 font-bold">0%</div>
                                        </div>
                                        <div className="bg-zinc-950/50 rounded-lg p-2">
                                            <div className="text-zinc-500 text-xs uppercase mb-1">Capital Gains</div>
                                            <div className="text-emerald-400 font-bold">0%</div>
                                        </div>
                                        <div className="bg-zinc-950/50 rounded-lg p-2">
                                            <div className="text-zinc-500 text-xs uppercase mb-1">SIO (Locals)</div>
                                            <div className="text-amber-400 font-bold">7% + 12%</div>
                                        </div>
                                        <div className="bg-zinc-950/50 rounded-lg p-2">
                                            <div className="text-zinc-500 text-xs uppercase mb-1">SIO (Expats)</div>
                                            <div className="text-emerald-400 font-bold">0%</div>
                                        </div>
                                    </div>
                                )}
                                {jurisdiction === 'UK' && (
                                    <div className="grid grid-cols-4 gap-3 text-sm">
                                        <div className="bg-zinc-950/50 rounded-lg p-2">
                                            <div className="text-zinc-500 text-xs uppercase mb-1">Personal Allow.</div>
                                            <div className="text-emerald-400 font-bold">£12,570</div>
                                        </div>
                                        <div className="bg-zinc-950/50 rounded-lg p-2">
                                            <div className="text-zinc-500 text-xs uppercase mb-1">Basic 20%</div>
                                            <div className="text-zinc-300 text-xs">£0-£37k</div>
                                        </div>
                                        <div className="bg-zinc-950/50 rounded-lg p-2">
                                            <div className="text-zinc-500 text-xs uppercase mb-1">Higher 40%</div>
                                            <div className="text-zinc-300 text-xs">£37k-£125k</div>
                                        </div>
                                        <div className="bg-zinc-950/50 rounded-lg p-2">
                                            <div className="text-zinc-500 text-xs uppercase mb-1">Additional</div>
                                            <div className="text-red-400 font-bold">45%</div>
                                        </div>
                                    </div>
                                )}
                                {jurisdiction === 'US' && (
                                    <div className="grid grid-cols-4 gap-3 text-sm">
                                        <div className="bg-zinc-950/50 rounded-lg p-2">
                                            <div className="text-zinc-500 text-xs uppercase mb-1">Std Deduction</div>
                                            <div className="text-emerald-400 font-bold">$14,600</div>
                                        </div>
                                        <div className="bg-zinc-950/50 rounded-lg p-2">
                                            <div className="text-zinc-500 text-xs uppercase mb-1">10-12%</div>
                                            <div className="text-zinc-300 text-xs">$0-$47k</div>
                                        </div>
                                        <div className="bg-zinc-950/50 rounded-lg p-2">
                                            <div className="text-zinc-500 text-xs uppercase mb-1">22-24%</div>
                                            <div className="text-zinc-300 text-xs">$47k-$191k</div>
                                        </div>
                                        <div className="bg-zinc-950/50 rounded-lg p-2">
                                            <div className="text-zinc-500 text-xs uppercase mb-1">FICA</div>
                                            <div className="text-amber-400 font-bold">7.65%</div>
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Tax Events Section */}
                        <TaxEvents
                            events={taxEvents}
                            assets={assets}
                            userId={userId}
                            currentAge={currentAge}
                        />
                    </div>

                    {/* Right Column: Summary Cards (narrower) */}
                    <div className="w-80 flex flex-col gap-3 overflow-y-auto">
                        {/* Income Summary */}
                        <Card className="bg-zinc-900/50 border-zinc-800">
                            <CardHeader className="pb-2 py-3">
                                <CardTitle className="text-xs text-zinc-400 flex items-center gap-2">
                                    <TrendingUp className="h-3 w-3" />
                                    Annual Income
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-2 pb-3">
                                <div className="flex justify-between items-center">
                                    <span className="text-zinc-500 text-xs">Active</span>
                                    <span className="text-white font-mono text-sm">{currency(annualActiveIncome)}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-zinc-500 text-xs">Passive</span>
                                    <span className="text-emerald-400 font-mono text-sm">{currency(annualPassiveIncome)}</span>
                                </div>
                                <div className="border-t border-zinc-800 pt-2 flex justify-between items-center">
                                    <span className="text-zinc-300 text-sm font-medium">Total</span>
                                    <span className="text-lg font-bold text-white">{currency(totalAnnualIncome)}</span>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Tax Summary */}
                        <Card className="bg-zinc-900/50 border-zinc-800">
                            <CardHeader className="pb-2 py-3">
                                <CardTitle className="text-xs text-zinc-400 flex items-center gap-2">
                                    <Receipt className="h-3 w-3" />
                                    Tax Breakdown
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-2 pb-3">
                                <div className="flex justify-between items-center">
                                    <span className="text-zinc-500 text-xs">Income Tax</span>
                                    <span className="text-white font-mono text-sm">{currency(taxResult.incomeTax)}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-zinc-500 text-xs">CGT</span>
                                    <span className="text-white font-mono text-sm">{currency(taxResult.capitalGainsTax)}</span>
                                </div>
                                {taxResult.sioContribution > 0 && (
                                    <div className="flex justify-between items-center">
                                        <span className="text-zinc-500 text-xs">
                                            {jurisdiction === 'BH' && 'SIO'}
                                            {jurisdiction === 'UK' && 'NI'}
                                            {jurisdiction === 'US' && 'FICA'}
                                        </span>
                                        <span className="text-amber-400 font-mono text-sm">{currency(taxResult.sioContribution)}</span>
                                    </div>
                                )}
                                <div className="border-t border-zinc-800 pt-2 flex justify-between items-center">
                                    <span className="text-zinc-300 text-sm font-medium">Total Tax</span>
                                    <span className={`text-lg font-bold ${taxResult.totalTax === 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                                        {currency(taxResult.totalTax)}
                                    </span>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Net Income */}
                        <Card className="bg-zinc-900/50 border-zinc-800">
                            <CardHeader className="pb-2 py-3">
                                <CardTitle className="text-xs text-zinc-400 flex items-center gap-2">
                                    <Calculator className="h-3 w-3" />
                                    Net Income
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-2 pb-3">
                                <div className="flex justify-between items-center">
                                    <span className="text-zinc-500 text-xs">Gross</span>
                                    <span className="text-white font-mono text-sm">{currency(totalAnnualIncome)}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-zinc-500 text-xs">Less Tax</span>
                                    <span className="text-red-400 font-mono text-sm">-{currency(taxResult.totalTax)}</span>
                                </div>
                                <div className="border-t border-zinc-800 pt-2 flex justify-between items-center">
                                    <span className="text-zinc-300 text-sm font-medium">Net Annual</span>
                                    <span className="text-lg font-bold text-emerald-400">{currency(totalAnnualIncome - taxResult.totalTax)}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-zinc-600 text-xs">Effective Rate</span>
                                    <span className={`font-mono text-xs ${taxResult.effectiveRate === 0 ? 'text-emerald-500' : 'text-amber-400'}`}>
                                        {taxResult.effectiveRate.toFixed(1)}%
                                    </span>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Tax Band Breakdown */}
                        {taxResult.bands && taxResult.bands.length > 0 && (
                            <Card className="bg-zinc-900/30 border-zinc-800">
                                <CardHeader className="pb-2 py-3">
                                    <CardTitle className="text-xs text-zinc-400 flex items-center gap-2">
                                        <PieChart className="h-3 w-3" />
                                        Tax by Band
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="pb-3">
                                    <div className="space-y-2">
                                        {taxResult.bands.map((band: any, i: number) => (
                                            <div key={i} className="flex items-center justify-between p-2 bg-zinc-950/50 rounded-lg">
                                                <div className="flex items-center gap-2">
                                                    <div
                                                        className="w-2 h-2 rounded-full"
                                                        style={{
                                                            backgroundColor: i === 0 ? '#10b981' : i === 1 ? '#f59e0b' : i === 2 ? '#f97316' : '#ef4444'
                                                        }}
                                                    />
                                                    <div>
                                                        <div className="text-zinc-300 text-xs">{band.name}</div>
                                                        <div className="text-zinc-600 text-[10px]">{currency(band.income)}</div>
                                                    </div>
                                                </div>
                                                <div className="text-amber-400 font-mono text-xs font-bold">
                                                    {currency(band.tax)}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </CardContent>
                            </Card>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

