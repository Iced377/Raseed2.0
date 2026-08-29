"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createClient } from "@/lib/supabase/client";
import { Plus, X, DollarSign } from "lucide-react";
import { WizardControls } from "@/components/ui/wizard-controls";

interface Income {
    id?: string;
    name: string;
    amount: string;
    frequency: string;
    type: string;
    q1_start_month?: string;
}

export function IncomeStreams({ onNext, onBack }: { onNext: () => void, onBack: () => void }) {
    const [loading, setLoading] = useState(false);
    const [incomes, setIncomes] = useState<Income[]>([
        { name: "Primary Salary", amount: "", frequency: "monthly", type: "salary" }
    ]);
    const supabase = createClient();

    const [error, setError] = useState<string | null>(null);

    const safeMonth = (m: any) => {
        const val = parseInt(m);
        if (isNaN(val) || val < 1 || val > 12) return "1";
        return val.toString();
    };

    // Load existing data if any
    useEffect(() => {
        const loadData = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                const { data } = await supabase.from('income_streams').select('*').eq('user_id', user.id);
                if (data && data.length > 0) {
                    setIncomes(data.map((d: any) => ({
                        ...d,
                        amount: d.amount.toString(),
                        q1_start_month: safeMonth(d.q1_start_month) // FIX: Safe Load check
                    })));
                }
            }
        }
        loadData();
    }, []);

    const addIncome = () => {
        setIncomes([...incomes, { name: "", amount: "", frequency: "monthly", type: "side_hustle", q1_start_month: "1" }]); // FIX: Default 1
        setError(null);
    };

    const removeIncome = (index: number) => {
        const newIncomes = [...incomes];
        newIncomes.splice(index, 1);
        setIncomes(newIncomes);
        setError(null);
    };

    const updateIncome = (index: number, field: keyof Income, value: string) => {
        const newIncomes = [...incomes];
        newIncomes[index] = { ...newIncomes[index], [field]: value };
        setIncomes(newIncomes);
        setError(null);
    };

    const handleSave = async () => {
        setLoading(true);
        setError(null);
        const { data: { user } } = await supabase.auth.getUser();

        if (user) {
            // 1. Fetch existing IDs
            const { data: existingRecords, error: fetchError } = await supabase
                .from('income_streams')
                .select('id')
                .eq('user_id', user.id);

            if (fetchError) {
                setError("Sync failed (Fetch): " + fetchError.message);
                setLoading(false);
                return;
            }

            const existingIds = existingRecords?.map(r => r.id) || [];
            const currentIds = incomes.filter(i => i.id).map(i => i.id);

            // 2. Delete removed items securely
            const idsToDelete = existingIds.filter(id => !currentIds.includes(id));
            if (idsToDelete.length > 0) {
                const { error: deleteError } = await supabase.rpc('delete_financial_record_ids', {
                    table_name: 'income_streams',
                    ids: idsToDelete
                });

                if (deleteError) {
                    setError("Secure Delete failed: " + deleteError.message);
                    setLoading(false);
                    return;
                }
            }

            // 3. Upsert existing items (Updates)
            const recordsToUpdate = incomes.filter(i => i.id).map(i => ({
                id: i.id,
                user_id: user.id,
                name: i.name,
                amount: parseFloat(i.amount) || 0,
                frequency: i.frequency,
                type: i.type,
                q1_start_month: ['quarterly', 'annually'].includes(i.frequency) ? parseInt(i.q1_start_month || "1") : null
            }));

            if (recordsToUpdate.length > 0) {
                const { error: updateError } = await supabase.from('income_streams').upsert(recordsToUpdate);
                if (updateError) {
                    setError("Failed to update: " + updateError.message);
                    setLoading(false);
                    return;
                }
            }

            // 4. Insert new items (Creates)
            const recordsToInsert = incomes.filter(i => !i.id).map(i => ({
                user_id: user.id,
                name: i.name,
                amount: parseFloat(i.amount) || 0,
                frequency: i.frequency,
                type: i.type,
                q1_start_month: ['quarterly', 'annually'].includes(i.frequency) ? parseInt(i.q1_start_month || "1") : null
            }));

            if (recordsToInsert.length > 0) {
                const { error: insertError } = await supabase.from('income_streams').insert(recordsToInsert);
                if (insertError) {
                    setError("Failed to create: " + insertError.message);
                    setLoading(false);
                    return;
                }
            }

            onNext();
        }
        setLoading(false);
    };

    return (
        <div className="space-y-6">
            <div>

                <h2 className="text-2xl font-bold">Fuel for your future.</h2>
                <p className="text-zinc-400">Add all your income sources. Don't forget bonuses or side gigs.</p>
                {error && (
                    <div className="mt-4 p-4 bg-red-900/50 border border-red-800 rounded-lg text-red-200 text-sm">
                        {error}
                        <p className="mt-1 text-xs opacity-75">Tip: Run the database migration if you see a "missing column" error.</p>
                    </div>
                )}
            </div>

            <div className="flex flex-col gap-8">
                {incomes.map((income, index) => (
                    <div key={index} className="p-6 bg-zinc-900 border border-zinc-600 rounded-lg space-y-6 relative group">
                        <button
                            onClick={() => removeIncome(index)}
                            className="absolute top-2 right-2 text-zinc-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        >
                            <X className="h-4 w-4" />
                        </button>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Name</Label>
                                <Input
                                    value={income.name}
                                    onChange={(e) => updateIncome(index, "name", e.target.value)}
                                    placeholder="e.g. Google Salary"
                                    className="bg-zinc-950 border-zinc-800"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label>Type</Label>
                                <Select
                                    value={income.type}
                                    onValueChange={(v) => updateIncome(index, "type", v)}
                                >
                                    <SelectTrigger className="bg-zinc-950 border-zinc-800 cursor-pointer">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="salary">Salary</SelectItem>
                                        <SelectItem value="bonus">Bonus</SelectItem>
                                        <SelectItem value="side_hustle">Side Hustle</SelectItem>
                                        <SelectItem value="allowance">Allowance</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>
                                    {['variable', 'annually'].includes(income.frequency) ? "Est. Annual Amount" : "Amount"}
                                </Label>
                                <div className="relative">
                                    <DollarSign className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
                                    <Input
                                        type="number"
                                        value={income.amount}
                                        onChange={(e) => updateIncome(index, "amount", e.target.value)}
                                        className="pl-9 bg-zinc-950 border-zinc-800"
                                    />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label>Frequency</Label>
                                <Select
                                    value={income.frequency}
                                    onValueChange={(v) => updateIncome(index, "frequency", v)}
                                >
                                    <SelectTrigger className="bg-zinc-950 border-zinc-800 cursor-pointer">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="monthly">Monthly</SelectItem>
                                        <SelectItem value="quarterly">Quarterly</SelectItem>
                                        <SelectItem value="annually">Annually</SelectItem>
                                        <SelectItem value="weekly">Weekly</SelectItem>
                                        <SelectItem value="variable">Variable / Irregular</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        {['quarterly', 'annually'].includes(income.frequency) && (
                            <div className="space-y-2">
                                <Label>
                                    {income.frequency === 'quarterly' ? "When is Q1?" : "Payout Month"}
                                </Label>
                                <Select
                                    value={income.q1_start_month || "1"} // FIX: Render Default
                                    onValueChange={(v) => updateIncome(index, "q1_start_month", v)}
                                >
                                    <SelectTrigger className="bg-zinc-950 border-zinc-800 cursor-pointer">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="1">January</SelectItem>
                                        <SelectItem value="2">February</SelectItem>
                                        <SelectItem value="3">March</SelectItem>
                                        <SelectItem value="4">April</SelectItem>
                                        <SelectItem value="5">May</SelectItem>
                                        <SelectItem value="6">June</SelectItem>
                                        <SelectItem value="7">July</SelectItem>
                                        <SelectItem value="8">August</SelectItem>
                                        <SelectItem value="9">September</SelectItem>
                                        <SelectItem value="10">October</SelectItem>
                                        <SelectItem value="11">November</SelectItem>
                                        <SelectItem value="12">December</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        )}
                    </div>
                ))}
            </div>

            <Button onClick={addIncome} variant="outline" className="w-full border-dashed border-zinc-700 hover:border-zinc-500 hover:bg-zinc-900 text-zinc-400">
                <Plus className="mr-2 h-4 w-4" /> Add Stream
            </Button>

            <WizardControls
                onNext={handleSave}
                onBack={onBack}
                isStepComplete={incomes.length > 0 && incomes.every(i =>
                    i.name && i.amount && i.type && i.frequency &&
                    (!['quarterly', 'annually'].includes(i.frequency) || i.q1_start_month)
                )}
                loading={loading}
            />
        </div>
    );
}
