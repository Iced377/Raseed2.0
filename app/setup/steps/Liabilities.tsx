"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createClient } from "@/lib/supabase/client";
import { Plus, X, CreditCard, DollarSign, Percent } from "lucide-react";
import { WizardControls } from "@/components/ui/wizard-controls";

interface Liability {
    id?: string;
    name: string;
    type: string;
    balance: string;
    interest_rate: string;
    monthly_payment: string;
}

export function Liabilities({ onNext, onBack }: { onNext: () => void, onBack: () => void }) {
    const [loading, setLoading] = useState(false);
    const [liabilities, setLiabilities] = useState<Liability[]>([]);
    const supabase = createClient();

    useEffect(() => {
        const loadData = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                const { data } = await supabase.from('liabilities').select('*').eq('user_id', user.id);
                if (data && data.length > 0) {
                    setLiabilities(data.map((d: any) => ({
                        ...d,
                        balance: d.balance.toString(),
                        interest_rate: d.interest_rate?.toString() || "",
                        monthly_payment: d.monthly_payment?.toString() || ""
                    })));
                }
            }
        }
        loadData();
    }, []);

    const addLiability = () => {
        setLiabilities([...liabilities, { name: "", type: "loan", balance: "", interest_rate: "5.0", monthly_payment: "" }]);
    };

    const removeLiability = (index: number) => {
        const newLiabilities = [...liabilities];
        newLiabilities.splice(index, 1);
        setLiabilities(newLiabilities);
    };

    const updateLiability = (index: number, field: keyof Liability, value: string) => {
        const newLiabilities = [...liabilities];
        newLiabilities[index] = { ...newLiabilities[index], [field]: value };
        setLiabilities(newLiabilities);
    };

    const [error, setError] = useState<string | null>(null);

    // ... (loadData effect)

    // ... (add/remove/update functions)

    const handleSave = async () => {
        setLoading(true);
        setError(null);
        const { data: { user } } = await supabase.auth.getUser();

        if (user) {
            // 1. Get existing
            const { data: existingRecords, error: fetchError } = await supabase.from('liabilities').select('id').eq('user_id', user.id);

            if (fetchError) {
                setError("Sync failed (Fetch): " + fetchError.message);
                setLoading(false);
                return;
            }

            const existingIds = existingRecords?.map(r => r.id) || [];
            const currentIds = liabilities.filter(l => l.id).map(l => l.id);

            // 2. Delete removals securely via RPC
            const idsToDelete = existingIds.filter(id => !currentIds.includes(id));
            if (idsToDelete.length > 0) {
                // Use RPC to bypass potential RLS silence
                const { error: deleteError } = await supabase.rpc('delete_financial_record_ids', {
                    table_name: 'liabilities',
                    ids: idsToDelete
                });

                if (deleteError) {
                    setError("Secure Delete failed: " + deleteError.message);
                    setLoading(false);
                    return;
                }
            }

            // 3. Upsert existing items (Updates)
            const recordsToUpdate = liabilities.filter(l => l.id).map(l => ({
                id: l.id,
                user_id: user.id,
                name: l.name,
                type: l.type,
                balance: parseFloat(l.balance) || 0,
                interest_rate: parseFloat(l.interest_rate) || 0,
                monthly_payment: parseFloat(l.monthly_payment) || 0
            }));

            if (recordsToUpdate.length > 0) {
                const { error: updateError } = await supabase.from('liabilities').upsert(recordsToUpdate);
                if (updateError) {
                    setError("Failed to update: " + updateError.message);
                    setLoading(false);
                    return;
                }
            }

            // 4. Insert new items (Creates)
            const recordsToInsert = liabilities.filter(l => !l.id).map(l => ({
                user_id: user.id,
                name: l.name,
                type: l.type,
                balance: parseFloat(l.balance) || 0,
                interest_rate: parseFloat(l.interest_rate) || 0,
                monthly_payment: parseFloat(l.monthly_payment) || 0
            }));

            if (recordsToInsert.length > 0) {
                const { error: insertError } = await supabase.from('liabilities').insert(recordsToInsert);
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
                <h2 className="text-2xl font-bold">The Anchors.</h2>
                <p className="text-zinc-400">Track what you owe so we can plan how to eliminate it.</p>
                {error && (
                    <div className="mt-4 p-4 bg-red-900/50 border border-red-800 rounded-lg text-red-200 text-sm">
                        {error}
                    </div>
                )}
            </div>

            <div className="flex flex-col gap-8">
                {liabilities.length === 0 && (
                    <div className="text-center py-8 text-zinc-500 border border-dashed border-zinc-800 rounded-lg">
                        <p>No debts? Fantastic! You can skip this step.</p>
                    </div>
                )}

                {liabilities.map((liability, index) => (
                    <div key={index} className="p-6 bg-zinc-900 border border-zinc-600 rounded-lg space-y-6 relative group">
                        <button
                            onClick={() => removeLiability(index)}
                            className="absolute top-2 right-2 text-zinc-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        >
                            <X className="h-4 w-4" />
                        </button>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Name</Label>
                                <div className="relative">
                                    <CreditCard className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
                                    <Input
                                        value={liability.name}
                                        onChange={(e) => updateLiability(index, "name", e.target.value)}
                                        placeholder="e.g. Mortgage"
                                        className="pl-9 bg-zinc-950 border-zinc-800"
                                    />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label>Type</Label>
                                <Select
                                    value={liability.type}
                                    onValueChange={(v) => updateLiability(index, "type", v)}
                                >
                                    <SelectTrigger className="bg-zinc-950 border-zinc-800 cursor-pointer">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="mortgage">Mortgage</SelectItem>
                                        <SelectItem value="loan">Personal Loan</SelectItem>
                                        <SelectItem value="student_loan">Student Loan</SelectItem>
                                        <SelectItem value="credit_card">Credit Card</SelectItem>
                                        <SelectItem value="car_loan">Auto Loan</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="space-y-2">
                                <Label>Balance</Label>
                                <div className="relative">
                                    {!liability.balance && <DollarSign className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />}
                                    <Input
                                        type="number"
                                        value={liability.balance}
                                        onChange={(e) => updateLiability(index, "balance", e.target.value)}
                                        className={!liability.balance ? "pl-9 bg-zinc-950 border-zinc-800" : "bg-zinc-950 border-zinc-800"}
                                    />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label>Rate (%)</Label>
                                <div className="relative">
                                    {!liability.interest_rate && <Percent className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />}
                                    <Input
                                        type="number"
                                        value={liability.interest_rate}
                                        onChange={(e) => updateLiability(index, "interest_rate", e.target.value)}
                                        className={!liability.interest_rate ? "pl-9 bg-zinc-950 border-zinc-800" : "bg-zinc-950 border-zinc-800"}
                                    />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label>Monthly Pay</Label>
                                <div className="relative">
                                    {!liability.monthly_payment && <DollarSign className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />}
                                    <Input
                                        type="number"
                                        value={liability.monthly_payment}
                                        onChange={(e) => updateLiability(index, "monthly_payment", e.target.value)}
                                        className={!liability.monthly_payment ? "pl-9 bg-zinc-950 border-zinc-800" : "bg-zinc-950 border-zinc-800"}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                ))}

                <Button onClick={addLiability} variant="outline" className="w-full border-dashed border-zinc-700 hover:border-zinc-500 hover:bg-zinc-900 text-zinc-400">
                    <Plus className="mr-2 h-4 w-4" /> Add Liability
                </Button>
            </div>



            <WizardControls
                onNext={handleSave}
                onBack={onBack}
                isStepComplete={liabilities.length === 0 || liabilities.every(l => l.name && l.type && l.balance)}
                loading={loading}
            />
        </div >
    );
}
