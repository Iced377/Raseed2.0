"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ForecastPageClient } from "@/components/financial/ForecastPageClient";
import {
    isDemoMode,
    DEMO_ASSETS,
    DEMO_LIABILITIES,
    DEMO_INCOMES,
    DEMO_PROFILE,
    DEMO_EXPENSE_EVENTS,
    DEMO_GOALS,
    getDemoAge
} from "@/lib/demo-data";

interface ForecastPageWrapperProps {
    serverAssets?: any[];
    serverLiabilities?: any[];
    serverIncomes?: any[];
    serverGoals?: any[];
    serverProfile?: any;
    serverExpenseEvents?: any[];
    serverCurrentAge?: number;
    serverLiquidAssets?: number;
    isAuthenticated: boolean;
}

export function ForecastPageWrapper({
    serverAssets = [],
    serverLiabilities = [],
    serverIncomes = [],
    serverGoals = [],
    serverProfile = null,
    serverExpenseEvents = [],
    serverCurrentAge = 30,
    serverLiquidAssets = 0,
    isAuthenticated
}: ForecastPageWrapperProps) {
    const router = useRouter();
    const [isDemo, setIsDemo] = useState(false);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
        const demoMode = isDemoMode();
        setIsDemo(demoMode);

        // If not authenticated and not in demo mode, redirect to login
        if (!demoMode && !isAuthenticated) {
            router.push('/login');
        }
    }, [isAuthenticated, router]);

    if (!mounted) {
        return (
            <div className="min-h-screen bg-black flex items-center justify-center">
                <div className="animate-pulse text-zinc-500">Loading forecast...</div>
            </div>
        );
    }

    // If not authenticated and not in demo mode, show nothing (redirecting)
    if (!isDemo && !isAuthenticated) {
        return null;
    }

    // Use demo data if in demo mode
    const assets = isDemo ? DEMO_ASSETS : serverAssets;
    const liabilities = isDemo ? DEMO_LIABILITIES : serverLiabilities;
    const incomes = isDemo ? DEMO_INCOMES : serverIncomes;
    const goals = isDemo ? DEMO_GOALS : serverGoals;
    const expenseEvents = isDemo ? DEMO_EXPENSE_EVENTS : serverExpenseEvents;
    const currentAge = isDemo ? getDemoAge() : serverCurrentAge;

    const profile = isDemo ? {
        retirement_age: DEMO_PROFILE.retirement_age,
        monthly_expenses: DEMO_PROFILE.monthly_expenses,
        inflation_rate: DEMO_PROFILE.inflation_rate
    } : serverProfile;

    // Calculate liquid assets for demo
    const liquidAssets = isDemo
        ? DEMO_ASSETS.filter(a => a.type === 'cash').reduce((sum, a) => sum + a.monitor_value, 0)
        : serverLiquidAssets;

    return (
        <ForecastPageClient
            assets={assets}
            liabilities={liabilities}
            incomes={incomes}
            goals={goals}
            profile={profile}
            expenseEvents={expenseEvents}
            currentAge={currentAge}
            liquidAssets={liquidAssets}
        />
    );
}
