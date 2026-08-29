"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { TaxPageClient } from "@/components/financial/TaxPageClient";
import {
    isDemoMode,
    DEMO_ASSETS,
    DEMO_LIABILITIES,
    DEMO_INCOMES,
    DEMO_PROFILE,
    getDemoAge
} from "@/lib/demo-data";

// Demo tax events
const DEMO_TAX_EVENTS = [
    {
        id: 'demo-tax-1',
        user_id: 'demo-user-id',
        event_type: 'asset_sale',
        description: 'Partial Vanguard ISA withdrawal',
        event_date: '2025-06-15',
        amount: 15000,
        tax_impact: 0, // ISA is tax-free
        notes: 'Tax-free ISA withdrawal'
    },
    {
        id: 'demo-tax-2',
        user_id: 'demo-user-id',
        event_type: 'dividend',
        description: 'Annual UK rental income',
        event_date: '2025-04-05',
        amount: 18000,
        tax_impact: 3600, // ~20% on rental income
        notes: 'UK non-resident landlord tax'
    },
    {
        id: 'demo-tax-3',
        user_id: 'demo-user-id',
        event_type: 'pension_contribution',
        description: 'UK pension contribution (tax relief)',
        event_date: '2025-03-01',
        amount: 22500,
        tax_impact: -4500, // Tax relief
        notes: '20% tax relief on pension contributions'
    }
];

// Demo jurisdiction for UAE (tax-free)
const DEMO_JURISDICTION = {
    jurisdiction_id: 'ae',
    is_primary: true,
    jurisdictions: {
        code: 'ae',
        name: 'United Arab Emirates',
        income_tax_rate: 0,
        capital_gains_tax_rate: 0,
        dividend_tax_rate: 0,
        notes: 'UAE has no personal income tax'
    }
};

interface TaxPageWrapperProps {
    serverAssets?: any[];
    serverLiabilities?: any[];
    serverIncomes?: any[];
    serverProfile?: any;
    serverCurrentAge?: number;
    serverTaxEvents?: any[];
    serverUserJurisdiction?: any;
    serverUserId?: string;
    isAuthenticated: boolean;
}

export function TaxPageWrapper({
    serverAssets = [],
    serverLiabilities = [],
    serverIncomes = [],
    serverProfile = null,
    serverCurrentAge = 30,
    serverTaxEvents = [],
    serverUserJurisdiction = null,
    serverUserId = '',
    isAuthenticated
}: TaxPageWrapperProps) {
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
                <div className="animate-pulse text-zinc-500">Loading tax overview...</div>
            </div>
        );
    }

    if (!isDemo && !isAuthenticated) {
        return null;
    }

    // Use demo data if in demo mode
    const assets = isDemo ? DEMO_ASSETS : serverAssets;
    const liabilities = isDemo ? DEMO_LIABILITIES : serverLiabilities;
    const incomes = isDemo ? DEMO_INCOMES : serverIncomes;
    const currentAge = isDemo ? getDemoAge() : serverCurrentAge;
    const taxEvents = isDemo ? DEMO_TAX_EVENTS : serverTaxEvents;
    const userJurisdiction = isDemo ? DEMO_JURISDICTION : serverUserJurisdiction;
    const userId = isDemo ? 'demo-user-id' : serverUserId;

    const profile = isDemo ? {
        retirement_age: DEMO_PROFILE.retirement_age,
        tax_jurisdiction: DEMO_PROFILE.tax_jurisdiction,
        residency_status: DEMO_PROFILE.residency_status
    } : serverProfile;

    return (
        <TaxPageClient
            assets={assets}
            liabilities={liabilities}
            incomes={incomes}
            profile={profile}
            currentAge={currentAge}
            taxEvents={taxEvents}
            userJurisdiction={userJurisdiction}
            userId={userId}
        />
    );
}
