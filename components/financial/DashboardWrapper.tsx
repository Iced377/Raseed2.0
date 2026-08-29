"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DashboardGrid } from "@/components/financial/DashboardGrid";
import {
    isDemoMode,
    disableDemoMode,
    DEMO_ASSETS,
    DEMO_LIABILITIES,
    DEMO_INCOMES,
    DEMO_PROFILE,
    DEMO_EXPENSE_EVENTS,
    DEMO_GOALS,
    getDemoAge,
    getDemoTotals
} from "@/lib/demo-data";
import Link from "next/link";
import { Settings, LogOut, User } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface DashboardWrapperProps {
    // Server-provided data for authenticated users
    serverAssets?: any[];
    serverIncomes?: any[];
    serverLiabilities?: any[];
    serverGlacierData?: any[];
    serverInflationRate?: number;
    serverExpenseEvents?: any[];
    serverAge?: number;
    serverGoals?: any[];
    serverRetirementAge?: number;
    isAuthenticated: boolean;
    userName?: string;
}

export function DashboardWrapper({
    serverAssets = [],
    serverIncomes = [],
    serverLiabilities = [],
    serverGlacierData = [],
    serverInflationRate = 3.5,
    serverExpenseEvents = [],
    serverAge = 30,
    serverGoals = [],
    serverRetirementAge = 65,
    isAuthenticated,
    userName
}: DashboardWrapperProps) {
    const router = useRouter();
    const [isDemo, setIsDemo] = useState(false);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
        const demoMode = isDemoMode();
        console.log('🔍 Demo mode check:', { 
            demoMode, 
            localStorage: typeof window !== 'undefined' ? localStorage.getItem('demo_mode') : 'N/A',
            isAuthenticated 
        });
        setIsDemo(demoMode);
    }, [isAuthenticated]);

    const handleSignOut = async () => {
        if (isDemo) {
            disableDemoMode();
            router.push('/login');
        } else {
            const supabase = createClient();
            await supabase.auth.signOut();
            router.push('/login');
        }
    };

    // Don't render until mounted to avoid hydration mismatch
    if (!mounted) {
        return (
            <div className="min-h-screen bg-black flex items-center justify-center">
                <div className="animate-pulse text-zinc-500">Loading...</div>
            </div>
        );
    }

    // Use demo data if in demo mode
    const assets = isDemo ? DEMO_ASSETS : serverAssets;
    const incomes = isDemo ? DEMO_INCOMES : serverIncomes;
    const liabilities = isDemo ? DEMO_LIABILITIES : serverLiabilities;
    const inflationRate = isDemo ? DEMO_PROFILE.inflation_rate : serverInflationRate;
    const expenseEvents = isDemo ? DEMO_EXPENSE_EVENTS : serverExpenseEvents;
    const currentAge = isDemo ? getDemoAge() : serverAge;
    const goals = isDemo ? DEMO_GOALS : serverGoals;
    const retirementAge = isDemo ? DEMO_PROFILE.retirement_age : serverRetirementAge;

    // Calculate demo totals
    const demoTotals = isDemo ? getDemoTotals() : null;

    // Generate glacier data for demo
    let glacierData = serverGlacierData;
    if (isDemo) {
        const totalAssets = demoTotals?.totalAssets || 0;
        const now = new Date();
        const startYear = now.getFullYear();

        // Simple projection for demo glacier chart
        glacierData = [];
        let currentWealth = totalAssets;
        const annualContribution = 5250 * 12; // ~$5250/mo from demo data
        const returnRate = 0.06;

        for (let i = 0; i <= 8; i++) {
            const year = startYear + Math.floor(i * 4); // 32 year projection
            const isRetired = (currentAge + i * 4) >= retirementAge;

            glacierData.push({
                year: year.toString(),
                savings: Math.round(currentWealth * 0.1),
                investments: Math.round(currentWealth * 0.55),
                property: Math.round(currentWealth * 0.35)
            });

            const growth = currentWealth * returnRate;
            const contribution = isRetired ? 0 : annualContribution * 4;
            currentWealth += growth + contribution;
        }
    }

    const displayName = isDemo ? DEMO_PROFILE.name : (userName || 'User');

    return (
        <div className="min-h-screen bg-black text-foreground p-8">
            <header className="mb-8 flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-white">Financial Oracle</h1>
                    <p className="text-zinc-400">Your quiet guide to financial freedom.</p>
                </div>
                <div className="flex items-center gap-3">
                    {/* User info badge */}
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-900 border border-zinc-800">
                        <User className="h-4 w-4 text-zinc-400" />
                        <span className="text-sm text-zinc-300">{displayName}</span>
                        {isDemo && (
                            <span className="text-xs bg-emerald-600 text-white px-2 py-0.5 rounded-full">
                                DEMO
                            </span>
                        )}
                    </div>

                    {/* Settings */}
                    <Link
                        href="/setup"
                        className="h-10 w-10 rounded-full bg-zinc-900 border border-zinc-700 flex items-center justify-center hover:bg-zinc-800 transition-colors"
                    >
                        <Settings className="h-5 w-5 text-zinc-400" />
                    </Link>

                    {/* Sign Out */}
                    <button
                        onClick={handleSignOut}
                        className="h-10 w-10 rounded-full bg-zinc-900 border border-zinc-700 flex items-center justify-center hover:bg-red-950 hover:border-red-800 transition-colors group"
                        title="Sign Out"
                    >
                        <LogOut className="h-5 w-5 text-zinc-400 group-hover:text-red-400" />
                    </button>
                </div>
            </header>

            <DashboardGrid
                initialAssets={assets}
                initialIncomes={incomes}
                initialLiabilities={liabilities}
                serverGlacierData={glacierData}
                initialInflationRate={Number(inflationRate)}
                initialExpenseEvents={expenseEvents}
                initialAge={currentAge}
                initialGoals={goals}
                initialRetirementAge={retirementAge}
            />
        </div>
    );
}
