"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { createClient } from "@/lib/supabase/client";
import { Plus, X, PieChart, DollarSign, TrendingUp, Wallet, ArrowRight } from "lucide-react";
import { WizardControls } from "@/components/ui/wizard-controls";
import { calculateYieldAmount, calculateYieldPercentage } from "@/lib/financial-math";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";

interface Asset {
    id?: string;
    name: string;
    type: string;
    monitor_value: string;
    expected_return: string;
    yield: string; // This is Percentage (or Amount if is_fixed_yield is true)
    yield_amount: string; // This is Absolute Value
    yield_frequency: string;
    yield_payout_month?: string;
    contribution_amount: string;
    contribution_frequency: string;
    contribution_month?: string;
    is_liquid: boolean;
    is_home?: boolean;
    is_fixed_yield: boolean;
}

export function Assets({ onNext, onBack }: { onNext: () => void, onBack: () => void }) {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [assets, setAssets] = useState<Asset[]>([
        {
            name: "Emergency Fund", type: "cash", monitor_value: "", expected_return: "1.0",
            yield: "3.5", yield_amount: "", yield_frequency: "monthly",
            contribution_amount: "", contribution_frequency: "monthly",
            is_liquid: true,
            is_home: false,
            is_fixed_yield: false
        }
    ]);
    const supabase = createClient();

    const safeMonth = (m: any) => {
        const val = parseInt(m);
        if (isNaN(val) || val < 1 || val > 12) return "1";
        return val.toString();
    };

    useEffect(() => {
        const loadData = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                const { data } = await supabase.from('assets').select('*').eq('user_id', user.id);
                if (data && data.length > 0) {
                    setAssets(data.map(d => {
                        const val = parseFloat(d.monitor_value) || 0;
                        const yVal = parseFloat(d.yield) || 0;
                        const isFixed = d.is_fixed_yield === true;

                        let yAmtStr = "";
                        if (isFixed) {
                            yAmtStr = yVal.toString();
                        } else {
                            yAmtStr = calculateYieldAmount(val, yVal, d.yield_frequency || 'annually').toFixed(2);
                        }

                        return {
                            ...d,
                            monitor_value: d.monitor_value.toString(),
                            expected_return: d.expected_return?.toString() || "",
                            yield: d.yield?.toString() || "",
                            yield_amount: yAmtStr,
                            yield_frequency: d.yield_frequency || "annually",
                            yield_payout_month: safeMonth(d.yield_payout_month),
                            contribution_amount: d.contribution_amount?.toString() || "",
                            contribution_frequency: d.contribution_frequency || "monthly",
                            contribution_month: safeMonth(d.contribution_month),
                            is_liquid: d.is_liquid === true,
                            is_home: d.is_home === true,
                            is_fixed_yield: isFixed
                        };
                    }));
                }
            }
        }
        loadData();
    }, []);

    const addAsset = () => {
        setAssets([...assets, {
            name: "", type: "equity", monitor_value: "", expected_return: "7.0",
            yield: "1.5", yield_amount: "", yield_frequency: "annually", yield_payout_month: "1",
            contribution_amount: "", contribution_frequency: "monthly", contribution_month: "1",
            is_liquid: true,
            is_home: false,
            is_fixed_yield: false
        }]);
    };

    const removeAsset = (index: number) => {
        const newAssets = [...assets];
        newAssets.splice(index, 1);
        setAssets(newAssets);
    };

    const updateAsset = (index: number, field: keyof Asset, value: any) => {
        const newAssets = [...assets];
        const asset = { ...newAssets[index], [field]: value };

        const currentVal = parseFloat(asset.monitor_value) || 0;
        const freq = asset.yield_frequency || 'annually';

        if (field === 'monitor_value') {
            if (!asset.is_fixed_yield) {
                const yPct = parseFloat(asset.yield) || 0;
                asset.yield_amount = calculateYieldAmount(currentVal, yPct, freq).toFixed(2);
            }
        }
        else if (field === 'yield') {
            if (!asset.is_fixed_yield) {
                const yPct = parseFloat(value) || 0;
                asset.yield_amount = calculateYieldAmount(currentVal, yPct, freq).toFixed(2);
            } else {
                asset.yield_amount = value;
            }
        }
        else if (field === 'yield_amount') {
            if (!asset.is_fixed_yield) {
                const yAmt = parseFloat(value) || 0;
                asset.yield = calculateYieldPercentage(currentVal, yAmt, freq).toFixed(2);
            } else {
                asset.yield = value;
            }
        }
        else if (field === 'yield_frequency') {
            if (!asset.is_fixed_yield) {
                const yPct = parseFloat(asset.yield) || 0;
                asset.yield_amount = calculateYieldAmount(currentVal, yPct, value).toFixed(2);
            }
        }

        newAssets[index] = asset;
        setAssets(newAssets);
    };

    const [error, setError] = useState<string | null>(null);

    const handleSave = async () => {
        setLoading(true);
        setError(null);
        const { data: { user } } = await supabase.auth.getUser();

        if (user) {
            const { data: existingRecords, error: fetchError } = await supabase
                .from('assets')
                .select('id')
                .eq('user_id', user.id);

            if (fetchError) {
                setError("Sync failed (Fetch): " + fetchError.message);
                setLoading(false);
                return;
            }

            const existingIds = existingRecords?.map(r => r.id) || [];
            const currentIds = assets.filter(a => a.id).map(a => a.id);
            const idsToDelete = existingIds.filter(id => !currentIds.includes(id));

            if (idsToDelete.length > 0) {
                const { error: deleteError } = await supabase.rpc('delete_financial_record_ids', {
                    table_name: 'assets',
                    ids: idsToDelete
                });

                if (deleteError) {
                    setError("Secure Delete failed: " + deleteError.message);
                    setLoading(false);
                    return;
                }
            }

            const recordsToUpdate = assets.filter(a => a.id).map(a => ({
                id: a.id,
                user_id: user.id,
                name: a.name,
                type: a.type,
                monitor_value: parseFloat(a.monitor_value) || 0,
                expected_return: parseFloat(a.expected_return) || 0,
                yield: parseFloat(a.yield) || 0,
                yield_frequency: a.yield_frequency,
                yield_payout_month: ['quarterly', 'annually'].includes(a.yield_frequency) ? parseInt(a.yield_payout_month || "1") : null,
                contribution_amount: parseFloat(a.contribution_amount) || 0,
                contribution_frequency: a.contribution_frequency,
                contribution_month: ['quarterly', 'annually'].includes(a.contribution_frequency) ? parseInt(a.contribution_month || "1") : null,
                is_liquid: a.is_liquid,
                is_home: a.is_home,
                is_fixed_yield: a.is_fixed_yield
            }));

            if (recordsToUpdate.length > 0) {
                const { error: updateError } = await supabase.from('assets').upsert(recordsToUpdate);
                if (updateError) {
                    setError("Failed to update: " + updateError.message);
                    setLoading(false);
                    return;
                }
            }

            const recordsToInsert = assets.filter(a => !a.id).map(a => ({
                user_id: user.id,
                name: a.name,
                type: a.type,
                monitor_value: parseFloat(a.monitor_value) || 0,
                expected_return: parseFloat(a.expected_return) || 0,
                yield: parseFloat(a.yield) || 0,
                yield_frequency: a.yield_frequency,
                yield_payout_month: ['quarterly', 'annually'].includes(a.yield_frequency) ? parseInt(a.yield_payout_month || "1") : null,
                contribution_amount: parseFloat(a.contribution_amount) || 0,
                contribution_frequency: a.contribution_frequency,
                contribution_month: ['quarterly', 'annually'].includes(a.contribution_frequency) ? parseInt(a.contribution_month || "1") : null,
                is_liquid: a.is_liquid,
                is_home: a.is_home,
                is_fixed_yield: a.is_fixed_yield
            }));

            if (recordsToInsert.length > 0) {
                const { error: insertError } = await supabase.from('assets').insert(recordsToInsert);
                if (insertError) {
                    setError("Failed to create: " + insertError.message);
                    setLoading(false);
                    return;
                }
            }

            router.refresh();
            onNext();
        }
        setLoading(false);
    };

    return (
        <div className="space-y-8 max-w-4xl mx-auto pb-20">
            <div>
                <h2 className="text-3xl font-bold tracking-tight">The Foundation.</h2>
                <p className="text-zinc-400 mt-2">What do you own? We'll track how these grow over time.</p>
                {error && (
                    <div className="mt-4 p-4 bg-red-900/50 border border-red-800 rounded-lg text-red-200 text-sm">
                        <p className="font-bold">Error saving assets:</p>
                        <p>{error}</p>
                    </div>
                )}
            </div>

            <div className="space-y-6">
                <AnimatePresence>
                    {assets.map((asset, index) => (
                        <motion.div
                            key={index}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            transition={{ duration: 0.3 }}
                            className="bg-zinc-900 border border-zinc-800/60 rounded-xl overflow-hidden shadow-sm relative group"
                        >
                            <div className="p-6 md:p-8 space-y-8">

                                {/* Header: Name & Type & Flags */}
                                <div className="flex flex-col md:flex-row gap-6">
                                    <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="space-y-2">
                                            <Label className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Asset Name</Label>
                                            <Input
                                                value={asset.name}
                                                onChange={(e) => updateAsset(index, "name", e.target.value)}
                                                placeholder="e.g. Vanguard S&P 500"
                                                className="bg-zinc-950 border-zinc-800 focus:border-zinc-700 h-10"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Type</Label>
                                            <Select
                                                value={asset.type}
                                                onValueChange={(v) => updateAsset(index, "type", v)}
                                            >
                                                <SelectTrigger className="bg-zinc-950 border-zinc-800 h-10">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="cash">Cash / Savings</SelectItem>
                                                    <SelectItem value="equity">Stocks & Equity</SelectItem>
                                                    <SelectItem value="real_estate">Real Estate</SelectItem>
                                                    <SelectItem value="crypto">Crypto</SelectItem>
                                                    <SelectItem value="bond">Bonds</SelectItem>
                                                    <SelectItem value="gold">Gold / Commodities</SelectItem>
                                                    <SelectItem value="collectibles">Collectibles</SelectItem>
                                                    <SelectItem value="business">Business Equity</SelectItem>
                                                    <SelectItem value="retirement">Retirement Account</SelectItem>
                                                    <SelectItem value="depreciating">Vehicle / Depreciating</SelectItem>
                                                    <SelectItem value="other_claim">Other</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                    <div className="w-8 pt-6">
                                        <button
                                            onClick={() => removeAsset(index)}
                                            className="p-2 text-zinc-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all cursor-pointer rounded-full hover:bg-zinc-800"
                                        >
                                            <X className="h-5 w-5" />
                                        </button>
                                    </div>
                                </div>

                                {/* Flags */}
                                <div className="flex flex-wrap gap-6 pt-2 border-t border-zinc-800/50 pt-4">
                                    <div className="flex items-center gap-3">
                                        <Switch
                                            checked={asset.is_liquid}
                                            onCheckedChange={(checked) => updateAsset(index, "is_liquid", checked)}
                                        />
                                        <span className="text-sm text-zinc-400">Liquid Asset</span>
                                    </div>
                                    {asset.type === 'real_estate' && (
                                        <div className="flex items-center gap-3">
                                            <Switch
                                                checked={asset.is_home}
                                                onCheckedChange={(checked) => updateAsset(index, "is_home", checked)}
                                            />
                                            <span className="text-sm text-zinc-400">Primary Home</span>
                                        </div>
                                    )}
                                </div>

                                {/* Core Metrics */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-zinc-950/30 p-4 rounded-lg border border-zinc-800/30">
                                    <div className="space-y-3">
                                        <Label className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Current Value</Label>
                                        <div className="relative group/input">
                                            <DollarSign className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500 group-focus-within/input:text-zinc-300 transition-colors" />
                                            <Input
                                                type="number"
                                                value={asset.monitor_value}
                                                onChange={(e) => updateAsset(index, "monitor_value", e.target.value)}
                                                className="pl-9 bg-zinc-950 border-zinc-800 focus:border-zinc-700 h-10"
                                                placeholder="0.00"
                                            />
                                        </div>
                                    </div>
                                    <div className="space-y-3">
                                        <Label className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Expected Growth</Label>
                                        <div className="relative group/input">
                                            <TrendingUp className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500 group-focus-within/input:text-emerald-500 transition-colors" />
                                            <Input
                                                type="number"
                                                value={asset.expected_return}
                                                onChange={(e) => updateAsset(index, "expected_return", e.target.value)}
                                                className="pl-9 bg-zinc-950 border-zinc-800 focus:border-zinc-700 h-10"
                                                placeholder="7.0"
                                            />
                                            <span className="absolute right-3 top-2.5 text-zinc-600 text-xs font-bold">% / YR</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Yield Strategy Section - Isolated Block */}
                                <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-5 space-y-5">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                        <Label className="text-base text-zinc-200 font-medium">Yield Strategy</Label>
                                        <div className="flex bg-zinc-900 p-1 rounded-lg border border-zinc-800 w-full sm:w-auto">
                                            <button
                                                onClick={() => updateAsset(index, "is_fixed_yield", false)}
                                                className={`flex-1 sm:flex-none px-4 py-1.5 text-xs font-bold rounded-md transition-all ${!asset.is_fixed_yield ? "bg-zinc-800 text-emerald-400 shadow-sm border border-zinc-700/50" : "text-zinc-500 hover:text-zinc-400"}`}
                                            >
                                                % Rate
                                            </button>
                                            <button
                                                onClick={() => updateAsset(index, "is_fixed_yield", true)}
                                                className={`flex-1 sm:flex-none px-4 py-1.5 text-xs font-bold rounded-md transition-all ${asset.is_fixed_yield ? "bg-zinc-800 text-emerald-400 shadow-sm border border-zinc-700/50" : "text-zinc-500 hover:text-zinc-400"}`}
                                            >
                                                Fixed $
                                            </button>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="space-y-2">
                                            <Label className="text-xs text-zinc-500 uppercase font-bold tracking-wider">{asset.is_fixed_yield ? "Annual Income ($)" : "Yield Rate (%)"}</Label>
                                            <div className="relative">
                                                {asset.is_fixed_yield ? (
                                                    <DollarSign className="absolute left-3 top-2.5 h-4 w-4 text-emerald-500" />
                                                ) : (
                                                    <PieChart className="absolute left-3 top-2.5 h-4 w-4 text-emerald-500" />
                                                )}
                                                <Input
                                                    type="number"
                                                    value={asset.yield}
                                                    onChange={(e) => updateAsset(index, "yield", e.target.value)}
                                                    className="pl-9 bg-zinc-900 border-zinc-800 h-10 font-mono"
                                                    placeholder={asset.is_fixed_yield ? "12000" : "4.0"}
                                                />
                                            </div>
                                        </div>

                                        <div className="bg-blue-500/5 border border-blue-500/10 rounded-lg p-3 flex gap-3 h-full items-start">
                                            <div className="bg-blue-500/10 p-1.5 rounded text-blue-400 shrink-0">
                                                <PieChart className="h-3.5 w-3.5" />
                                            </div>
                                            <div className="space-y-1">
                                                <p className="text-xs font-bold text-blue-300">
                                                    {asset.is_fixed_yield ? "Fixed Amount" : "Compounding Rate"}
                                                </p>
                                                <p className="text-[11px] text-zinc-400 leading-relaxed">
                                                    {asset.is_fixed_yield
                                                        ? "Income is constant (e.g. Rent). It does NOT increase automatically when the asset value grows."
                                                        : "Income is a percentage. As the asset grows, your income grows automatically."
                                                    }
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Contributions */}
                                <div className="pt-2">
                                    <Label className="text-xs text-zinc-500 uppercase font-bold tracking-wider mb-3 block flex items-center gap-2">
                                        <Wallet className="w-3 h-3" /> Monthly Contribution
                                    </Label>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="relative">
                                            <DollarSign className="absolute left-3 top-2.5 h-4 w-4 text-zinc-600" />
                                            <Input
                                                type="number"
                                                value={asset.contribution_amount}
                                                onChange={(e) => updateAsset(index, "contribution_amount", e.target.value)}
                                                className="pl-9 bg-zinc-950 border-zinc-800 h-10"
                                                placeholder="0"
                                            />
                                        </div>
                                        <Select
                                            value={asset.contribution_frequency}
                                            onValueChange={(v) => updateAsset(index, "contribution_frequency", v)}
                                        >
                                            <SelectTrigger className="bg-zinc-950 border-zinc-800 h-10">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="monthly">Monthly</SelectItem>
                                                <SelectItem value="quarterly">Quarterly</SelectItem>
                                                <SelectItem value="annually">Annually</SelectItem>
                                                <SelectItem value="none">None</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div >

            <Button onClick={addAsset} variant="outline" className="w-full border-dashed border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900/50 text-zinc-500 py-6">
                <Plus className="mr-2 h-4 w-4" /> Add Another Asset
            </Button>

            <WizardControls
                onNext={handleSave}
                onBack={onBack}
                isStepComplete={assets.length > 0 && assets.every(a => a.name && a.type && a.monitor_value)}
                loading={loading}
            />
        </div >
    );
}
