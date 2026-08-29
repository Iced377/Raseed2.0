"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { Loader2, ArrowRight, Wallet, TrendingUp, Landmark, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Review({ onNext, onBack }: { onNext: () => void, onBack: () => void }) {
    const [loading, setLoading] = useState(true);
    const [summary, setSummary] = useState({
        netWorth: 0,
        monthlyActiveIncome: 0,
        monthlyPassiveIncome: 0,
        totalDebt: 0,
        monthlyDebtPayments: 0
    });
    const [debugData, setDebugData] = useState<any>(null);
    const [isResetting, setIsResetting] = useState(false);

    const supabase = createClient();

    const handleReset = async () => {
        if (!confirm("⚠️ This will wipe ALL your entered data (Assets, Income, Liabilities). Are you sure?")) return;

        setIsResetting(true);
        // Try RPC first (if user ran the script)
        const { error } = await supabase.rpc('clear_user_financial_data');

        if (error) {
            // Fallback to manual delete if RPC not exists
            console.error("RPC failed, trying manual delete:", error);
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                await supabase.from('income_streams').delete().eq('user_id', user.id);
                await supabase.from('assets').delete().eq('user_id', user.id);
                await supabase.from('liabilities').delete().eq('user_id', user.id);
            }
        }

        window.location.reload(); // Force reload to clear state
    };

    useEffect(() => {
        const calculateSummary = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            // Fetch Incomes
            const { data: incomes } = await supabase.from('income_streams').select('*').eq('user_id', user.id);

            // Re-implementing simplified logic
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

            let activeIncome = 0;
            const incomeBreakdown = incomes?.map(i => {
                const raw = Number(i.amount) || 0;
                const monthly = getMonthlyVal(raw, i.frequency);
                activeIncome += monthly;
                return { name: i.name, raw, freq: i.frequency, monthly };
            });

            // Fetch Assets
            const { data: assets } = await supabase.from('assets').select('*').eq('user_id', user.id);
            let totalAssets = 0;
            let passiveIncome = 0;

            const assetBreakdown = assets?.map(a => {
                const val = Number(a.monitor_value) || 0;
                const rawYield = Number(a.yield) || 0;
                const isFixed = a.is_fixed_yield;

                let annualYield = 0;
                if (isFixed) {
                    // If Fixed: 'yield' is the Dollar Amount
                    annualYield = rawYield;
                } else {
                    // If Variable: 'yield' is the Percentage
                    annualYield = (val * rawYield) / 100;
                }

                const monthlyYield = annualYield / 12;
                totalAssets += val;
                passiveIncome += monthlyYield;
                return { name: a.name, val, yield: rawYield, isFixed, monthlyYield };
            });

            // Fetch Liabilities
            const { data: liabilities } = await supabase.from('liabilities').select('*').eq('user_id', user.id);
            let debts = 0;
            let debtPayments = 0;

            const liabBreakdown = liabilities?.map(l => {
                const bal = Number(l.balance) || 0;
                const pay = Number(l.monthly_payment) || 0;
                debts += bal;
                debtPayments += pay;
                return { name: l.name, bal, pay };
            });

            setSummary({
                netWorth: totalAssets - debts,
                monthlyActiveIncome: activeIncome,
                monthlyPassiveIncome: passiveIncome,
                totalDebt: debts,
                monthlyDebtPayments: debtPayments
            });

            setDebugData({
                incomes: incomeBreakdown,
                assets: assetBreakdown,
                liabilities: liabBreakdown,
                rawIncomes: incomes,
                rawAssets: assets,
                rawLiabilities: liabilities
            });

            setLoading(false);
        };

        calculateSummary();
    }, []);

    const currency = (val: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val);

    if (loading) return (
        <div className="flex h-[400px] items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-green-500" />
        </div>
    );

    return (
        <div className="space-y-8">
            <div className="text-center space-y-2">
                <h2 className="text-3xl font-bold">Ready for Liftoff.</h2>
                <p className="text-zinc-400">Here is the starting point of your journey.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-6 bg-zinc-900 border border-zinc-800 rounded-xl space-y-2">
                    <div className="flex items-center gap-2 text-zinc-400 text-sm uppercase tracking-wider">
                        <Wallet className="h-4 w-4" /> Net Worth
                    </div>
                    <div className="text-3xl font-bold text-white">{currency(summary.netWorth)}</div>
                    <div className="text-xs text-zinc-500">Assets - Liabilities</div>
                </div>

                <div className="p-6 bg-zinc-900 border border-zinc-800 rounded-xl space-y-2">
                    <div className="flex items-center gap-2 text-zinc-400 text-sm uppercase tracking-wider">
                        <TrendingUp className="h-4 w-4" /> Monthly Inflow
                    </div>
                    <div className="text-3xl font-bold text-emerald-400">{currency(summary.monthlyActiveIncome + summary.monthlyPassiveIncome)}</div>
                    <div className="text-xs text-zinc-500 flex gap-2">
                        <span>Active: {currency(summary.monthlyActiveIncome)}</span>
                        <span className="text-zinc-700">|</span>
                        <span>Passive: {currency(summary.monthlyPassiveIncome)}</span>
                    </div>
                </div>

                <div className="p-6 bg-zinc-900 border border-zinc-800 rounded-xl space-y-2">
                    <div className="flex items-center gap-2 text-zinc-400 text-sm uppercase tracking-wider">
                        <ShieldAlert className="h-4 w-4" /> Monthly Burn (Debt)
                    </div>
                    <div className="text-3xl font-bold text-red-300">{currency(summary.monthlyDebtPayments)}</div>
                    <div className="text-xs text-zinc-500">Principal + Interest Payments</div>
                </div>

                <div className="p-6 bg-zinc-900 border border-zinc-800 rounded-xl space-y-2">
                    <div className="flex items-center gap-2 text-zinc-400 text-sm uppercase tracking-wider">
                        <Landmark className="h-4 w-4" /> Total Debt
                    </div>
                    <div className="text-3xl font-bold text-zinc-300">{currency(summary.totalDebt)}</div>
                    <div className="text-xs text-zinc-500">Mortgages, Loans, & Credit</div>
                </div>
            </div>

            {/* Debug Section */}
            <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-lg text-xs font-mono text-zinc-500 overflow-auto max-h-64 space-y-2">
                <div className="flex items-center justify-between">
                    <p className="font-bold text-zinc-400">Debug Data (Scroll to view)</p>
                    <Button variant="destructive" size="sm" onClick={handleReset} disabled={isResetting}>
                        {isResetting ? <Loader2 className="h-3 w-3 animate-spin mr-2" /> : null}
                        ⚠️ Hard Reset Data
                    </Button>
                </div>
                <pre>{JSON.stringify(debugData, null, 2)}</pre>
            </div>

            <div className="flex justify-center pt-8 gap-4">
                <Button onClick={onBack} variant="outline" className="px-8 py-6 text-lg border-zinc-700 hover:bg-zinc-800 text-zinc-400">
                    Back
                </Button>
                <Button onClick={onNext} className="w-full md:w-auto px-12 py-6 text-lg bg-green-500 text-black hover:bg-green-400 font-bold transition-all hover:scale-105">
                    Launch Dashboard <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
            </div>
        </div>
    );
}
