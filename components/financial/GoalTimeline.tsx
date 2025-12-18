"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Plane, Home, Car, Baby, Flag, Star, Wallet, Target, AlertTriangle, CheckCircle2, Trash2, Trophy } from "lucide-react";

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
    is_life_event?: boolean;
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

export function GoalTimeline({
    monthlySurplus = 5000,
    liquidAssets = 0,
    fiDate = null,
    expenseEvents = [],
    currentAge = 30,
    retirementAge = 65
}: {
    monthlySurplus?: number,
    liquidAssets?: number,
    fiDate?: Date | null,
    expenseEvents?: { age: number, monthly_expenses: number }[],
    currentAge?: number,
    retirementAge?: number
}) {
    const [goals, setGoals] = useState<Goal[]>([]);
    const [loading, setLoading] = useState(true);
    const [isAdding, setIsAdding] = useState(false);

    // Form State
    const [newGoal, setNewGoal] = useState({
        title: "", target: "", date: "", icon: "star",
        is_asset: false, expected_return: "", yield: "", contribution: ""
    });
    const [isDeleting, setIsDeleting] = useState(false);

    const supabase = createClient();

    const loadGoals = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
            const { data } = await supabase.from('financial_goals').select('*').eq('user_id', user.id).order('deadline_date', { ascending: true });
            if (data) setGoals(data);
        }
        setLoading(false);
    };

    useEffect(() => {
        loadGoals();
    }, []);

    // ... (GAP ANALYSIS - unchanged)
    // Re-verify gap analysis isn't broken by omitting it here in replacement content if not replacing whole file
    // The prompt says "EndLine: 208", so I need to be careful not to delete the analysis logic if I am replacing a large block.
    // Actually, I can just replace the signature and the sortedGoals logic?
    // Let's replace from the signature down to the handleGoalClick to be safe and insert the logic.

    // Wait, the tool only accepts a contiguous block. I need to keep the analysis logic intact or include it.
    // I will rewrite the signature and the sortedGoals part.
    // I will SKIP the analysis logic replacement if strictly not needed, but since it's in the middle, I might need to include it or split the edit.
    // Splitting is better. BUT I need to inject props first.

    // Let's do the props update first.
    // ... (I will use the tool response to guide me. )
    // actually, I'll update the whole top section to ensuring props are there.
    // Then I'll update the sortedGoals section.

    // Strategy: Update Props first.
    // Then update sortedGoals logic.

    // Actually, I can do it in one go if I include the analysis logic. It's about 50 lines.
    // It's safer to use MULTI_REPLACE if I want to target specific areas.
    // Let's use MULTI_REPLACE.


    // --- GAP ANALYSIS ENGINE (Correct logic from Step 1896 restored) ---
    const analysis = goals.reduce((acc, goal) => {
        const deadline = new Date(goal.deadline_date);
        const today = new Date();
        const monthsLeft = Math.max(1, (deadline.getFullYear() - today.getFullYear()) * 12 + (deadline.getMonth() - today.getMonth()));

        let amountNeeded = goal.target_amount;
        let usedLiquid = 0;

        // Apply liquid assets to earliest goals first
        if (acc.remainingLiquid > 0) {
            const cover = Math.min(amountNeeded, acc.remainingLiquid);
            amountNeeded -= cover;
            acc.remainingLiquid -= cover;
            usedLiquid = cover;
        }

        const monthlyReq = amountNeeded / monthsLeft;

        return {
            totalRequired: acc.totalRequired + monthlyReq,
            goalsCount: acc.goalsCount + 1,
            liquidUsed: acc.liquidUsed + usedLiquid,
            remainingLiquid: acc.remainingLiquid
        };
    }, { totalRequired: 0, goalsCount: 0, liquidUsed: 0, remainingLiquid: liquidAssets });

    const [editingId, setEditingId] = useState<string | null>(null);
    const isBehind = analysis.totalRequired > monthlySurplus;
    const gap = Math.abs(monthlySurplus - analysis.totalRequired);

    const handleSaveGoal = async () => {
        setLoading(true);
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
            console.error("No authenticated user found");
            setLoading(false);
            return;
        }

        if (!newGoal.title || !newGoal.date) {
            alert("Please fill in Goal Title and Deadline");
            setLoading(false);
            return;
        }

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
            priority: 1 // Default priority
        };

        try {
            let error;
            if (editingId) {
                const { error: err } = await supabase.from('financial_goals').update(payload).eq('id', editingId);
                error = err;
            } else {
                const { error: err } = await supabase.from('financial_goals').insert(payload);
                error = err;
            }

            if (error) {
                console.error("Supabase Error:", error);
                alert("Failed to save goal: " + error.message);
            } else {
                setIsAdding(false);
                setEditingId(null);
                setNewGoal({ title: "", target: "", date: "", icon: "star", is_asset: false, expected_return: "", yield: "", contribution: "" });
                loadGoals();
            }
        } catch (e) {
            console.error("Unexpected error:", e);
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteGoal = async () => {
        if (!editingId) return;
        setLoading(true);
        const { error } = await supabase.from('financial_goals').delete().eq('id', editingId);

        if (error) {
            console.error("Delete Error:", error);
            alert("Failed to delete goal: " + error.message);
        } else {
            setIsAdding(false);
            setEditingId(null);
            setIsDeleting(false);
            setNewGoal({ title: "", target: "", date: "", icon: "star", is_asset: false, expected_return: "", yield: "", contribution: "" });
            loadGoals();
        }
        setLoading(false);
    };

    const sortedGoals = [...goals];

    if (fiDate) {
        // Add Freedom Flag (Trophy)
        sortedGoals.push({
            id: 'freedom-flag',
            user_id: 'system',
            title: 'Financial Freedom',
            target_amount: 0,
            deadline_date: fiDate.toISOString(),
            icon: 'trophy',
            is_asset: false,
            expected_return: 0,
            yield: 0,
            contribution_amount: 0,
            priority: 0,
            is_system: true
        });
    }

    // Add Retirement Party
    if (retirementAge > currentAge) {
        const yearsUntil = retirementAge - currentAge;
        const retireDate = new Date();
        retireDate.setFullYear(retireDate.getFullYear() + yearsUntil);

        sortedGoals.push({
            id: 'retirement-party',
            user_id: 'system',
            title: `Retirement Age (${retirementAge})`,
            target_amount: 0,
            deadline_date: retireDate.toISOString(),
            icon: 'retire',
            is_asset: false,
            expected_return: 0,
            yield: 0,
            contribution_amount: 0,
            priority: 0,
            is_system: true
        });
    }

    // Add Life Events (e.g. Retirement)
    expenseEvents.forEach(event => {
        if (event.age > currentAge) {
            const yearsUntil = event.age - currentAge;
            const eventDate = new Date();
            eventDate.setFullYear(eventDate.getFullYear() + yearsUntil);

            sortedGoals.push({
                id: `evt-${event.age}`,
                user_id: 'system',
                title: `Age ${event.age} Milestone`,
                target_amount: event.monthly_expenses, // Show the new expense level?
                deadline_date: eventDate.toISOString(),
                icon: 'retire', // Use flag or wallet? "retire" maps to Wallet in ICONS.
                is_asset: false,
                expected_return: 0,
                yield: 0,
                contribution_amount: 0,
                priority: 0,
                is_system: true,
                is_life_event: true // distinguishing flag
            });
        }
    });

    // Sort by Date
    sortedGoals.sort((a, b) => new Date(a.deadline_date).getTime() - new Date(b.deadline_date).getTime());

    // Render Logic Helper
    const getIcon = (iconName: string, isSystemGoal: boolean = false) => {
        switch (iconName) {
            case 'plane': return <Plane className="h-5 w-5" />;
            case 'house': return <Home className="h-5 w-5" />;
            case 'car': return <Car className="h-5 w-5" />;
            case 'baby': return <Baby className="h-5 w-5" />;
            case 'trophy': return <Trophy className={`h-5 w-5 ${isSystemGoal ? 'text-amber-400 fill-amber-400/20' : ''}`} />;
            case 'retire': return <Flag className="h-5 w-5 text-zinc-100" />;
            default: return <Star className="h-5 w-5" />;
        }
    }

    const handleGoalClick = (goal: Goal) => {
        if (goal.is_system) return; // Ignore clicks on system flag
        startEditing(goal);
    };

    const startEditing = (goal: Goal) => {
        setIsDeleting(false); // Reset delete state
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
        setEditingId(goal.id);
        setIsAdding(true);
    };

    const currency = (val: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val);

    return (
        <Card className="border-none bg-zinc-900/50 backdrop-blur-xl md:col-span-2 overflow-hidden relative">
            {/* Background Gradients for Time Periods */}
            <div className="absolute inset-0 flex pointer-events-none opacity-10">
                <div className="flex-1 bg-blue-500/20" /> {/* Short Term */}
                <div className="flex-1 bg-purple-500/20" /> {/* Medium Term */}
                <div className="flex-1 bg-emerald-500/20" /> {/* Long Term */}
            </div>

            <CardHeader className="flex flex-row items-center justify-between z-10 relative">
                <CardTitle className="text-zinc-400 font-medium text-sm flex items-center gap-2">
                    <Target className="h-4 w-4" /> Financial Goals & Timeline
                </CardTitle>
                <div className="flex items-center gap-4">
                    {/* Legend */}
                    <div className="hidden md:flex gap-4 text-[10px] text-zinc-500 uppercase tracking-widest">
                        <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-blue-900" /> Short Term (0-3y)</span>
                        <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-purple-900" /> Medium Term (3-6y)</span>
                        <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-emerald-900" /> Long Term (6y+)</span>
                    </div>

                    <Dialog open={isAdding} onOpenChange={setIsAdding}>
                        <DialogTrigger asChild>
                            <Button size="sm" variant="outline" className="h-8 border-dashed border-zinc-700 hover:bg-zinc-800 text-zinc-400">
                                <Plus className="h-3 w-3 mr-1" /> Add Goal
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="fixed left-[50%] top-[50%] z-50 grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border border-zinc-700 bg-zinc-900/95 p-6 shadow-2xl duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-lg backdrop-blur-3xl">
                            <DialogHeader>
                                <DialogTitle className="text-xl font-semibold tracking-tight text-white">{editingId ? "Edit Goal" : "New Financial Goal"}</DialogTitle>
                            </DialogHeader>

                            <div className="grid gap-6 py-4">
                                {/* Title Group */}
                                <div className="space-y-2">
                                    <Label htmlFor="title" className="text-xs uppercase font-bold text-zinc-400 tracking-wider">Goal Title</Label>
                                    <Input
                                        id="title"
                                        value={newGoal.title}
                                        onChange={(e) => setNewGoal({ ...newGoal, title: e.target.value })}
                                        placeholder="e.g. Dream Beach House"
                                        className="bg-zinc-950/50 border-zinc-800 focus:border-blue-500 h-11 text-base"
                                    />
                                </div>

                                {/* Amount & Icon Grid */}
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="target" className="text-xs uppercase font-bold text-zinc-400 tracking-wider">Target Amount</Label>
                                        <div className="relative">
                                            <span className="absolute left-3 top-3 text-zinc-500">$</span>
                                            <Input
                                                id="target"
                                                type="number"
                                                value={newGoal.target}
                                                onChange={(e) => setNewGoal({ ...newGoal, target: e.target.value })}
                                                placeholder="50000"
                                                className="bg-zinc-950/50 border-zinc-800 pl-7 h-11 text-base font-mono"
                                            />
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="icon" className="text-xs uppercase font-bold text-zinc-400 tracking-wider">Icon</Label>
                                        <Select value={newGoal.icon} onValueChange={(v) => setNewGoal({ ...newGoal, icon: v })}>
                                            <SelectTrigger id="icon" className="bg-zinc-950/50 border-zinc-800 h-11">
                                                <SelectValue />
                                            </SelectTrigger>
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

                                {/* Date */}
                                <div className="space-y-2">
                                    <Label htmlFor="date" className="text-xs uppercase font-bold text-zinc-400 tracking-wider">Target Date</Label>
                                    <Input
                                        id="date"
                                        type="date"
                                        value={newGoal.date}
                                        onChange={(e) => setNewGoal({ ...newGoal, date: e.target.value })}
                                        className="bg-zinc-950/50 border-zinc-800 h-11 text-base w-full block"
                                    />
                                </div>

                                {/* Asset Logic Container */}
                                <div className="rounded-xl border border-zinc-800 bg-zinc-950/30 p-4 space-y-4">
                                    <div className="flex items-center justify-between">
                                        <div className="space-y-0.5">
                                            <Label htmlFor="is-asset" className="text-sm font-semibold text-white">Investment Asset</Label>
                                            <div className="text-[10px] text-zinc-500">Will this goal generate income or grow in value?</div>
                                        </div>
                                        <Switch
                                            id="is-asset"
                                            checked={newGoal.is_asset}
                                            onCheckedChange={(c) => setNewGoal({ ...newGoal, is_asset: c })}
                                        />
                                    </div>

                                    <AnimatePresence>
                                        {newGoal.is_asset && (
                                            <motion.div
                                                initial={{ height: 0, opacity: 0 }}
                                                animate={{ height: "auto", opacity: 1 }}
                                                exit={{ height: 0, opacity: 0 }}
                                                className="space-y-4 overflow-hidden pt-2 border-t border-zinc-800/50 border-dashed"
                                            >
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div className="space-y-2">
                                                        <Label className="text-[10px] uppercase font-bold text-emerald-500 tracking-wider">Growth %</Label>
                                                        <Input
                                                            type="number"
                                                            value={newGoal.expected_return}
                                                            onChange={(e) => setNewGoal({ ...newGoal, expected_return: e.target.value })}
                                                            placeholder="3.0"
                                                            className="bg-zinc-900 border-zinc-800 h-9 text-sm"
                                                        />
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label className="text-[10px] uppercase font-bold text-emerald-500 tracking-wider">Yield %</Label>
                                                        <Input
                                                            type="number"
                                                            value={newGoal.yield}
                                                            onChange={(e) => setNewGoal({ ...newGoal, yield: e.target.value })}
                                                            placeholder="5.0"
                                                            className="bg-zinc-900 border-zinc-800 h-9 text-sm"
                                                        />
                                                    </div>
                                                </div>
                                                <div className="space-y-2">
                                                    <Label className="text-[10px] uppercase font-bold text-red-400 tracking-wider">Monthly Maintenance ($)</Label>
                                                    <Input
                                                        type="number"
                                                        value={newGoal.contribution}
                                                        onChange={(e) => setNewGoal({ ...newGoal, contribution: e.target.value })}
                                                        placeholder="200"
                                                        className="bg-zinc-900 border-zinc-800 h-9 text-sm"
                                                    />
                                                </div>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>
                            </div>

                            <div className="flex gap-3 pt-2">
                                {!isDeleting ? (
                                    <>
                                        {editingId && (
                                            <Button
                                                variant="ghost"
                                                onClick={() => setIsDeleting(true)}
                                                className="border-none hover:bg-red-500/10 hover:text-red-500 px-3 shrink-0"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        )}
                                        <Button variant="outline" onClick={() => setIsAdding(false)} className="flex-1 border-zinc-700 hover:bg-zinc-800 hover:text-white">
                                            Cancel
                                        </Button>
                                        <Button onClick={handleSaveGoal} className="flex-[2] bg-gradient-to-r from-blue-600 to-emerald-600 hover:from-blue-500 hover:to-emerald-500 text-white font-semibold shadow-lg shadow-blue-900/20 rounded-md">
                                            {editingId ? "Save Changes" : "Create Goal"}
                                        </Button>
                                    </>
                                ) : (
                                    <div className="flex w-full items-center gap-2 animate-in fade-in slide-in-from-right-4 duration-200">
                                        <span className="text-xs text-red-400 font-medium mr-auto">Delete this goal?</span>
                                        <Button
                                            variant="ghost"
                                            onClick={() => setIsDeleting(false)}
                                            className="h-8 text-zinc-400 hover:text-white"
                                        >
                                            Cancel
                                        </Button>
                                        <Button
                                            onClick={handleDeleteGoal}
                                            className="bg-red-600 hover:bg-red-700 text-white h-8 text-xs font-bold"
                                        >
                                            Confirm Delete
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </DialogContent>
                    </Dialog>
                </div>
            </CardHeader>

            <CardContent className="space-y-8 z-10 relative">
                {/* Liquid Assets Badge */}
                <div className="absolute top-0 right-6 bg-zinc-900/80 border border-emerald-500/20 px-3 py-1 rounded-full flex items-center gap-2 z-20">
                    <Wallet className="h-3 w-3 text-emerald-500" />
                    <span className="text-[10px] text-zinc-400">LIQUID POOL</span>
                    <span className="text-xs font-mono text-emerald-400">{currency(liquidAssets)}</span>
                </div>
                {/* TIMELINE ANIMATION */}
                <div className="relative h-24 flex items-center mt-4">
                    {/* The River Line */}
                    <div className="absolute left-0 right-0 h-1 bg-zinc-800 rounded-full" />
                    <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: "100%" }}
                        transition={{ duration: 1.5, ease: "easeInOut" }}
                        className="absolute left-0 h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-emerald-500 rounded-full"
                    />

                    {/* Nodes */}
                    <AnimatePresence>
                        {sortedGoals.map((goal, index) => {
                            const Icon = ICONS[goal.icon] || Star;
                            const leftPos = Math.min(90, Math.max(5, (index + 1) * (90 / (sortedGoals.length + 1)))) + "%";

                            return (
                                <motion.div
                                    key={goal.id}
                                    initial={{ scale: 0, opacity: 0, y: 20 }}
                                    animate={{ scale: 1, opacity: 1, y: 0 }}
                                    transition={{ delay: 0.5 + (index * 0.2), type: "spring" }}
                                    style={{ left: leftPos }}
                                    className="absolute transform -translate-x-1/2 flex flex-col items-center group cursor-pointer"
                                    onClick={() => handleGoalClick(goal)}
                                >
                                    <div className={`w-10 h-10 rounded-full bg-zinc-900 border-2 ${goal.is_asset ? 'border-amber-400/50' : goal.is_life_event ? 'border-purple-500/50' : 'border-white/10'} flex items-center justify-center shadow-xl group-hover:border-blue-400 group-hover:scale-110 transition-all z-20`}>
                                        <Icon className={`h-4 w-4 ${goal.is_asset ? 'text-amber-400' : goal.is_life_event ? 'text-purple-400' : 'text-white'}`} />
                                    </div>
                                    <div className="mt-4 text-center opacity-0 group-hover:opacity-100 transition-opacity absolute top-8 w-32 bg-zinc-900/90 p-2 rounded border border-zinc-800 backdrop-blur-md z-30 pointer-events-none">
                                        <div className="font-bold text-xs text-white">{goal.title}</div>
                                        <div className="text-[10px] text-zinc-400">{currency(goal.target_amount)}</div>
                                        <div className="text-[10px] text-zinc-500">{new Date(goal.deadline_date).getFullYear()}</div>
                                        {goal.is_asset && <div className="text-[10px] text-amber-500 font-bold mt-1">Asset: +{goal.yield}% Yield</div>}
                                        {goal.is_life_event && <div className="text-[10px] text-purple-400 font-bold mt-1">New Monthly Spend: {currency(goal.target_amount)}</div>}
                                    </div>
                                    {/* Date Label below line */}
                                    <div className="absolute top-12 text-[10px] text-zinc-500 font-mono">
                                        {new Date(goal.deadline_date).getFullYear()}
                                    </div>
                                </motion.div>
                            );
                        })}
                    </AnimatePresence>
                </div>

                {/* GAP ANALYSIS DASHBOARD */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-white/5">
                    <div className="bg-zinc-950/50 rounded-lg p-4 flex flex-col justify-center">
                        <div className="text-zinc-400 text-xs uppercase tracking-wider mb-1">Total Monthly Contribution Needed</div>
                        <div className="text-2xl font-bold text-white flex items-baseline gap-2">
                            {currency(analysis.totalRequired)}
                            <span className="text-sm font-normal text-zinc-500">/mo</span>
                        </div>
                        <div className="h-1 bg-zinc-800 rounded-full mt-3 overflow-hidden">
                            <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: Math.min(100, (monthlySurplus / analysis.totalRequired) * 100) + "%" }}
                                className={`h-full ${isBehind ? 'bg-red-500' : 'bg-green-500'}`}
                            />
                        </div>
                        <div className="flex justify-between mt-1 text-[10px] text-zinc-500">
                            <span>{goals.length} Goals Active</span>
                            <span>{Math.round((monthlySurplus / (analysis.totalRequired || 1)) * 100)}% Funded (Cash flow)</span>
                        </div>
                        <div className="text-[10px] text-zinc-600 mt-1 text-right">
                            Linked {currency(analysis.liquidUsed)} from Cash
                        </div>
                    </div>

                    <div className="bg-zinc-950/50 rounded-lg p-4 flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${isBehind ? 'bg-amber-500/10 text-amber-500' : 'bg-green-500/10 text-green-500'}`}>
                            {isBehind ? <AlertTriangle className="h-6 w-6" /> : <CheckCircle2 className="h-6 w-6" />}
                        </div>
                        <div>
                            <div className={`font-bold ${isBehind ? 'text-amber-500' : 'text-green-500'}`}>
                                {isBehind ? "Behind Schedule" : "On Track"}
                            </div>
                            <div className="text-xs text-zinc-400 mt-1">
                                {isBehind
                                    ? `You need an extra ${currency(gap)}/mo to hit all targets.`
                                    : `You have a ${currency(monthlySurplus - analysis.totalRequired)}/mo surplus!`
                                }
                            </div>
                        </div>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
