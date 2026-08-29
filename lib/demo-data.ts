"use client";

// Demo Data for James Carter - British Expat Living in Dubai
// Fictional profile: 45-year-old family man, UAE-based, typical middle-class expat
// All values in USD

export const DEMO_PROFILE = {
    id: 'demo-user-id',
    name: 'James Carter',
    email: 'james.carter@demo.com',
    date_of_birth: '1979-03-22', // Age 45
    retirement_age: 60,
    monthly_expenses: 7500,
    inflation_rate: 3,
    tax_jurisdiction: 'ae', // UAE
    residency_status: 'resident',
    nationality: 'gb' // British
};

export const DEMO_ASSETS = [
    {
        id: 'demo-asset-1',
        user_id: 'demo-user-id',
        name: 'Emirates NBD Savings',
        type: 'cash',
        monitor_value: 45000,
        growth_rate: 0,
        yield_rate: 3.5,
        contribution_amount: 1500,
        contribution_frequency: 'monthly',
        notes: 'Primary UAE savings account'
    },
    {
        id: 'demo-asset-2',
        user_id: 'demo-user-id',
        name: 'ENBD Securities Portfolio',
        type: 'equity',
        monitor_value: 85000,
        growth_rate: 7,
        yield_rate: 2,
        contribution_amount: 800,
        contribution_frequency: 'monthly',
        notes: 'UAE brokerage - diversified ETF portfolio'
    },
    {
        id: 'demo-asset-3',
        user_id: 'demo-user-id',
        name: 'End of Service Gratuity',
        type: 'retirement',
        monitor_value: 65000,
        growth_rate: 0,
        yield_rate: 0,
        contribution_amount: 0,
        contribution_frequency: 'monthly',
        notes: 'UAE employment benefit - updated annually'
    },
    {
        id: 'demo-asset-4',
        user_id: 'demo-user-id',
        name: 'UK Pension (Frozen)',
        type: 'retirement',
        monitor_value: 95000,
        growth_rate: 5,
        yield_rate: 0,
        contribution_amount: 0,
        contribution_frequency: 'monthly',
        notes: 'Previous UK employer pension - no longer contributing'
    },
    {
        id: 'demo-asset-5',
        user_id: 'demo-user-id',
        name: 'FAB Fixed Deposit',
        type: 'bond',
        monitor_value: 30000,
        growth_rate: 0,
        yield_rate: 4.5,
        contribution_amount: 0,
        contribution_frequency: 'monthly',
        notes: 'First Abu Dhabi Bank 1-year term deposit'
    },
    {
        id: 'demo-asset-6',
        user_id: 'demo-user-id',
        name: 'Gold (Dubai Gold Souk)',
        type: 'gold',
        monitor_value: 15000,
        growth_rate: 3,
        yield_rate: 0,
        contribution_amount: 200,
        contribution_frequency: 'monthly',
        notes: 'Physical gold purchased in Dubai'
    }
];

export const DEMO_LIABILITIES = [
    {
        id: 'demo-liability-1',
        user_id: 'demo-user-id',
        name: 'Car Loan (RAK Bank)',
        type: 'vehicle',
        balance: 28000,
        interest_rate: 5.5,
        monthly_payment: 750,
        notes: 'Toyota Land Cruiser - 3 years remaining'
    },
    {
        id: 'demo-liability-2',
        user_id: 'demo-user-id',
        name: 'Credit Card (Emirates NBD)',
        type: 'credit_card',
        balance: 4500,
        interest_rate: 24,
        monthly_payment: 500,
        notes: 'Paying down monthly'
    }
];

export const DEMO_INCOMES = [
    {
        id: 'demo-income-1',
        user_id: 'demo-user-id',
        name: 'Salary (Dubai)',
        amount: 120000,
        frequency: 'annually',
        classification: 'active',
        notes: 'Tax-free UAE salary - IT Manager position'
    },
    {
        id: 'demo-income-2',
        user_id: 'demo-user-id',
        name: 'Annual Bonus',
        amount: 12000,
        frequency: 'annually',
        classification: 'active',
        notes: 'Performance-based annual bonus'
    }
];

export const DEMO_GOALS = [
    {
        id: 'demo-goal-1',
        user_id: 'demo-user-id',
        title: 'Emergency Fund',
        target_amount: 45000,
        deadline_date: '2026-01-01',
        contribution_amount: 800,
        notes: '6 months of living expenses'
    },
    {
        id: 'demo-goal-2',
        user_id: 'demo-user-id',
        title: "Children's Education Fund",
        target_amount: 80000,
        deadline_date: '2030-09-01',
        contribution_amount: 600,
        notes: 'University fund for two children'
    },
    {
        id: 'demo-goal-3',
        user_id: 'demo-user-id',
        title: 'UK Property Deposit',
        target_amount: 120000,
        deadline_date: '2032-06-01',
        contribution_amount: 0,
        notes: 'Future home in UK upon return'
    }
];

export const DEMO_EXPENSE_EVENTS = [
    { id: 'demo-event-1', user_id: 'demo-user-id', age: 45, monthly_expenses: 7500 },
    { id: 'demo-event-2', user_id: 'demo-user-id', age: 50, monthly_expenses: 8000 },
    { id: 'demo-event-3', user_id: 'demo-user-id', age: 55, monthly_expenses: 6500 },
    { id: 'demo-event-4', user_id: 'demo-user-id', age: 60, monthly_expenses: 5000 },
    { id: 'demo-event-5', user_id: 'demo-user-id', age: 70, monthly_expenses: 4500 }
];

export const DEMO_WEALTH_HISTORY = [
    { id: 'demo-history-1', user_id: 'demo-user-id', date: '2024-01-15', net_worth: 275000 },
    { id: 'demo-history-2', user_id: 'demo-user-id', date: '2024-04-15', net_worth: 285000 },
    { id: 'demo-history-3', user_id: 'demo-user-id', date: '2024-07-15', net_worth: 298000 },
    { id: 'demo-history-4', user_id: 'demo-user-id', date: '2024-10-15', net_worth: 305000 },
    { id: 'demo-history-5', user_id: 'demo-user-id', date: '2025-01-15', net_worth: 315000 },
    { id: 'demo-history-6', user_id: 'demo-user-id', date: new Date().toISOString().split('T')[0], net_worth: 302500 }
];

// Helper to check if we're in demo mode
export function isDemoMode(): boolean {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('demo_mode') === 'true';
}

// Enable demo mode
export function enableDemoMode() {
    if (typeof window === 'undefined') return;
    localStorage.setItem('demo_mode', 'true');
}

// Disable demo mode
export function disableDemoMode() {
    if (typeof window === 'undefined') return;
    localStorage.removeItem('demo_mode');
}

// Calculate current age from DOB
export function getDemoAge(): number {
    const dob = new Date(DEMO_PROFILE.date_of_birth);
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const monthDiff = today.getMonth() - dob.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
        age--;
    }
    return age;
}

// Get calculated totals
export function getDemoTotals() {
    const totalAssets = DEMO_ASSETS.reduce((sum, a) => sum + a.monitor_value, 0);
    const totalLiabilities = DEMO_LIABILITIES.reduce((sum, l) => sum + l.balance, 0);
    const netWorth = totalAssets - totalLiabilities;

    return { totalAssets, totalLiabilities, netWorth };
}
