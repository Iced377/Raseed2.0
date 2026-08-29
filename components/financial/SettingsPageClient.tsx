"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { ArrowLeft, Globe, Save, Check, AlertCircle, TrendingUp, Receipt, Percent } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

interface SettingsPageClientProps {
    jurisdictions: any[];
    userJurisdiction: any;
    incomeBands: any[];
    allowances: any[];
    cgtRules: any[];
    profile: any;
    userId: string;
}

export function SettingsPageClient({
    jurisdictions,
    userJurisdiction,
    incomeBands,
    allowances,
    cgtRules,
    profile,
    userId
}: SettingsPageClientProps) {
    const router = useRouter();
    const supabase = createClient();

    const [selectedJurisdiction, setSelectedJurisdiction] = useState<string>(
        userJurisdiction?.jurisdiction_id || ""
    );
    const [residencyStatus, setResidencyStatus] = useState<string>(
        userJurisdiction?.residency_status || "expat"
    );
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);

    const selectedJurisdictionData = jurisdictions.find(j => j.id === selectedJurisdiction);

    const currency = (val: number, curr: string = 'USD') => {
        const symbols: Record<string, string> = { 'USD': '$', 'GBP': '£', 'BHD': 'BD ', 'EUR': '€' };
        return `${symbols[curr] || curr + ' '}${val.toLocaleString()}`;
    };

    const handleSave = async () => {
        if (!selectedJurisdiction) return;

        setSaving(true);

        // Delete existing user jurisdiction if any
        if (userJurisdiction?.id) {
            await supabase
                .from('user_jurisdictions')
                .delete()
                .eq('id', userJurisdiction.id);
        }

        // Insert new user jurisdiction
        const { error } = await supabase
            .from('user_jurisdictions')
            .insert({
                user_id: userId,
                jurisdiction_id: selectedJurisdiction,
                is_primary: true,
                residency_status: residencyStatus
            });

        if (!error) {
            setSaved(true);
            setTimeout(() => setSaved(false), 2000);
            router.refresh();
        }

        setSaving(false);
    };

    const formatRate = (rate: number) => `${(rate * 100).toFixed(1)}%`;

    return (
        <div className="min-h-screen bg-black text-foreground p-4">
            <div className="max-w-4xl mx-auto space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Link href="/" className="p-2 rounded-full bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 transition-colors">
                            <ArrowLeft className="h-4 w-4 text-zinc-400" />
                        </Link>
                        <div>
                            <h1 className="text-xl font-bold text-white">Tax Settings</h1>
                            <p className="text-zinc-500 text-xs">Configure your tax jurisdiction</p>
                        </div>
                    </div>
                </div>

                {/* Jurisdiction Selector */}
                <Card className="bg-zinc-900/50 border-zinc-800">
                    <CardHeader className="pb-4">
                        <CardTitle className="text-sm text-zinc-400 flex items-center gap-2">
                            <Globe className="h-4 w-4" />
                            Tax Jurisdiction
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <Label className="text-zinc-400">Primary Jurisdiction</Label>
                                <Select value={selectedJurisdiction} onValueChange={setSelectedJurisdiction}>
                                    <SelectTrigger className="bg-zinc-950 border-zinc-700 h-12">
                                        <SelectValue placeholder="Select jurisdiction..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {jurisdictions.map(j => (
                                            <SelectItem key={j.id} value={j.id}>
                                                {j.code === 'BH' && '🇧🇭 '}
                                                {j.code === 'UK' && '🇬🇧 '}
                                                {j.code === 'US' && '🇺🇸 '}
                                                {j.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label className="text-zinc-400">Residency Status</Label>
                                <Select value={residencyStatus} onValueChange={setResidencyStatus}>
                                    <SelectTrigger className="bg-zinc-950 border-zinc-700 h-12">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="local">Local / Citizen</SelectItem>
                                        <SelectItem value="expat">Expat / Resident</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <Button
                            onClick={handleSave}
                            disabled={!selectedJurisdiction || saving}
                            className="w-full md:w-auto"
                        >
                            {saving ? (
                                <>Saving...</>
                            ) : saved ? (
                                <><Check className="h-4 w-4 mr-2" /> Saved!</>
                            ) : (
                                <><Save className="h-4 w-4 mr-2" /> Save Jurisdiction</>
                            )}
                        </Button>
                    </CardContent>
                </Card>

                {/* Jurisdiction Rules Display */}
                {selectedJurisdictionData && (
                    <>
                        {/* Jurisdiction Info */}
                        <Card className="bg-zinc-900/30 border-zinc-800">
                            <CardHeader className="pb-2">
                                <CardTitle className="text-sm text-zinc-400 flex items-center gap-2">
                                    <AlertCircle className="h-4 w-4" />
                                    {selectedJurisdictionData.code === 'BH' && '🇧🇭 '}
                                    {selectedJurisdictionData.code === 'UK' && '🇬🇧 '}
                                    {selectedJurisdictionData.code === 'US' && '🇺🇸 '}
                                    {selectedJurisdictionData.name} Tax Rules
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                    <div className="bg-zinc-950/50 rounded-lg p-3">
                                        <div className="text-zinc-500 text-xs uppercase mb-1">Currency</div>
                                        <div className="text-white font-bold">{selectedJurisdictionData.currency}</div>
                                    </div>
                                    <div className="bg-zinc-950/50 rounded-lg p-3">
                                        <div className="text-zinc-500 text-xs uppercase mb-1">Tax Year Start</div>
                                        <div className="text-white font-bold">
                                            {selectedJurisdictionData.tax_year_start_day}/{selectedJurisdictionData.tax_year_start_month}
                                        </div>
                                    </div>
                                    <div className="bg-zinc-950/50 rounded-lg p-3">
                                        <div className="text-zinc-500 text-xs uppercase mb-1">Income Bands</div>
                                        <div className="text-white font-bold">{incomeBands.length}</div>
                                    </div>
                                    <div className="bg-zinc-950/50 rounded-lg p-3">
                                        <div className="text-zinc-500 text-xs uppercase mb-1">Residency</div>
                                        <div className="text-white font-bold capitalize">{residencyStatus}</div>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Income Tax Bands */}
                        {incomeBands.length > 0 && (
                            <Card className="bg-zinc-900/30 border-zinc-800">
                                <CardHeader className="pb-2">
                                    <CardTitle className="text-sm text-zinc-400 flex items-center gap-2">
                                        <TrendingUp className="h-4 w-4" />
                                        Income Tax Bands
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="space-y-2">
                                        {incomeBands.map((band, i) => (
                                            <div
                                                key={band.id}
                                                className="flex items-center justify-between p-3 bg-zinc-950/50 rounded-lg"
                                            >
                                                <div className="flex items-center gap-3">
                                                    <div
                                                        className="w-3 h-3 rounded-full"
                                                        style={{
                                                            backgroundColor: band.rate === 0
                                                                ? '#10b981'
                                                                : `hsl(${Math.max(0, 120 - band.rate * 300)}, 70%, 50%)`
                                                        }}
                                                    />
                                                    <div>
                                                        <div className="text-zinc-300 font-medium">
                                                            {band.band_name || `Band ${band.band_order}`}
                                                        </div>
                                                        <div className="text-zinc-500 text-xs">
                                                            {currency(band.threshold_lower, selectedJurisdictionData.currency)} – {' '}
                                                            {band.threshold_upper >= 999999999
                                                                ? '∞'
                                                                : currency(band.threshold_upper, selectedJurisdictionData.currency)
                                                            }
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className={`font-mono font-bold ${band.rate === 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                                                    {formatRate(band.rate)}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {/* Allowances */}
                        {allowances.length > 0 && (
                            <Card className="bg-zinc-900/30 border-zinc-800">
                                <CardHeader className="pb-2">
                                    <CardTitle className="text-sm text-zinc-400 flex items-center gap-2">
                                        <Receipt className="h-4 w-4" />
                                        Allowances & Thresholds
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        {allowances.map(allow => (
                                            <div
                                                key={allow.id}
                                                className="flex items-center justify-between p-3 bg-zinc-950/50 rounded-lg"
                                            >
                                                <span className="text-zinc-400 text-sm capitalize">
                                                    {allow.allowance_type.replace(/_/g, ' ')}
                                                </span>
                                                <span className="text-emerald-400 font-mono font-bold">
                                                    {allow.allowance_type.includes('rate')
                                                        ? formatRate(allow.amount)
                                                        : currency(allow.amount, selectedJurisdictionData.currency)
                                                    }
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {/* Capital Gains Rules */}
                        {cgtRules.length > 0 && (
                            <Card className="bg-zinc-900/30 border-zinc-800">
                                <CardHeader className="pb-2">
                                    <CardTitle className="text-sm text-zinc-400 flex items-center gap-2">
                                        <Percent className="h-4 w-4" />
                                        Capital Gains Tax
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                        {cgtRules.map(rule => (
                                            <div key={rule.id} className="p-3 bg-zinc-950/50 rounded-lg space-y-2">
                                                <div className="text-zinc-400 text-xs uppercase">
                                                    {rule.asset_type || 'General'}
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-zinc-500 text-sm">Short-term</span>
                                                    <span className={`font-mono ${rule.short_term_rate === 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                                                        {formatRate(rule.short_term_rate)}
                                                    </span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-zinc-500 text-sm">Long-term</span>
                                                    <span className={`font-mono ${rule.long_term_rate === 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                                                        {formatRate(rule.long_term_rate)}
                                                    </span>
                                                </div>
                                                {rule.primary_residence_exempt && (
                                                    <div className="text-emerald-500 text-xs">
                                                        ✓ Primary residence exempt
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </CardContent>
                            </Card>
                        )}
                    </>
                )}

                {/* No Jurisdiction Selected */}
                {!selectedJurisdiction && (
                    <Card className="bg-zinc-900/30 border-zinc-800 border-dashed">
                        <CardContent className="p-8 text-center">
                            <Globe className="h-12 w-12 text-zinc-700 mx-auto mb-4" />
                            <div className="text-zinc-400 font-medium">No jurisdiction selected</div>
                            <div className="text-zinc-600 text-sm mt-1">
                                Select a jurisdiction above to see applicable tax rules
                            </div>
                        </CardContent>
                    </Card>
                )}
            </div>
        </div>
    );
}
