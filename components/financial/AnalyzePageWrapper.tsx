"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnalyzePageClient } from "@/components/financial/AnalyzePageClient";
import {
    isDemoMode,
    DEMO_ASSETS,
    DEMO_LIABILITIES,
    DEMO_PROFILE,
    getDemoAge
} from "@/lib/demo-data";

interface AnalyzePageWrapperProps {
    serverAssets?: any[];
    serverLiabilities?: any[];
    serverProfile?: any;
    serverCurrentAge?: number;
    serverUserId?: string;
    isAuthenticated: boolean;
}

export function AnalyzePageWrapper({
    serverAssets = [],
    serverLiabilities = [],
    serverProfile = null,
    serverCurrentAge = 30,
    serverUserId = '',
    isAuthenticated
}: AnalyzePageWrapperProps) {
    const router = useRouter();
    const [isDemo, setIsDemo] = useState(false);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
        const demoMode = isDemoMode();
        setIsDemo(demoMode);

        if (!demoMode && !isAuthenticated) {
            router.push('/login');
        }
    }, [isAuthenticated, router]);

    if (!mounted) {
        return (
            <div className="min-h-screen bg-black flex items-center justify-center">
                <div className="animate-pulse text-zinc-500">Loading Portfolio Analyzer...</div>
            </div>
        );
    }

    if (!isDemo && !isAuthenticated) {
        return null;
    }

    // Use demo data if in demo mode
    const assets = isDemo ? DEMO_ASSETS : serverAssets;
    const liabilities = isDemo ? DEMO_LIABILITIES : serverLiabilities;
    const currentAge = isDemo ? getDemoAge() : serverCurrentAge;
    const userId = isDemo ? 'demo-user-id' : serverUserId;
    const profile = isDemo ? {
        retirement_age: DEMO_PROFILE.retirement_age,
        name: DEMO_PROFILE.name
    } : serverProfile;

    return (
        <AnalyzePageClient
            assets={assets}
            liabilities={liabilities}
            profile={profile}
            currentAge={currentAge}
            userId={userId}
            isDemoMode={isDemo}
        />
    );
}
