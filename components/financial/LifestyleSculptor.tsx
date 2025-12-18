"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, X, RefreshCw } from "lucide-react"; // Removed Save icon

interface LifestyleSculptorProps {
    spending: number;
    onSpendingChange: (val: number) => void;
    inflationRate: number;
    onInflationChange: (val: number) => void;
    expenseEvents: ExpenseEvent[];
    onEventsChange: (val: ExpenseEvent[]) => void;
    retirementAge?: number;
    onRetirementAgeChange?: (val: number) => void;
}

interface ExpenseEvent {
    id?: string; // ID is now optional, will be generated locally for new events
    age: number;
    monthly_expenses: number;
}

export function LifestyleSculptor({
    spending = 5000,
    onSpendingChange,
    inflationRate,
    onInflationChange,
    expenseEvents,
    onEventsChange,
    retirementAge = 65,
    onRetirementAgeChange
}: LifestyleSculptorProps) {
    const supabase = createClient();
    const [loading, setLoading] = useState(true); // Still need this for initial load
    const [saving, setSaving] = useState(false);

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

    return (
        <Card className="border-none bg-zinc-900/50 backdrop-blur-xl">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-zinc-400 font-medium text-sm">Lifestyle Sculptor</CardTitle>
                <div className="flex items-center gap-2">
                    {loading && <RefreshCw className="h-3 w-3 animate-spin text-zinc-500" />}
                    {!loading && saving && <RefreshCw className="h-3 w-3 animate-spin text-zinc-500" />}
                    {!loading && !saving && <span className="text-[10px] text-zinc-600 uppercase tracking-wider">Saved</span>}
                </div>
            </CardHeader>
            <CardContent className="space-y-8 pt-0">
                {/* 1. Current Monthly Expenses */}
                <div className="space-y-4">
                    <div className="flex justify-between items-baseline">
                        <Label>Current Monthly Expenses</Label>
                        <span className="text-lg font-mono text-white">${spending.toLocaleString()}</span>
                    </div>
                    <Slider
                        min={1000}
                        max={20000}
                        step={100}
                        value={[spending]}
                        onValueChange={(v) => onSpendingChange(v[0])}
                        className="py-2"
                    />
                    <p className="text-xs text-zinc-500">
                        Baseline spending today. This will grow with inflation automatically.
                    </p>
                </div>

                {/* 2. Inflation Rate */}
                <div className="space-y-4 pt-4 border-t border-zinc-800">
                    <div className="flex justify-between items-baseline">
                        <Label>Expected Inflation Rate</Label>
                        <span className="text-sm font-mono text-zinc-400">{inflationRate}%</span>
                    </div>
                    <Slider
                        min={1.0}
                        max={10.0}
                        step={0.1}
                        value={[inflationRate]}
                        onValueChange={(v) => onInflationChange(v[0])}
                        className="py-2"
                    />
                </div>

                {/* 3. Retirement Age */}
                <div className="space-y-4 pt-4 border-t border-zinc-800">
                    <div className="flex justify-between items-baseline">
                        <Label>Target Retirement Age</Label>
                        <span className="text-sm font-mono text-zinc-400">{retirementAge}</span>
                    </div>
                    <Slider
                        min={40}
                        max={80}
                        step={1}
                        value={[retirementAge || 65]}
                        onValueChange={(v) => onRetirementAgeChange && onRetirementAgeChange(v[0])}
                        className="py-2"
                    />
                    <p className="text-xs text-zinc-500">
                        The age you plan to stop active work. This sets your timeline goal.
                    </p>
                </div>

                {/* 4. Future Expense Adjustments */}
                <div className="space-y-3 pt-4 border-t border-zinc-800">
                    <div className="flex justify-between items-center">
                        <Label>Future Expense Changes</Label>
                        <Button onClick={handleAddEvent} size="icon" variant="ghost" className="h-6 w-6 rounded-full hover:bg-zinc-800">
                            <Plus className="h-4 w-4 text-zinc-400" />
                        </Button>
                    </div>

                    <div className="space-y-3">
                        {expenseEvents.length === 0 && (
                            <p className="text-xs text-zinc-600 italic">No future changes planned.</p>
                        )}
                        {expenseEvents.map((event, index) => (
                            <div key={event.id || index} className="flex items-end gap-3 p-3 rounded-lg bg-zinc-950/50 border border-zinc-800 animate-in fade-in slide-in-from-top-1">
                                <div className="space-y-1 flex-1">
                                    <Label className="text-xs text-zinc-500">At Age</Label>
                                    <Input
                                        type="number"
                                        value={event.age}
                                        onChange={(e) => updateEvent(index, 'age', Number(e.target.value))}
                                        className="h-8 bg-zinc-900 border-zinc-700 font-mono text-sm"
                                    />
                                </div>
                                <div className="space-y-1 flex-[2]">
                                    <Label className="text-xs text-zinc-500">New Monthly Spend (Today's Value)</Label>
                                    <Input
                                        type="number"
                                        value={event.monthly_expenses}
                                        onChange={(e) => updateEvent(index, 'monthly_expenses', Number(e.target.value))}
                                        className="h-8 bg-zinc-900 border-zinc-700 font-mono text-sm"
                                    />
                                </div>
                                <Button
                                    onClick={() => handleRemoveEvent(index)}
                                    size="icon"
                                    variant="ghost"
                                    className="h-8 w-8 text-zinc-600 hover:text-red-400"
                                >
                                    <X className="h-4 w-4" />
                                </Button>
                            </div>
                        ))}
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
