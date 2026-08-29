"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { useState, useEffect, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, X, RefreshCw, Wallet, AlertTriangle, CheckCircle2, Plane, Home, Car, Baby, Flag, Star, Trash2, Trophy } from "lucide-react";

interface Goal {
    id: string;
    title: string;
    target_amount: number;
    deadline_date: string;
    icon: string;
    priority: number;
    is_asset?: boolean;
    expected_return?: number;
    yield?: number;
    contribution_amount?: number;
    user_id?: string;
    is_system?: boolean;
}

interface LifestyleSculptorProps {
    spending: number;
    onSpendingChange: (val: number) => void;
    inflationRate: number;
    onInflationChange: (val: number) => void;
    expenseEvents: ExpenseEvent[];
    onEventsChange: (val: ExpenseEvent[]) => void;
    retirementAge?: number;
    onRetirementAgeChange?: (val: number) => void;
    // New props for goal management
    liquidAssets?: number;
    monthlySurplus?: number;
    initialGoals?: Goal[];
    compactMode?: boolean;
    initialAssets?: any[];
    monthlyActiveIncome?: number;
}

interface ExpenseEvent {
    id?: string;
    age: number;
    monthly_expenses: number;
}

const ICONS: Record<string, any> = {
    'plane': Plane,
    'house': Home,
    'car': Car,
    'baby': Baby,
    'retire': Flag,
    'trophy': Trophy,
    'star': Star
};

export function LifestyleSculptor({
    spending = 5000,
    onSpendingChange,
    inflationRate,
    onInflationChange,
    expenseEvents,
    onEventsChange,
    retirementAge = 65,
    onRetirementAgeChange,
    liquidAssets = 0,
    monthlySurplus = 0,
    initialGoals = [],
    compactMode = false,
    initialAssets = [],
    monthlyActiveIncome = 0
}: LifestyleSculptorProps) {
    const supabase = createClient();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // Goal Management State
    const [goals, setGoals] = useState<Goal[]>(initialGoals);
    const [isAddingGoal, setIsAddingGoal] = useState(false);
    const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [newGoal, setNewGoal] = useState({
        title: "", target: "", date: "", icon: "star",
        is_asset: false, expected_return: "", yield: "", contribution: ""
    });


    // Load Data (initial values from DB)
    useEffect(() => {
        const loadData = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                // Load Profile (Inflation, Spending, Retirement Age)
                const { data: profile } = await supabase.from('profiles').select('inflation_rate, monthly_expenses, retirement_age').eq('id', user.id).single();
                if (profile) {
                    if (profile.inflation_rate !== null) onInflationChange(Number(profile.inflation_rate));
                    if (profile.monthly_expenses !== null) onSpendingChange(Number(profile.monthly_expenses));
                    if (profile.retirement_age !== null && onRetirementAgeChange) onRetirementAgeChange(Number(profile.retirement_age));
                }

                // Load Expense Events
                const { data: events } = await supabase.from('expense_events').select('*').eq('user_id', user.id).order('age', { ascending: true });
                if (events) {
                    onEventsChange(events.map(e => ({
                        id: e.id,
                        age: e.age,
                        monthly_expenses: Number(e.monthly_expenses)
                    })));
                }
            }
            setLoading(false);
        };
        loadData();
    }, []); // Empty dependency array to run only once on mount

    // Auto-Save Logic (Debounced)
    useEffect(() => {
        // Don't save if still loading initial data
        if (loading) return;

        const saveChanges = async () => {
            setSaving(true);
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) {
                setSaving(false);
                return;
            }

            // 1. Save Profile (Inflation, Spending, Retirement Age)
            await supabase.from('profiles').update({
                inflation_rate: inflationRate,
                monthly_expenses: spending,
                retirement_age: retirementAge
            }).eq('id', user.id);

            // 2. Sync Events
            // Prepare events for upsert (all events in current state)
            const eventsToSync = expenseEvents.map(e => ({
                id: e.id, // If id is present, it will update; if not, it will insert (if configured correctly)
                user_id: user.id,
                age: e.age,
                monthly_expenses: e.monthly_expenses
            }));

            // Perform upsert for all events. Supabase upsert will insert if ID is new, update if ID exists.
            // For newly added events with client-generated UUIDs, this will insert them.
            if (eventsToSync.length > 0) {
                await supabase.from('expense_events').upsert(eventsToSync, { onConflict: 'id' });
            }

            // B. Delete events that are no longer in the local state
            const { data: dbEvents } = await supabase.from('expense_events').select('id').eq('user_id', user.id);
            if (dbEvents) {
                const currentIds = new Set(expenseEvents.filter(e => e.id).map(e => e.id));
                const toDelete = dbEvents.filter(d => !currentIds.has(d.id)).map(d => d.id);
                if (toDelete.length > 0) {
                    await supabase.from('expense_events').delete().in('id', toDelete);
                }
            }

            setSaving(false);
        };

        const timer = setTimeout(saveChanges, 1500); // 1.5s debounce
        return () => clearTimeout(timer);
    }, [spending, inflationRate, expenseEvents, retirementAge, loading]); // Dependencies for auto-save

    const handleAddEvent = () => {
        // Generate a client-side UUID for the new event.
        // This ID will be used for upserting and as a React key.
        const newEvent: ExpenseEvent = { id: crypto.randomUUID(), age: 60, monthly_expenses: spending };
        onEventsChange([...expenseEvents, newEvent]);
    };

    const handleRemoveEvent = (index: number) => {
        const newEvents = [...expenseEvents];
        newEvents.splice(index, 1);
        onEventsChange(newEvents);
    };

    const updateEvent = (index: number, field: keyof ExpenseEvent, val: number) => {
        const newEvents = [...expenseEvents];
        newEvents[index] = { ...newEvents[index], [field]: val };
        onEventsChange(newEvents);
    };

    // Goal gap analysis - Priority: 1) Income/Surplus, 2) Liquid Assets for shortfall
    const analysis = goals.reduce((acc, goal) => {
        const deadline = new Date(goal.deadline_date);
        const today = new Date();
        const monthsLeft = Math.max(1, (deadline.getFullYear() - today.getFullYear()) * 12 + (deadline.getMonth() - today.getMonth()));

        // Calculate how much monthly surplus can cover
        const monthlyReqForGoal = goal.target_amount / monthsLeft;

        // Check if surplus can fully cover the monthly requirement
        if (acc.remainingSurplus >= monthlyReqForGoal) {
            // Fully funded from income
            acc.remainingSurplus -= monthlyReqForGoal;
            return {
                ...acc,
                totalMonthlyFromIncome: acc.totalMonthlyFromIncome + monthlyReqForGoal,
                goalsCount: acc.goalsCount + 1
            };
        } else {
            // Partially funded from income, rest from liquid
            const fromIncome = Math.max(0, acc.remainingSurplus);
            acc.remainingSurplus = 0;

            // Remaining amount needed over the time period
            const remainingTotal = goal.target_amount - (fromIncome * monthsLeft);

            // Cover from liquid assets
            const fromLiquid = Math.min(remainingTotal, acc.remainingLiquid);
            acc.remainingLiquid -= fromLiquid;

            // Any unfunded portion requires additional monthly savings
            const stillNeeded = remainingTotal - fromLiquid;
            const additionalMonthlyReq = stillNeeded / monthsLeft;

            return {
                ...acc,
                totalMonthlyFromIncome: acc.totalMonthlyFromIncome + fromIncome,
                liquidUsed: acc.liquidUsed + fromLiquid,
                additionalRequired: acc.additionalRequired + additionalMonthlyReq,
                goalsCount: acc.goalsCount + 1
            };
        }
    }, {
        totalMonthlyFromIncome: 0,
        goalsCount: 0,
        liquidUsed: 0,
        remainingLiquid: liquidAssets,
        remainingSurplus: monthlySurplus,
        additionalRequired: 0
    });

    // Total monthly required = what's funded from income + additional shortfall  
    const totalRequired = goals.reduce((sum, g) => sum + (Number(g.contribution_amount) || 0), 0);
    const gap = Math.abs(monthlySurplus - totalRequired);
    const isBehind = monthlySurplus < totalRequired;

    // Portfolio Wealth Tracking 
    // Actual Value Today
    const totalActualValue = initialAssets.reduce((sum, a) => sum + (Number(a.monitor_value) || 0), 0);

    // Expected Value (Projected Year End Progress)
    // We calculate where the portfolio *should* be at the end of the current year 
    // to give a target for the current balances.
    const portfolioProgress = useMemo(() => {
        const annualIncome = monthlyActiveIncome * 12;
        const annualLifestyleExpenses = spending * 12;
        const annualNetSavings = Math.max(0, annualIncome - annualLifestyleExpenses); // Total possible savings from pocket

        // We distribute the annual net savings across all assets proportionally to their current value,
        // or just apply it globally at the end. For individual asset tracking, we divide it.
        const totalAssets = initialAssets.reduce((sum, a) => sum + (Number(a.monitor_value) || 0), 0);



        return initialAssets.map((asset, idx) => {
            const current = Number(asset.monitor_value) || 0;
            const growthRate = (Number(asset.expected_return) || 0) / 100;
            const isFixedYield = asset.is_fixed_yield === true;

            // If it's a fixed yield, the yield field is a dollar amount, not a percentage
            const yieldRate = isFixedYield ? 0 : (Number(asset.yield) || 0) / 100;
            const yieldAmount = isFixedYield ? (Number(asset.yield) || 0) : 0;

            const externalMonthly = Number(asset.contribution_amount_external) || 0;
            let annualExternalContrib = 0;
            const freq = asset.contribution_frequency || 'monthly';
            const mult = freq === 'weekly' ? 52 : freq === 'quarterly' ? 4 : freq === 'annually' ? 1 : 12;
            annualExternalContrib = externalMonthly * mult;

            // Share of the surplus cash (Active Income - Expenses) allocated to this asset based on weight
            const assetWeight = totalAssets > 0 ? (current / totalAssets) : (1 / initialAssets.length);
            const myShareOfSurplus = annualNetSavings * assetWeight;

            // Simple 1-year projection: Growth + Fixed Yield + My Share of Savings + External Money
            const expectedYearEnd = current * (1 + growthRate + yieldRate) + yieldAmount + myShareOfSurplus + annualExternalContrib;

            return {
                id: asset.id,
                name: asset.name,
                current,
                expectedYearEnd,
                progress: current > 0 ? (current / expectedYearEnd) * 100 : 0
            };
        });
    }, [initialAssets, monthlyActiveIncome, spending]);

    const totalExpectedYearEnd = portfolioProgress.reduce((sum: number, p: any) => sum + p.expectedYearEnd, 0);
    const totalWealthProgress = totalActualValue > 0 ? (totalActualValue / totalExpectedYearEnd) * 100 : 0;

    const currency = (val: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val);

    // Goal save/delete handlers
    const handleSaveGoal = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const payload = {
            user_id: user.id,
            title: newGoal.title,
            target_amount: parseFloat(newGoal.target || "0"),
            deadline_date: newGoal.date,
            icon: newGoal.icon,
            is_asset: newGoal.is_asset,
            expected_return: newGoal.is_asset ? parseFloat(newGoal.expected_return || "0") : 0,
            yield: newGoal.is_asset ? parseFloat(newGoal.yield || "0") : 0,
            contribution_amount: newGoal.is_asset ? parseFloat(newGoal.contribution || "0") : 0,
            priority: 1
        };

        let error;
        if (editingGoalId) {
            const { error: err } = await supabase.from('financial_goals').update(payload).eq('id', editingGoalId);
            error = err;
        } else {
            const { error: err } = await supabase.from('financial_goals').insert(payload);
            error = err;
        }

        if (!error) {
            setIsAddingGoal(false);
            setEditingGoalId(null);
            setNewGoal({ title: "", target: "", date: "", icon: "star", is_asset: false, expected_return: "", yield: "", contribution: "" });
            // Reload goals
            const { data } = await supabase.from('financial_goals').select('*').eq('user_id', user.id).order('deadline_date', { ascending: true });
            if (data) setGoals(data as any);
        }
    };

    const handleDeleteGoal = async (goalId?: string) => {
        const idToDelete = goalId || editingGoalId;
        if (!idToDelete) return;
        const { error } = await supabase.from('financial_goals').delete().eq('id', idToDelete);
        if (!error) {
            setIsAddingGoal(false);
            setEditingGoalId(null);
            setIsDeleting(false);
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                const { data } = await supabase.from('financial_goals').select('*').eq('user_id', user.id).order('deadline_date', { ascending: true });
                if (data) setGoals(data as any);
            }
        }
    };

    const startEditingGoal = (goal: Goal) => {
        setNewGoal({
            title: goal.title,
            target: goal.target_amount.toString(),
            date: goal.deadline_date,
            icon: goal.icon,
            is_asset: goal.is_asset || false,
            expected_return: (goal.expected_return || 0).toString(),
            yield: (goal.yield || 0).toString(),
            contribution: (goal.contribution_amount || 0).toString()
        });
        setEditingGoalId(goal.id);
        setIsAddingGoal(true);
    };

    // Load goals on mount
    useEffect(() => {
        const loadGoals = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                const { data } = await supabase.from('financial_goals').select('*').eq('user_id', user.id).order('deadline_date', { ascending: true });
                if (data) setGoals(data as any);
            }
        };
        loadGoals();
    }, []);

    return (
        <Card className="border-none bg-zinc-900/50 backdrop-blur-xl h-full min-h-[520px]">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-zinc-400 font-medium text-sm truncate">Life Sculptor</CardTitle>
                <div className="flex items-center gap-2">
                    {loading && <RefreshCw className="h-3 w-3 animate-spin text-zinc-500" />}
                    {!loading && saving && <RefreshCw className="h-3 w-3 animate-spin text-zinc-500" />}
                    {!loading && !saving && <span className="text-[10px] text-zinc-600 uppercase tracking-wider">Saved</span>}
                </div>
            </CardHeader>
            <CardContent className="flex flex-col h-full gap-6">
                {/* Goal Dashboard Section */}
                <div className="flex flex-col gap-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Liquid Pool */}
                        <div className="flex items-center gap-3 p-4 rounded-xl bg-zinc-950/50 border border-zinc-800">
                            <div className="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center">
                                <Wallet className="h-5 w-5 text-emerald-500" />
                            </div>
                            <div>
                                <div className="text-[10px] text-zinc-500 uppercase tracking-wider">Liquid Pool</div>
                                <div className="text-lg font-mono text-emerald-400">{currency(liquidAssets)}</div>
                            </div>
                        </div>

                        {/* On Track Status */}
                        <div className="flex items-center gap-3 p-4 rounded-xl bg-zinc-950/50 border border-zinc-800">
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isBehind ? 'bg-amber-500/10' : 'bg-green-500/10'}`}>
                                {isBehind ? <AlertTriangle className="h-5 w-5 text-amber-500" /> : <CheckCircle2 className="h-5 w-5 text-green-500" />}
                            </div>
                            <div>
                                <div className={`text-sm font-bold ${isBehind ? 'text-amber-500' : 'text-green-500'}`}>
                                    {isBehind ? "Behind" : "On Track"}
                                </div>
                                <div className="text-[10px] text-zinc-500">
                                    {isBehind ? `Need +${currency(gap)}/mo` : `+${currency(gap)} surplus`}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Performance Comparison - Dedicated Row */}
                    <div className="p-4 rounded-xl bg-zinc-950/50 border border-zinc-800 space-y-3">
                        <div className="flex justify-between items-center">
                            <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Monthly Performance vs Forecast Target</div>
                            <div className="text-sm font-mono">
                                <span className="text-white">{currency(monthlySurplus)}</span>
                                <span className="mx-2 text-zinc-600">/</span>
                                <span className="text-zinc-400">{currency(totalRequired)}</span>
                            </div>
                        </div>
                        <div className="relative h-3 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800">
                            <div
                                className={`h-full transition-all duration-1000 ${isBehind ? 'bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.3)]' : 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.3)]'}`}
                                style={{ width: `${Math.min(100, (monthlySurplus / (totalRequired || 1)) * 100)}%` }}
                            />
                        </div>
                        <div className="flex justify-between text-[9px] uppercase tracking-widest font-medium">
                            <span className="text-zinc-500">Current Contributions</span>
                            <span className="text-zinc-500 text-right">Target for Goals</span>
                        </div>
                    </div>

                    {/* Wealth Track - Dedicated Row */}
                    <div className="p-4 rounded-xl bg-zinc-950/50 border border-zinc-800 space-y-3" title="Matches the Forecast Table Year 1 Target">
                        <div className="flex justify-between items-center">
                            <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Portfolio Wealth vs Year-End Forecast</div>
                            <div className="text-sm font-mono">
                                <span className="text-white">{currency(totalActualValue)}</span>
                                <span className="mx-2 text-zinc-600">/</span>
                                <span className="text-zinc-400">{currency(totalExpectedYearEnd)}</span>
                            </div>
                        </div>
                        <div className="relative h-3 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800">
                            <div
                                className="h-full bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.3)] transition-all duration-1000"
                                style={{ width: `${Math.min(100, totalWealthProgress)}%` }}
                            />
                        </div>
                        <div className="flex justify-between text-[9px] uppercase tracking-widest font-medium">
                            <span className="text-zinc-500">Actual Total Assets</span>
                            <span className="text-zinc-500 text-right">Projected Year-End Target</span>
                        </div>
                    </div>

                    {/* Portfolio Momentum Breakdown */}
                    {initialAssets.length > 0 && (
                        <div className="p-4 rounded-xl bg-zinc-950/50 border border-zinc-800 space-y-4">
                            <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider flex items-center justify-between">
                                <span>Portfolio Momentum (Asset Performance)</span>
                                <span className="text-[10px] text-zinc-500 normal-case font-normal">Actual vs Year-End Target</span>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3">
                                {portfolioProgress.map((asset: any) => (
                                    <div key={asset.id} className="space-y-1.5">
                                        <div className="flex justify-between items-end">
                                            <span className="text-[11px] text-zinc-300 truncate max-w-[150px]">{asset.name}</span>
                                            <span className="text-[10px] font-mono text-zinc-500">
                                                {currency(asset.current)} <span className="mx-1 text-zinc-700">/</span> {currency(asset.expectedYearEnd)}
                                            </span>
                                        </div>
                                        <div className="h-1 bg-zinc-900 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-zinc-600 transition-all duration-1000"
                                                style={{ width: `${Math.min(100, asset.progress)}%` }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Sliders Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Monthly Expenses */}
                    <div className="space-y-4">
                        <div className="flex justify-between items-baseline">
                            <Label className="text-xs">Monthly Expenses</Label>
                            <span className="text-sm font-mono text-white">${spending.toLocaleString()}</span>
                        </div>
                        <Slider
                            min={1000} max={20000} step={100}
                            value={[spending]}
                            onValueChange={(v) => onSpendingChange(v[0])}
                        />
                    </div>

                    {/* Inflation Rate */}
                    <div className="space-y-4">
                        <div className="flex justify-between items-baseline">
                            <Label className="text-xs leading-tight">Inflation<br />Rate</Label>
                            <span className="text-sm font-mono text-zinc-400">{inflationRate}%</span>
                        </div>
                        <Slider
                            min={1.0} max={10.0} step={0.1}
                            value={[inflationRate]}
                            onValueChange={(v) => onInflationChange(v[0])}
                        />
                    </div>

                    {/* Retirement Age */}
                    <div className="space-y-4">
                        <div className="flex justify-between items-baseline">
                            <Label className="text-xs leading-tight">Retirement<br />Age</Label>
                            <span className="text-sm font-mono text-zinc-400">{retirementAge}</span>
                        </div>
                        <Slider
                            min={40} max={80} step={1}
                            value={[retirementAge || 65]}
                            onValueChange={(v) => onRetirementAgeChange && onRetirementAgeChange(v[0])}
                        />
                    </div>
                </div>

                {/* Future Expense Changes & Goals - Side by Side */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-zinc-800">
                    {/* Future Expense Changes */}
                    <div className="space-y-3">
                        <div className="flex justify-between items-center">
                            <Label className="text-xs">Future Expense Changes</Label>
                            <button onClick={handleAddEvent} className="h-6 w-6 rounded-full hover:bg-zinc-800 flex items-center justify-center">
                                <Plus className="h-4 w-4 text-zinc-400" />
                            </button>
                        </div>
                        <div className="space-y-2">
                            {expenseEvents.length === 0 && (
                                <p className="text-xs text-zinc-600 italic">No future changes planned.</p>
                            )}
                            {expenseEvents.map((event, index) => (
                                <div key={event.id || index} className="flex items-end gap-2 p-2 rounded-lg bg-zinc-950/50 border border-zinc-800">
                                    <div className="flex-1">
                                        <Label className="text-[10px] text-zinc-500">Age</Label>
                                        <Input
                                            type="number" value={event.age}
                                            onChange={(e) => updateEvent(index, 'age', Number(e.target.value))}
                                            className="h-7 bg-zinc-900 border-zinc-700 font-mono text-xs"
                                        />
                                    </div>
                                    <div className="flex-[2]">
                                        <Label className="text-[10px] text-zinc-500">New Monthly</Label>
                                        <Input
                                            type="number" value={event.monthly_expenses}
                                            onChange={(e) => updateEvent(index, 'monthly_expenses', Number(e.target.value))}
                                            className="h-7 bg-zinc-900 border-zinc-700 font-mono text-xs"
                                        />
                                    </div>
                                    <button onClick={() => handleRemoveEvent(index)} className="h-7 w-7 text-zinc-600 hover:text-red-400 flex items-center justify-center">
                                        <X className="h-4 w-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Goals Section */}
                    <div className="space-y-3">
                        <div className="flex justify-between items-center">
                            <Label className="text-xs">Financial Goals</Label>
                            <button
                                onClick={() => { setEditingGoalId(null); setNewGoal({ title: "", target: "", date: "", icon: "star", is_asset: false, expected_return: "", yield: "", contribution: "" }); setIsAddingGoal(true); }}
                                className="h-6 w-6 rounded-full hover:bg-zinc-800 flex items-center justify-center"
                            >
                                <Plus className="h-4 w-4 text-zinc-400" />
                            </button>
                        </div>

                        <div className="space-y-2">
                            {goals.length === 0 && (
                                <p className="text-xs text-zinc-600 italic">No goals set. Add your first goal!</p>
                            )}
                            {goals.map((goal) => {
                                const Icon = ICONS[goal.icon] || Star;
                                return (
                                    <div
                                        key={goal.id}
                                        className="flex items-center gap-2 p-2 rounded-lg bg-zinc-950/50 border border-zinc-800 hover:border-zinc-600 transition-colors"
                                    >
                                        <div
                                            onClick={() => startEditingGoal(goal)}
                                            className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer"
                                        >
                                            <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${goal.is_asset ? 'bg-amber-500/10' : 'bg-zinc-800'}`}>
                                                <Icon className={`h-4 w-4 ${goal.is_asset ? 'text-amber-400' : 'text-zinc-400'}`} />
                                            </div>
                                            <div className="min-w-0">
                                                <div className="font-medium text-sm text-white truncate">{goal.title}</div>
                                                <div className="text-[10px] text-zinc-500">
                                                    {currency(goal.target_amount)} by {new Date(goal.deadline_date).getFullYear()}
                                                    {goal.is_asset && <span className="text-amber-500 ml-2">+{goal.yield}% yield</span>}
                                                </div>
                                            </div>
                                        </div>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); handleDeleteGoal(goal.id); }}
                                            className="h-7 w-7 text-zinc-600 hover:text-red-400 flex items-center justify-center shrink-0"
                                        >
                                            <X className="h-4 w-4" />
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Bottom spacing for nav bar */}
                <div className="h-8" />
            </CardContent>

            {/* Goal Dialog */}
            <Dialog open={isAddingGoal} onOpenChange={setIsAddingGoal}>
                <DialogContent className="fixed left-[50%] top-[50%] z-50 w-full max-w-lg translate-x-[-50%] translate-y-[-50%] border border-zinc-700 bg-zinc-900/95 p-6 shadow-2xl sm:rounded-lg backdrop-blur-3xl">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-semibold text-white">{editingGoalId ? "Edit Goal" : "New Goal"}</DialogTitle>
                    </DialogHeader>

                    <div className="grid gap-4 py-4">
                        <div className="space-y-2">
                            <Label className="text-xs uppercase text-zinc-400">Goal Title</Label>
                            <Input value={newGoal.title} onChange={(e) => setNewGoal({ ...newGoal, title: e.target.value })} placeholder="e.g. Dream House" className="bg-zinc-950/50 border-zinc-800" />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label className="text-xs uppercase text-zinc-400">Amount</Label>
                                <Input type="number" value={newGoal.target} onChange={(e) => setNewGoal({ ...newGoal, target: e.target.value })} placeholder="50000" className="bg-zinc-950/50 border-zinc-800 font-mono" />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-xs uppercase text-zinc-400">Icon</Label>
                                <Select value={newGoal.icon} onValueChange={(v) => setNewGoal({ ...newGoal, icon: v })}>
                                    <SelectTrigger className="bg-zinc-950/50 border-zinc-800"><SelectValue /></SelectTrigger>
                                    <SelectContent className="bg-zinc-900 border-zinc-800">
                                        <SelectItem value="plane">✈️ Travel</SelectItem>
                                        <SelectItem value="house">🏠 House</SelectItem>
                                        <SelectItem value="car">🚗 Car</SelectItem>
                                        <SelectItem value="baby">👶 Family</SelectItem>
                                        <SelectItem value="retire">🏁 Retire</SelectItem>
                                        <SelectItem value="star">⭐ General</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label className="text-xs uppercase text-zinc-400">Target Date</Label>
                            <Input type="date" value={newGoal.date} onChange={(e) => setNewGoal({ ...newGoal, date: e.target.value })} className="bg-zinc-950/50 border-zinc-800" />
                        </div>

                        <div className="rounded-lg border border-zinc-800 p-3 space-y-3">
                            <div className="flex items-center justify-between">
                                <Label className="text-sm">Investment Asset?</Label>
                                <Switch checked={newGoal.is_asset} onCheckedChange={(c) => setNewGoal({ ...newGoal, is_asset: c })} />
                            </div>
                            <AnimatePresence>
                                {newGoal.is_asset && (
                                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="grid grid-cols-2 gap-3 overflow-hidden">
                                        <div className="space-y-1">
                                            <Label className="text-[10px] text-emerald-500">Growth %</Label>
                                            <Input type="number" value={newGoal.expected_return} onChange={(e) => setNewGoal({ ...newGoal, expected_return: e.target.value })} className="bg-zinc-900 border-zinc-800 h-8 text-sm" />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-[10px] text-emerald-500">Yield %</Label>
                                            <Input type="number" value={newGoal.yield} onChange={(e) => setNewGoal({ ...newGoal, yield: e.target.value })} className="bg-zinc-900 border-zinc-800 h-8 text-sm" />
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </div>

                    <div className="flex gap-3 pt-2">
                        {!isDeleting ? (
                            <>
                                {editingGoalId && (
                                    <button onClick={() => setIsDeleting(true)} className="btn-danger px-3"><Trash2 className="h-4 w-4" /></button>
                                )}
                                <button onClick={() => setIsAddingGoal(false)} className="btn-secondary flex-1">Cancel</button>
                                <button onClick={handleSaveGoal} className="btn-primary flex-[2]">{editingGoalId ? "Save" : "Create"}</button>
                            </>
                        ) : (
                            <div className="flex w-full items-center gap-2">
                                <span className="text-xs text-red-400 mr-auto">Delete this goal?</span>
                                <button onClick={() => setIsDeleting(false)} className="btn-secondary h-8 text-sm">Cancel</button>
                                <button onClick={() => handleDeleteGoal()} className="btn-danger h-8 text-xs">Confirm</button>
                            </div>
                        )}
                    </div>
                </DialogContent>
            </Dialog>
        </Card>
    );
}
