"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { createClient } from "@/lib/supabase/client";
import { Plus, X, PieChart, DollarSign, TrendingUp, Wallet, Check, ChevronDown, Receipt } from "lucide-react";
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
    contribution_amount_external: string; // New Field: Employer Match/Gift
    is_liquid: boolean;
    is_home?: boolean;
    is_fixed_yield: boolean;
    // Tax Profile Fields
    tax_wrapper: string;
    income_classification: string;
    capital_gains_applicable: boolean;
    cost_basis: string;
    acquisition_date: string;
    included_in_estate: boolean;
    // Lifecycle Fields
    income_start_trigger: string;
    income_start_age: string;
    growth_stop_trigger: string;
    end_state_action: string;
    // UI State
    showTaxProfile?: boolean;
}

export function Assets({ onNext, onBack }: { onNext: () => void, onBack: () => void }) {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [assets, setAssets] = useState<Asset[]>([
        {
            name: "Emergency Fund", type: "cash", monitor_value: "", expected_return: "1.0",
            yield: "3.5", yield_amount: "", yield_frequency: "monthly",
            contribution_amount: "", contribution_amount_external: "", contribution_frequency: "monthly",
            is_liquid: true,
            is_home: false,
            is_fixed_yield: false,
            // Tax Profile defaults
            tax_wrapper: "taxable",
            income_classification: "interest",
            capital_gains_applicable: false,
            cost_basis: "",
            acquisition_date: "",
            included_in_estate: true,
            income_start_trigger: "immediately",
            income_start_age: "",
            growth_stop_trigger: "never",
            end_state_action: "retain",
            showTaxProfile: false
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
                    setAssets(data.map((d: any) => {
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
                            is_fixed_yield: isFixed,
                            contribution_amount_external: d.contribution_amount_external?.toString() || "",
                            // Tax Profile fields
                            tax_wrapper: d.tax_wrapper || "taxable",
                            income_classification: d.income_classification || "other",
                            capital_gains_applicable: d.capital_gains_applicable !== false,
                            cost_basis: d.cost_basis?.toString() || "",
                            acquisition_date: d.acquisition_date || "",
                            included_in_estate: d.included_in_estate !== false,
                            income_start_trigger: d.income_start_trigger || "immediately",
                            income_start_age: d.income_start_age?.toString() || "",
                            growth_stop_trigger: d.growth_stop_trigger || "never",
                            end_state_action: d.end_state_action || "retain",
                            showTaxProfile: false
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
            contribution_amount: "", contribution_amount_external: "", contribution_frequency: "monthly", contribution_month: "1",
            is_liquid: true,
            is_home: false,
            is_fixed_yield: false,
            // Tax Profile defaults
            tax_wrapper: "taxable",
            income_classification: "dividends",
            capital_gains_applicable: true,
            cost_basis: "",
            acquisition_date: "",
            included_in_estate: true,
            income_start_trigger: "immediately",
            income_start_age: "",
            growth_stop_trigger: "never",
            end_state_action: "retain",
            showTaxProfile: false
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
        else if (field === 'is_fixed_yield') {
            // CRITICAL: Reset yield when Toggling Strategy to prevent "20000" becoming "20000%"
            asset.yield = "0";
            asset.yield_amount = "0";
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
                is_fixed_yield: a.is_fixed_yield,
                contribution_amount_external: parseFloat(a.contribution_amount_external) || 0,
                // Tax Profile fields
                tax_wrapper: a.tax_wrapper,
                income_classification: a.income_classification,
                capital_gains_applicable: a.capital_gains_applicable,
                cost_basis: parseFloat(a.cost_basis) || null,
                acquisition_date: a.acquisition_date || null,
                included_in_estate: a.included_in_estate,
                income_start_trigger: a.income_start_trigger,
                income_start_age: a.income_start_age ? parseInt(a.income_start_age) : null,
                growth_stop_trigger: a.growth_stop_trigger,
                end_state_action: a.end_state_action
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
                is_fixed_yield: a.is_fixed_yield,
                contribution_amount_external: parseFloat(a.contribution_amount_external) || 0,
                // Tax Profile fields
                tax_wrapper: a.tax_wrapper,
                income_classification: a.income_classification,
                capital_gains_applicable: a.capital_gains_applicable,
                cost_basis: parseFloat(a.cost_basis) || null,
                acquisition_date: a.acquisition_date || null,
                included_in_estate: a.included_in_estate,
                income_start_trigger: a.income_start_trigger,
                income_start_age: a.income_start_age ? parseInt(a.income_start_age) : null,
                growth_stop_trigger: a.growth_stop_trigger,
                end_state_action: a.end_state_action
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
        <div className="max-w-4xl mx-auto pb-32 px-6">
            <div className="mb-10">
                <h2 className="text-3xl font-bold tracking-tight text-white">The Foundation.</h2>
                <p className="text-zinc-400 mt-2 text-lg">What do you own? We'll track how these grow over time.</p>
                {error && (
                    <div className="mt-4 p-4 bg-red-900/50 border border-red-800 rounded-lg text-red-200 text-sm">
                        <p className="font-bold">Error saving assets:</p>
                        <p>{error}</p>
                    </div>
                )}
            </div>

            <div className="flex flex-col gap-8">
                <AnimatePresence>
                    {assets.map((asset, index) => (
                        <motion.div
                            key={index}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            transition={{ duration: 0.3 }}
                            className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden shadow-sm"
                        >
                            {/* Header: Name, Type, Flags */}
                            <div className="p-6 md:p-8 pb-4 flex flex-col md:flex-row gap-6 justify-between items-start">
                                <div className="flex-1 w-full grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <Label className="text-zinc-400 font-medium">Asset Name</Label>
                                        <Input
                                            value={asset.name}
                                            onChange={(e) => updateAsset(index, "name", e.target.value)}
                                            placeholder="e.g. Vanguard S&P 500"
                                            className="bg-zinc-950 border-zinc-700/60 focus:border-zinc-500 h-12 text-lg"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-zinc-400 font-medium">Type</Label>
                                        <Select
                                            value={asset.type}
                                            onValueChange={(v) => updateAsset(index, "type", v)}
                                        >
                                            <SelectTrigger className="bg-zinc-950 border-zinc-700/60 h-12 text-zinc-200">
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
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => removeAsset(index)}
                                    className="text-zinc-500 hover:text-red-400 hover:bg-zinc-800 rounded-full"
                                >
                                    <X className="h-5 w-5" />
                                </Button>
                            </div>

                            {/* Flags */}
                            <div className="px-6 md:px-8 pb-6 flex flex-wrap gap-6">
                                <div className="flex items-center gap-3">
                                    <Switch
                                        checked={asset.is_liquid}
                                        onCheckedChange={(checked) => updateAsset(index, "is_liquid", checked)}
                                        className="data-[state=checked]:bg-emerald-500"
                                    />
                                    <span className="text-sm font-medium text-zinc-300">Liquid Asset</span>
                                </div>
                                {asset.type === 'real_estate' && (
                                    <div className="flex items-center gap-3">
                                        <Switch
                                            checked={asset.is_home}
                                            onCheckedChange={(checked) => updateAsset(index, "is_home", checked)}
                                            className="data-[state=checked]:bg-blue-500"
                                        />
                                        <span className="text-sm font-medium text-zinc-300">Primary Home</span>
                                    </div>
                                )}
                            </div>

                            <div className="h-px bg-zinc-800 w-full" />

                            {/* Metrics Input Group - Standard Input Style (No Floating Icons) */}
                            <div className="p-6 md:p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-6">
                                    <div className="space-y-2">
                                        <Label className="text-zinc-400 flex items-center justify-between">
                                            Monitor Value
                                            <span className="text-zinc-600 text-xs">$USD</span>
                                        </Label>
                                        <div className="flex rounded-md shadow-sm ring-1 ring-inset ring-zinc-700 focus-within:ring-2 focus-within:ring-inset focus-within:ring-emerald-500 bg-zinc-950/50">
                                            <span className="flex select-none items-center pl-3 text-zinc-500 sm:text-sm">$</span>
                                            <input
                                                type="number"
                                                value={asset.monitor_value}
                                                onChange={(e) => updateAsset(index, "monitor_value", e.target.value)}
                                                className="block flex-1 border-0 bg-transparent py-2.5 pl-3 text-white placeholder:text-zinc-700 focus:ring-0 sm:text-lg sm:leading-6 font-mono"
                                                placeholder="0.00"
                                            />
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-zinc-400 flex items-center justify-between">
                                            Expected Growth
                                            <span className="text-zinc-600 text-xs text-right">Annual %</span>
                                        </Label>
                                        <div className="flex rounded-md shadow-sm ring-1 ring-inset ring-zinc-700 focus-within:ring-2 focus-within:ring-inset focus-within:ring-emerald-500 bg-zinc-950/50">
                                            <input
                                                type="number"
                                                value={asset.expected_return}
                                                onChange={(e) => updateAsset(index, "expected_return", e.target.value)}
                                                className="block flex-1 border-0 bg-transparent py-2.5 pl-3 text-white placeholder:text-zinc-700 focus:ring-0 sm:text-lg sm:leading-6 font-mono"
                                                placeholder="7.0"
                                            />
                                            <span className="flex select-none items-center pr-3 text-zinc-500 sm:text-sm">%</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Yield Section */}
                                <div className="space-y-6">
                                    <div className="flex flex-col gap-2">
                                        <div className="flex items-center justify-between mb-2">
                                            <Label className="text-zinc-200 font-medium">Yield Strategy</Label>

                                            <div className="flex bg-zinc-950 p-1 rounded-lg border border-zinc-800">
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => updateAsset(index, "is_fixed_yield", false)}
                                                    className={`h-7 px-3 text-xs transition-colors ${!asset.is_fixed_yield ? "bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm font-medium" : "text-white hover:bg-zinc-800"}`}
                                                >
                                                    % Rate
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => updateAsset(index, "is_fixed_yield", true)}
                                                    className={`h-7 px-3 text-xs transition-colors ${asset.is_fixed_yield ? "bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm font-medium" : "text-white hover:bg-zinc-800"}`}
                                                >
                                                    Fixed $
                                                </Button>
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <Label className="text-xs text-zinc-500 uppercase tracking-wider">
                                                {asset.is_fixed_yield ? "Annual Income ($)" : "Yield Rate (%)"}
                                            </Label>
                                            <div className="flex rounded-md shadow-sm ring-1 ring-inset ring-zinc-700 focus-within:ring-2 focus-within:ring-inset focus-within:ring-emerald-500 bg-zinc-950/50">
                                                {asset.is_fixed_yield && <span className="flex select-none items-center pl-3 text-zinc-500 sm:text-sm">$</span>}

                                                <input
                                                    type="number"
                                                    value={asset.yield}
                                                    onChange={(e) => updateAsset(index, "yield", e.target.value)}
                                                    className="block flex-1 border-0 bg-transparent py-2.5 pl-3 text-white placeholder:text-zinc-700 focus:ring-0 sm:text-lg sm:leading-6 font-mono"
                                                    placeholder={asset.is_fixed_yield ? "12000" : "4.0"}
                                                />

                                                {!asset.is_fixed_yield && <span className="flex select-none items-center pr-3 text-zinc-500 sm:text-sm">%</span>}
                                            </div>
                                            <p className="text-[11px] text-zinc-500">
                                                {asset.is_fixed_yield ? "Fixed dollar amount. Does not compound." : "Percentage rate. Compounds with growth."}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Contributions Footer */}
                            <div className="bg-zinc-950/30 border-t border-zinc-800 p-6 md:p-8">
                                <div className="flex flex-col md:flex-row gap-6">
                                    <div className="flex-1 space-y-2">
                                        <Label className="text-zinc-400 flex items-center gap-2">
                                            <Wallet className="w-4 h-4 text-zinc-600" /> My Contribution
                                            <span className="text-xs text-zinc-600">(Internal)</span>
                                        </Label>
                                        <div className="flex rounded-md shadow-sm ring-1 ring-inset ring-zinc-700 focus-within:ring-2 focus-within:ring-inset focus-within:ring-emerald-500 bg-zinc-950/50">
                                            <span className="flex select-none items-center pl-3 text-zinc-500 sm:text-sm">$</span>
                                            <input
                                                type="number"
                                                value={asset.contribution_amount}
                                                onChange={(e) => updateAsset(index, "contribution_amount", e.target.value)}
                                                className="block flex-1 border-0 bg-transparent py-2.5 pl-3 text-white placeholder:text-zinc-700 focus:ring-0 sm:text-lg sm:leading-6 font-mono"
                                                placeholder="0.00"
                                            />
                                        </div>
                                    </div>
                                    <div className="flex-1 space-y-2">
                                        <Label className="text-zinc-400 flex items-center gap-2">
                                            <TrendingUp className="w-4 h-4 text-zinc-600" /> Match / External
                                            <span className="text-xs text-zinc-600">(Free)</span>
                                        </Label>
                                        <div className="flex rounded-md shadow-sm ring-1 ring-inset ring-zinc-700 focus-within:ring-2 focus-within:ring-inset focus-within:ring-emerald-500 bg-zinc-950/50">
                                            <span className="flex select-none items-center pl-3 text-zinc-500 sm:text-sm">$</span>
                                            <input
                                                type="number"
                                                value={asset.contribution_amount_external}
                                                onChange={(e) => updateAsset(index, "contribution_amount_external", e.target.value)}
                                                className="block flex-1 border-0 bg-transparent py-2.5 pl-3 text-white placeholder:text-zinc-700 focus:ring-0 sm:text-lg sm:leading-6 font-mono"
                                                placeholder="0.00"
                                            />
                                        </div>
                                    </div>
                                    <div className="flex-1 space-y-2">
                                        <Label className="text-zinc-400">Frequency</Label>
                                        <Select
                                            value={asset.contribution_frequency}
                                            onValueChange={(v) => updateAsset(index, "contribution_frequency", v)}
                                        >
                                            <SelectTrigger className="bg-zinc-950 border-zinc-700/60 h-11 text-zinc-300">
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

                            {/* Collapsible Tax Profile Section */}
                            <div className="border-t border-zinc-800">
                                <button
                                    type="button"
                                    onClick={() => updateAsset(index, "showTaxProfile", !asset.showTaxProfile)}
                                    className="w-full p-4 flex items-center justify-between text-left hover:bg-zinc-800/30 transition-colors"
                                >
                                    <div className="flex items-center gap-2">
                                        <Receipt className="w-4 h-4 text-amber-500" />
                                        <span className="text-sm font-medium text-zinc-300">Tax Profile</span>
                                        <span className="text-xs text-zinc-600">(Optional)</span>
                                    </div>
                                    <ChevronDown className={`w-4 h-4 text-zinc-500 transition-transform ${asset.showTaxProfile ? 'rotate-180' : ''}`} />
                                </button>

                                {asset.showTaxProfile && (
                                    <div className="p-6 pt-2 space-y-6 bg-zinc-950/30">
                                        {/* Row 1: Tax Wrapper & Income Classification */}
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            <div className="space-y-2">
                                                <Label className="text-zinc-400 text-sm">Tax Wrapper</Label>
                                                <Select
                                                    value={asset.tax_wrapper}
                                                    onValueChange={(v) => updateAsset(index, "tax_wrapper", v)}
                                                >
                                                    <SelectTrigger className="bg-zinc-950 border-zinc-700/60 h-10 text-zinc-300">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="taxable">Taxable</SelectItem>
                                                        <SelectItem value="tax_deferred">Tax-Deferred (401k, IRA)</SelectItem>
                                                        <SelectItem value="tax_exempt">Tax-Exempt (Roth, ISA)</SelectItem>
                                                        <SelectItem value="pension">Pension Account</SelectItem>
                                                        <SelectItem value="offshore">Offshore</SelectItem>
                                                        <SelectItem value="special_regime">Special Regime</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-zinc-400 text-sm">Income Classification</Label>
                                                <Select
                                                    value={asset.income_classification}
                                                    onValueChange={(v) => updateAsset(index, "income_classification", v)}
                                                >
                                                    <SelectTrigger className="bg-zinc-950 border-zinc-700/60 h-10 text-zinc-300">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="earned_income">Earned Income</SelectItem>
                                                        <SelectItem value="pension_income">Pension Income</SelectItem>
                                                        <SelectItem value="rental_income">Rental / Property</SelectItem>
                                                        <SelectItem value="interest">Interest</SelectItem>
                                                        <SelectItem value="dividends">Dividends</SelectItem>
                                                        <SelectItem value="annuity_income">Annuity</SelectItem>
                                                        <SelectItem value="capital_withdrawal">Capital Withdrawal</SelectItem>
                                                        <SelectItem value="other">Other</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>

                                        {/* Row 2: Capital Gains & Cost Basis */}
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                            <div className="flex items-center gap-3">
                                                <Switch
                                                    checked={asset.capital_gains_applicable}
                                                    onCheckedChange={(checked) => updateAsset(index, "capital_gains_applicable", checked)}
                                                    className="data-[state=checked]:bg-amber-500"
                                                />
                                                <span className="text-sm text-zinc-300">Capital Gains Applicable</span>
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-zinc-400 text-sm">Cost Basis ($)</Label>
                                                <Input
                                                    type="number"
                                                    value={asset.cost_basis || ""}
                                                    onChange={(e) => updateAsset(index, "cost_basis", e.target.value)}
                                                    placeholder="Original purchase price"
                                                    className="bg-zinc-950 border-zinc-700/60 h-10"
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-zinc-400 text-sm">Acquisition Date</Label>
                                                <Input
                                                    type="date"
                                                    value={asset.acquisition_date || ""}
                                                    onChange={(e) => updateAsset(index, "acquisition_date", e.target.value)}
                                                    className="bg-zinc-950 border-zinc-700/60 h-10 text-zinc-300"
                                                />
                                            </div>
                                        </div>

                                        {/* Row 3: Lifecycle */}
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                            <div className="space-y-2">
                                                <Label className="text-zinc-400 text-sm">Income Starts</Label>
                                                <Select
                                                    value={asset.income_start_trigger}
                                                    onValueChange={(v) => updateAsset(index, "income_start_trigger", v)}
                                                >
                                                    <SelectTrigger className="bg-zinc-950 border-zinc-700/60 h-10 text-zinc-300">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="immediately">Immediately</SelectItem>
                                                        <SelectItem value="at_retirement">At Retirement</SelectItem>
                                                        <SelectItem value="custom_age">Custom Age</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-zinc-400 text-sm">Growth Stops</Label>
                                                <Select
                                                    value={asset.growth_stop_trigger}
                                                    onValueChange={(v) => updateAsset(index, "growth_stop_trigger", v)}
                                                >
                                                    <SelectTrigger className="bg-zinc-950 border-zinc-700/60 h-10 text-zinc-300">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="never">Never</SelectItem>
                                                        <SelectItem value="at_retirement">At Retirement</SelectItem>
                                                        <SelectItem value="custom_age">Custom Age</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-zinc-400 text-sm">End State</Label>
                                                <Select
                                                    value={asset.end_state_action}
                                                    onValueChange={(v) => updateAsset(index, "end_state_action", v)}
                                                >
                                                    <SelectTrigger className="bg-zinc-950 border-zinc-700/60 h-10 text-zinc-300">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="retain">Retain</SelectItem>
                                                        <SelectItem value="sell">Sell</SelectItem>
                                                        <SelectItem value="convert_to_income">Convert to Income</SelectItem>
                                                        <SelectItem value="transfer">Transfer</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>

                                        {/* Estate Planning */}
                                        <div className="flex items-center gap-3 pt-2">
                                            <Switch
                                                checked={asset.included_in_estate}
                                                onCheckedChange={(checked) => updateAsset(index, "included_in_estate", checked)}
                                                className="data-[state=checked]:bg-blue-500"
                                            />
                                            <span className="text-sm text-zinc-300">Include in Estate Planning</span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>

            <Button onClick={addAsset} variant="outline" className="w-full mt-10 border-dashed border-zinc-700 hover:border-zinc-500 hover:bg-zinc-900 text-zinc-400 hover:text-white py-8 transition-all">
                <Plus className="mr-2 h-4 w-4" /> Add Another Asset
            </Button>

            <WizardControls
                onNext={handleSave}
                onBack={onBack}
                isStepComplete={assets.length > 0 && assets.every(a => a.name && a.type && a.monitor_value)}
                loading={loading}
            />
        </div>
    );
}
