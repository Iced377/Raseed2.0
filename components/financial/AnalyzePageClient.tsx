"use client";

import { useState, useEffect, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
    AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
    LineChart, Line, BarChart, Bar, Cell, CartesianGrid, Legend
} from "recharts";
import {
    Loader2, TrendingUp, TrendingDown, Search, CheckSquare, Square,
    DollarSign, SlidersHorizontal, Layers, Activity, ArrowLeft,
    Check, Calendar, Info, RefreshCw
} from "lucide-react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";

interface AnalyzePageClientProps {
    assets: any[];
    liabilities: any[];
    profile: any;
    currentAge: number;
    userId: string;
    isDemoMode: boolean;
}

// BACKTRACK GENERATOR FOR DEMO HISTORY (Calculates realistic past values for each asset & liability)
const generateDemoItemHistory = (item: any, isAsset: boolean) => {
    const dates = ['2024-01-15', '2024-04-15', '2024-07-15', '2024-10-15', '2025-01-15', new Date().toISOString().split('T')[0]];
    const currentValue = isAsset ? (item.monitor_value || 0) : (item.balance || 0);
    const growthRate = isAsset ? (item.growth_rate || 0) / 100 : 0;
    const contribution = isAsset ? (item.contribution_amount || 0) : 0;
    const monthlyPayment = !isAsset ? (item.monthly_payment || 0) : 0;

    let tempValue = currentValue;
    const history = [];

    // Process dates in reverse to backtrack from today
    for (let i = dates.length - 1; i >= 0; i--) {
        history.unshift({
            date: dates[i],
            value: Math.round(Math.max(0, tempValue))
        });

        if (i > 0) {
            const months = 3; // Approx 3 months per step
            if (isAsset) {
                const growthFactor = 1 + (growthRate * months / 12);
                tempValue = (tempValue - contribution * months) / growthFactor;
            } else {
                const interestRate = (item.interest_rate || 0) / 100;
                const interestFactor = 1 + (interestRate * months / 12);
                tempValue = (tempValue + monthlyPayment * months) / interestFactor;
            }
        }
    }
    return history;
};

export function AnalyzePageClient({
    assets = [],
    liabilities = [],
    profile,
    currentAge,
    userId,
    isDemoMode
}: AnalyzePageClientProps) {
    const supabase = createClient();

    // Selections state (defaults to all selected)
    const [selectedAssetIds, setSelectedAssetIds] = useState<string[]>(assets.map(a => a.id));
    const [selectedLiabilityIds, setSelectedLiabilityIds] = useState<string[]>(liabilities.map(l => l.id));

    // Filter states
    const [assetSearch, setAssetSearch] = useState("");
    const [liabilitySearch, setLiabilitySearch] = useState("");

    // History data and loading states
    const [loading, setLoading] = useState(!isDemoMode);
    const [assetHistory, setAssetHistory] = useState<any[]>([]);
    const [liabilityHistory, setLiabilityHistory] = useState<any[]>([]);
    const [chartView, setChartView] = useState<'combined' | 'compare' | 'breakdown'>('combined');

    // Expected Currency Formatter
    const currency = (val: number) => new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 0
    }).format(val);

    // Dynamic expected percentage calculations
    const currencyK = (val: number) => {
        if (Math.abs(val) >= 1000000) return `$${(val / 1000000).toFixed(1)}M`;
        if (Math.abs(val) >= 1000) return `$${(val / 1000).toFixed(0)}k`;
        return currency(val);
    };

    // Load History Data (Queries Supabase or simulates if in Demo Mode)
    useEffect(() => {
        const loadHistory = async () => {
            if (isDemoMode) {
                // Synthesize realistic history datasets
                const demoAssetHistory: any[] = [];
                const demoLiabilityHistory: any[] = [];

                assets.forEach(asset => {
                    const history = generateDemoItemHistory(asset, true);
                    history.forEach(h => {
                        demoAssetHistory.push({
                            item_id: asset.id,
                            date: h.date,
                            value: h.value
                        });
                    });
                });

                liabilities.forEach(liability => {
                    const history = generateDemoItemHistory(liability, false);
                    history.forEach(h => {
                        demoLiabilityHistory.push({
                            item_id: liability.id,
                            date: h.date,
                            value: h.value
                        });
                    });
                });

                setAssetHistory(demoAssetHistory);
                setLiabilityHistory(demoLiabilityHistory);
                setLoading(false);
            } else {
                try {
                    setLoading(true);
                    // Fetch histories in parallel from Supabase
                    const [assetsRes, liabilitiesRes] = await Promise.all([
                        supabase
                            .from('asset_history')
                            .select('*')
                            .order('date', { ascending: true }),
                        supabase
                            .from('liability_history')
                            .select('*')
                            .order('date', { ascending: true })
                    ]);

                    setAssetHistory(assetsRes.data || []);
                    setLiabilityHistory(liabilitiesRes.data || []);
                } catch (e) {
                    console.error("Failed to load historical values", e);
                } finally {
                    setLoading(false);
                }
            }
        };

        loadHistory();
    }, [isDemoMode, assets, liabilities]);

    // FILTERED LISTS
    const filteredAssets = useMemo(() => {
        return assets.filter(a =>
            a.name.toLowerCase().includes(assetSearch.toLowerCase()) ||
            a.type.toLowerCase().includes(assetSearch.toLowerCase())
        );
    }, [assets, assetSearch]);

    const filteredLiabilities = useMemo(() => {
        return liabilities.filter(l =>
            l.name.toLowerCase().includes(liabilitySearch.toLowerCase()) ||
            l.type.toLowerCase().includes(liabilitySearch.toLowerCase())
        );
    }, [liabilities, liabilitySearch]);

    // METRICS DYNAMIC TO SELECTIONS
    const selectedAssetsCurrentTotal = useMemo(() => {
        return assets
            .filter(a => selectedAssetIds.includes(a.id))
            .reduce((sum, a) => sum + (Number(a.monitor_value) || 0), 0);
    }, [assets, selectedAssetIds]);

    const selectedLiabilitiesCurrentTotal = useMemo(() => {
        return liabilities
            .filter(l => selectedLiabilityIds.includes(l.id))
            .reduce((sum, l) => sum + (Number(l.balance) || 0), 0);
    }, [liabilities, selectedLiabilityIds]);

    const selectedNetValueCurrent = selectedAssetsCurrentTotal - selectedLiabilitiesCurrentTotal;

    // Selected average return rate
    const selectedAssetsWeightedReturn = useMemo(() => {
        const chosenAssets = assets.filter(a => selectedAssetIds.includes(a.id));
        let totalVal = 0;
        let weightedSum = 0;

        chosenAssets.forEach(a => {
            const val = Number(a.monitor_value) || 0;
            const rate = Number(a.expected_return || a.growth_rate || 0);
            if (val > 0) {
                totalVal += val;
                weightedSum += val * rate;
            }
        });

        return totalVal > 0 ? (weightedSum / totalVal).toFixed(1) : "0.0";
    }, [assets, selectedAssetIds]);

    // Selected yields & monthly payments
    const selectedMonthlyContribution = useMemo(() => {
        return assets
            .filter(a => selectedAssetIds.includes(a.id))
            .reduce((sum, a) => {
                const amt = Number(a.contribution_amount) || 0;
                const freq = a.contribution_frequency || 'monthly';
                if (freq === 'monthly') return sum + amt;
                if (freq === 'weekly') return sum + (amt * 52 / 12);
                if (freq === 'quarterly') return sum + (amt * 4 / 12);
                if (freq === 'annually') return sum + (amt / 12);
                return sum;
            }, 0);
    }, [assets, selectedAssetIds]);

    const selectedMonthlyLiabilityPayments = useMemo(() => {
        return liabilities
            .filter(l => selectedLiabilityIds.includes(l.id))
            .reduce((sum, l) => sum + (Number(l.monthly_payment) || 0), 0);
    }, [liabilities, selectedLiabilityIds]);

    // TIME-SERIES INTERACTIVE AGGREGATION ENGINE (With forward filling)
    const aggregatedChartData = useMemo(() => {
        if (selectedAssetIds.length === 0 && selectedLiabilityIds.length === 0) return [];

        // 1. Gather all unique dates across histories
        const uniqueDates = new Set<string>();

        const activeAssetHistory = assetHistory.filter(h => selectedAssetIds.includes(h.item_id));
        const activeLiabilityHistory = liabilityHistory.filter(h => selectedLiabilityIds.includes(h.item_id));

        activeAssetHistory.forEach(h => uniqueDates.add(h.date));
        activeLiabilityHistory.forEach(h => uniqueDates.add(h.date));

        // Always ensure today is included
        const todayStr = new Date().toISOString().split('T')[0];
        uniqueDates.add(todayStr);

        const sortedDates = Array.from(uniqueDates).sort();

        // 2. Map date-by-date forward-filling values
        const runningValues: Record<string, number> = {};
        assets.forEach(a => { runningValues[a.id] = 0; });
        liabilities.forEach(l => { runningValues[l.id] = 0; });

        // Index asset history: item_id -> date -> value
        const assetHistoryIndexed: Record<string, Record<string, number>> = {};
        activeAssetHistory.forEach(h => {
            if (!assetHistoryIndexed[h.item_id]) assetHistoryIndexed[h.item_id] = {};
            assetHistoryIndexed[h.item_id][h.date] = Number(h.value);
        });

        // Index liability history: item_id -> date -> value
        const liabilityHistoryIndexed: Record<string, Record<string, number>> = {};
        activeLiabilityHistory.forEach(h => {
            if (!liabilityHistoryIndexed[h.item_id]) liabilityHistoryIndexed[h.item_id] = {};
            liabilityHistoryIndexed[h.item_id][h.date] = Number(h.value);
        });

        // 3. Compile timeline dataset
        return sortedDates.map(date => {
            let sumAssets = 0;
            let sumLiabilities = 0;
            const details: Record<string, number> = {};

            assets.forEach(a => {
                if (selectedAssetIds.includes(a.id)) {
                    const exactVal = assetHistoryIndexed[a.id]?.[date];
                    if (exactVal !== undefined) {
                        runningValues[a.id] = exactVal;
                    }
                    sumAssets += runningValues[a.id];
                    details[a.name] = runningValues[a.id];
                }
            });

            liabilities.forEach(l => {
                if (selectedLiabilityIds.includes(l.id)) {
                    const exactVal = liabilityHistoryIndexed[l.id]?.[date];
                    if (exactVal !== undefined) {
                        runningValues[l.id] = exactVal;
                    }
                    sumLiabilities += runningValues[l.id];
                    // Keep liability as a positive value for comparison or negative? 
                    // Let's store raw positive values for individual comparison to show size, but aggregate is subtracted.
                    details[l.name] = runningValues[l.id];
                }
            });

            return {
                date: date,
                formattedDate: new Date(date).toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
                assets: sumAssets,
                liabilities: sumLiabilities,
                netValue: sumAssets - sumLiabilities,
                ...details
            };
        });

    }, [selectedAssetIds, selectedLiabilityIds, assetHistory, liabilityHistory, assets, liabilities]);

    // COMPARE GRAPH STYLING COLORS PALETTE
    const getItemColor = (index: number, isAsset: boolean) => {
        const assetPalette = ['#10b981', '#06b6d4', '#3b82f6', '#8b5cf6', '#a855f7', '#ec4899', '#f43f5e']; // greens, cyans, blues, purples
        const liabilityPalette = ['#f97316', '#ef4444', '#f59e0b', '#eab308', '#dc2626']; // oranges, reds, ambers
        const palette = isAsset ? assetPalette : liabilityPalette;
        return palette[index % palette.length];
    };

    // Selected item names for comparison chart mapping
    const selectedAssetNames = useMemo(() => {
        return assets.filter(a => selectedAssetIds.includes(a.id)).map(a => a.name);
    }, [assets, selectedAssetIds]);

    const selectedLiabilityNames = useMemo(() => {
        return liabilities.filter(l => selectedLiabilityIds.includes(l.id)).map(l => l.name);
    }, [liabilities, selectedLiabilityIds]);

    // Waterfall Breakdown Data compilation (current values)
    const breakdownChartData = useMemo(() => {
        const assetGroups: Record<string, number> = {};
        assets.filter(a => selectedAssetIds.includes(a.id)).forEach(a => {
            assetGroups[a.type] = (assetGroups[a.type] || 0) + (Number(a.monitor_value) || 0);
        });

        const liabilityGroups: Record<string, number> = {};
        liabilities.filter(l => selectedLiabilityIds.includes(l.id)).forEach(l => {
            liabilityGroups[l.type] = (liabilityGroups[l.type] || 0) + (Number(l.balance) || 0);
        });

        const assetBar = { name: 'Selected Assets', base: 0, ...assetGroups };
        // liabilities float above net worth
        const liabilityBar = { name: 'Selected Liabilities', base: Math.max(0, selectedNetValueCurrent), ...liabilityGroups };
        const netWorthBar = { name: 'Net Subset', base: 0, net_worth: selectedNetValueCurrent };

        return {
            data: [assetBar, liabilityBar, netWorthBar],
            assetKeys: Object.keys(assetGroups),
            liabilityKeys: Object.keys(liabilityGroups)
        };
    }, [assets, liabilities, selectedAssetIds, selectedLiabilityIds, selectedNetValueCurrent]);

    // Picklist action triggers
    const toggleAsset = (id: string) => {
        setSelectedAssetIds(prev =>
            prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
        );
    };

    const toggleLiability = (id: string) => {
        setSelectedLiabilityIds(prev =>
            prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
        );
    };

    const selectAllAssets = () => setSelectedAssetIds(assets.map(a => a.id));
    const clearAllAssets = () => setSelectedAssetIds([]);
    const selectAllLiabilities = () => setSelectedLiabilityIds(liabilities.map(l => l.id));
    const clearAllLiabilities = () => setSelectedLiabilityIds([]);

    // CUSTOM TOOLTIPS
    const CustomCombinedTooltip = ({ active, payload, label }: any) => {
        if (!active || !payload || !payload.length) return null;
        const data = payload[0].payload;
        return (
            <div className="bg-zinc-950/95 border border-zinc-800 p-3 rounded-lg shadow-2xl text-xs backdrop-blur-xl">
                <p className="font-bold text-zinc-400 mb-2 border-b border-zinc-800 pb-1">{data.formattedDate} snapshot</p>
                <div className="space-y-1.5 font-mono">
                    <div className="flex justify-between gap-6">
                        <span className="text-emerald-400">Assets:</span>
                        <span className="text-zinc-200">{currency(data.assets)}</span>
                    </div>
                    <div className="flex justify-between gap-6">
                        <span className="text-red-400">Liabilities:</span>
                        <span className="text-zinc-200">{currency(data.liabilities)}</span>
                    </div>
                    <div className="flex justify-between gap-6 font-bold border-t border-zinc-800 pt-1 text-zinc-100">
                        <span className="text-blue-400">Net Subset Value:</span>
                        <span>{currency(data.netValue)}</span>
                    </div>
                </div>
            </div>
        );
    };

    const CustomCompareTooltip = ({ active, payload, label }: any) => {
        if (!active || !payload || !payload.length) return null;
        // Filter out items with 0 values
        const items = payload.filter((p: any) => Number(p.value) > 0);
        if (items.length === 0) return null;

        const data = payload[0].payload;

        return (
            <div className="bg-zinc-950/95 border border-zinc-800 p-3 rounded-lg shadow-2xl text-xs max-h-64 overflow-y-auto backdrop-blur-xl custom-scrollbar">
                <p className="font-bold text-zinc-400 mb-2 border-b border-zinc-800 pb-1">{data.formattedDate} compare</p>
                <div className="space-y-1">
                    {items.map((item: any) => (
                        <div key={item.dataKey} className="flex items-center justify-between gap-6 text-[11px]">
                            <div className="flex items-center gap-1.5">
                                <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: item.color || item.stroke }} />
                                <span className="text-zinc-400 truncate max-w-[120px]">{item.name}</span>
                            </div>
                            <span className="font-mono text-zinc-200 font-bold">{currency(item.value)}</span>
                        </div>
                    ))}
                </div>
            </div>
        );
    };

    const CustomBreakdownTooltip = ({ active, payload, label }: any) => {
        if (!active || !payload || !payload.length) return null;
        const items = payload.filter((p: any) => p.dataKey !== 'base');
        if (items.length === 0) return null;

        let total = 0;
        if (label === 'Selected Assets') total = selectedAssetsCurrentTotal;
        else if (label === 'Selected Liabilities') total = selectedLiabilitiesCurrentTotal;
        else if (label === 'Net Subset') total = selectedNetValueCurrent;

        return (
            <div className="bg-zinc-950/95 border border-zinc-800 p-3 rounded-lg shadow-2xl text-xs backdrop-blur-xl">
                <p className="font-bold text-zinc-300 mb-2">{label}</p>
                <div className="space-y-1">
                    {items.map((item: any) => {
                        const val = Number(item.value);
                        const pct = total !== 0 ? ((val / total) * 100).toFixed(1) : '0.0';
                        const showPct = label !== 'Net Subset' && item.dataKey !== 'net_worth';
                        return (
                            <div key={item.dataKey} className="flex items-center justify-between gap-6 font-mono text-[11px]">
                                <div className="flex items-center gap-1.5">
                                    <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: item.fill }} />
                                    <span className="text-zinc-400 capitalize">{item.name.replace('_', ' ')}</span>
                                </div>
                                <div>
                                    <span className="text-zinc-200 font-bold mr-1">{currency(val)}</span>
                                    {showPct && <span className="text-zinc-600">({pct}%)</span>}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    };

    if (loading) {
        return (
            <div className="h-screen bg-black flex flex-col items-center justify-center text-zinc-400">
                <Loader2 className="animate-spin h-8 w-8 text-emerald-400 mb-3" />
                <div className="animate-pulse">Analyzing portfolio history...</div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-black text-foreground p-4 md:p-8 overflow-y-auto pb-28">
            <div className="max-w-7xl mx-auto flex flex-col gap-6">
                
                {/* 1. HEADER SECTION */}
                <header className="flex items-center gap-4 shrink-0 justify-between">
                    <div className="flex items-center gap-4">
                        <Link href="/" className="p-2.5 rounded-full bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 hover:border-zinc-700 transition-colors shadow-lg">
                            <ArrowLeft className="h-4 w-4 text-zinc-400" />
                        </Link>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-xl md:text-2xl font-bold tracking-tight text-white">Portfolio Analyzer</h1>
                                {isDemoMode && (
                                    <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/30">
                                        DEMO MODE
                                    </span>
                                )}
                            </div>
                            <p className="text-zinc-400 text-xs mt-0.5">Quiet analysis of custom asset and liability subsets.</p>
                        </div>
                    </div>
                    
                    {/* Expected weights */}
                    <div className="hidden sm:flex flex-col items-end text-right">
                        <div className="text-xs text-zinc-500 font-medium uppercase tracking-wider">Expected Return Rate</div>
                        <div className="text-xl font-bold text-emerald-400 flex items-center gap-1 font-mono">
                            {selectedAssetsWeightedReturn}%
                            <TrendingUp className="h-4 w-4 text-emerald-400" />
                        </div>
                    </div>
                </header>

                {/* 2. CORE DISPLAY LAYOUT */}
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
                    
                    {/* CHART AREA (Wider, takes 2 cols) */}
                    <div className="xl:col-span-2 flex flex-col gap-6 w-full">
                        <Card className="border-none bg-zinc-900/40 backdrop-blur-2xl shadow-2xl relative overflow-hidden">
                            {/* Subtle Ambient Glow */}
                            <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />
                            <div className="absolute bottom-0 left-0 w-64 h-64 bg-blue-500/5 rounded-full blur-3xl pointer-events-none" />
                            
                            <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2 z-10 relative">
                                <div>
                                    <CardTitle className="text-zinc-200 font-bold text-base flex items-center gap-2">
                                        <Activity className="h-4 w-4 text-emerald-400" /> Dynamic Visualizer
                                    </CardTitle>
                                    <p className="text-[11px] text-zinc-500">Visualization dynamically computed for selected subset.</p>
                                </div>
                                
                                {/* Chart view selector */}
                                <Tabs value={chartView} onValueChange={(v: any) => setChartView(v)} className="w-full sm:w-auto">
                                    <TabsList className="bg-zinc-950 border border-zinc-800 p-0.5 rounded-lg flex">
                                        <TabsTrigger value="combined" className="text-xs font-semibold px-3 py-1.5 rounded-md flex-1 sm:flex-none">
                                            Combined
                                        </TabsTrigger>
                                        <TabsTrigger value="compare" className="text-xs font-semibold px-3 py-1.5 rounded-md flex-1 sm:flex-none">
                                            Compare
                                        </TabsTrigger>
                                        <TabsTrigger value="breakdown" className="text-xs font-semibold px-3 py-1.5 rounded-md flex-1 sm:flex-none">
                                            Breakdown
                                        </TabsTrigger>
                                    </TabsList>
                                </Tabs>
                            </CardHeader>
                            
                            <CardContent className="h-[360px] md:h-[400px] pt-4 pb-4 z-10 relative">
                                {aggregatedChartData.length === 0 ? (
                                    <div className="h-full flex flex-col items-center justify-center text-zinc-500 text-sm gap-2">
                                        <Layers className="h-8 w-8 text-zinc-700 animate-bounce" />
                                        <span>Select at least one asset or liability to load graph data.</span>
                                    </div>
                                ) : (
                                    <ResponsiveContainer width="100%" height="100%">
                                        {chartView === 'combined' ? (
                                            <AreaChart data={aggregatedChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                                <defs>
                                                    <linearGradient id="selectedNetWorthGrad" x1="0" y1="0" x2="0" y2="1">
                                                        <stop offset="5%" stopColor={selectedNetValueCurrent >= 0 ? "#10b981" : "#ef4444"} stopOpacity={0.25}/>
                                                        <stop offset="95%" stopColor={selectedNetValueCurrent >= 0 ? "#10b981" : "#ef4444"} stopOpacity={0}/>
                                                    </linearGradient>
                                                </defs>
                                                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} opacity={0.3} />
                                                <XAxis dataKey="formattedDate" stroke="#71717a" fontSize={10} tickLine={false} axisLine={false} />
                                                <YAxis stroke="#71717a" fontSize={10} tickLine={false} axisLine={false} tickFormatter={currencyK} />
                                                <Tooltip content={<CustomCombinedTooltip />} />
                                                <Area
                                                    type="monotone"
                                                    dataKey="netValue"
                                                    stroke={selectedNetValueCurrent >= 0 ? "#10b981" : "#ef4444"}
                                                    strokeWidth={2.5}
                                                    fillOpacity={1}
                                                    fill="url(#selectedNetWorthGrad)"
                                                />
                                            </AreaChart>
                                        ) : chartView === 'compare' ? (
                                            <LineChart data={aggregatedChartData} margin={{ top: 10, right: 15, left: -20, bottom: 0 }}>
                                                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} opacity={0.3} />
                                                <XAxis dataKey="formattedDate" stroke="#71717a" fontSize={10} tickLine={false} axisLine={false} />
                                                <YAxis stroke="#71717a" fontSize={10} tickLine={false} axisLine={false} tickFormatter={currencyK} />
                                                <Tooltip content={<CustomCompareTooltip />} />
                                                
                                                {/* Assets lines */}
                                                {selectedAssetNames.map((name, index) => (
                                                    <Line
                                                        key={name}
                                                        type="monotone"
                                                        dataKey={name}
                                                        name={name}
                                                        stroke={getItemColor(index, true)}
                                                        strokeWidth={2}
                                                        dot={false}
                                                        activeDot={{ r: 4 }}
                                                    />
                                                ))}

                                                {/* Liabilities lines */}
                                                {selectedLiabilityNames.map((name, index) => (
                                                    <Line
                                                        key={name}
                                                        type="monotone"
                                                        dataKey={name}
                                                        name={`${name} (Debt)`}
                                                        stroke={getItemColor(index, false)}
                                                        strokeWidth={1.8}
                                                        strokeDasharray="4 4"
                                                        dot={false}
                                                        activeDot={{ r: 4 }}
                                                    />
                                                ))}
                                            </LineChart>
                                        ) : (
                                            <BarChart data={breakdownChartData.data} margin={{ top: 20, right: 10, left: -20, bottom: 0 }}>
                                                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} opacity={0.3} />
                                                <XAxis dataKey="name" stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
                                                <YAxis hide />
                                                <Tooltip content={<CustomBreakdownTooltip />} cursor={{ fill: 'transparent' }} />
                                                
                                                {/* Transparent Base Stacker */}
                                                <Bar dataKey="base" stackId="a" fill="transparent" stroke="none" fillOpacity={0} />

                                                {/* Asset Segments */}
                                                {breakdownChartData.assetKeys.map((key, index) => (
                                                    <Bar key={key} dataKey={key} stackId="a" fill={getItemColor(index, true)} />
                                                ))}

                                                {/* Liability Segments */}
                                                {breakdownChartData.liabilityKeys.map((key, index) => (
                                                    <Bar key={key} dataKey={key} stackId="a" fill={getItemColor(index, false)} />
                                                ))}

                                                {/* Net Worth Segment */}
                                                <Bar dataKey="net_worth" stackId="a" fill="#3b82f6" radius={[4, 4, 4, 4]} />
                                            </BarChart>
                                        )}
                                    </ResponsiveContainer>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* SELECTION CARD PANEL (Takes 1 col) */}
                    <div className="flex flex-col gap-6 w-full">
                        <Card className="border-none bg-zinc-900/40 backdrop-blur-2xl shadow-2xl">
                            <CardHeader className="pb-3 border-b border-zinc-800">
                                <CardTitle className="text-zinc-200 font-bold text-base flex items-center gap-2">
                                    <SlidersHorizontal className="h-4 w-4 text-emerald-400" /> Subset Picklist
                                </CardTitle>
                                <p className="text-[11px] text-zinc-500">Tick items to toggle their inclusions in the dataset.</p>
                            </CardHeader>
                            
                            <CardContent className="pt-4 flex flex-col gap-5 max-h-[380px] md:max-h-[460px] overflow-y-auto custom-scrollbar">
                                
                                {/* A. ASSETS PICKLIST */}
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between">
                                        <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-widest flex items-center gap-1.5">
                                            <div className="w-1.5 h-3 rounded-full bg-emerald-500" />
                                            Assets Subset ({selectedAssetIds.length})
                                        </h4>
                                        <div className="flex gap-2 text-[10px]">
                                            <button onClick={selectAllAssets} className="text-zinc-500 hover:text-white transition-colors">All</button>
                                            <span className="text-zinc-800">|</span>
                                            <button onClick={clearAllAssets} className="text-zinc-500 hover:text-white transition-colors">None</button>
                                        </div>
                                    </div>
                                    
                                    {/* Asset Search */}
                                    <div className="relative">
                                        <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-500" />
                                        <Input
                                            placeholder="Search assets..."
                                            value={assetSearch}
                                            onChange={(e) => setAssetSearch(e.target.value)}
                                            className="h-8 pl-8 bg-zinc-950 border-zinc-800 text-xs text-white placeholder-zinc-600 focus:border-zinc-700 focus:ring-0"
                                        />
                                    </div>

                                    {/* Asset Rows list */}
                                    <div className="space-y-1 max-h-40 overflow-y-auto custom-scrollbar">
                                        {filteredAssets.map((asset, idx) => {
                                            const isSelected = selectedAssetIds.includes(asset.id);
                                            return (
                                                <div
                                                    key={asset.id}
                                                    onClick={() => toggleAsset(asset.id)}
                                                    className={`flex items-center justify-between p-2 rounded-lg transition-all duration-200 cursor-pointer ${
                                                        isSelected 
                                                            ? 'bg-emerald-950/20 border border-emerald-800/30 hover:bg-emerald-950/30' 
                                                            : 'bg-zinc-950/40 border border-transparent hover:bg-zinc-800/20 hover:border-zinc-800/50'
                                                    }`}
                                                >
                                                    <div className="flex items-center gap-2.5 truncate">
                                                        <div className="shrink-0 text-zinc-500">
                                                            {isSelected ? (
                                                                <CheckSquare className="h-4 w-4 text-emerald-400 fill-emerald-950/40" />
                                                            ) : (
                                                                <Square className="h-4 w-4" />
                                                            )}
                                                        </div>
                                                        <div className="truncate">
                                                            <div className={`text-xs font-semibold truncate ${isSelected ? 'text-emerald-100' : 'text-zinc-400'}`}>
                                                                {asset.name}
                                                            </div>
                                                            <div className="text-[9px] text-zinc-600 capitalize">
                                                                {asset.type.replace('_', ' ')}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="text-right shrink-0 ml-2">
                                                        <span className="font-mono text-xs font-bold text-zinc-200">
                                                            {currency(asset.monitor_value)}
                                                        </span>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                        {filteredAssets.length === 0 && (
                                            <div className="text-center py-4 text-xs text-zinc-600">No assets found</div>
                                        )}
                                    </div>
                                </div>

                                {/* B. LIABILITIES PICKLIST */}
                                <div className="space-y-3 pt-2 border-t border-zinc-800/50">
                                    <div className="flex items-center justify-between">
                                        <h4 className="text-xs font-bold text-red-400 uppercase tracking-widest flex items-center gap-1.5">
                                            <div className="w-1.5 h-3 rounded-full bg-red-500" />
                                            Liabilities Subset ({selectedLiabilityIds.length})
                                        </h4>
                                        <div className="flex gap-2 text-[10px]">
                                            <button onClick={selectAllLiabilities} className="text-zinc-500 hover:text-white transition-colors">All</button>
                                            <span className="text-zinc-800">|</span>
                                            <button onClick={clearAllLiabilities} className="text-zinc-500 hover:text-white transition-colors">None</button>
                                        </div>
                                    </div>
                                    
                                    {/* Liability Search */}
                                    <div className="relative">
                                        <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-500" />
                                        <Input
                                            placeholder="Search liabilities..."
                                            value={liabilitySearch}
                                            onChange={(e) => setLiabilitySearch(e.target.value)}
                                            className="h-8 pl-8 bg-zinc-950 border-zinc-800 text-xs text-white placeholder-zinc-600 focus:border-zinc-700 focus:ring-0"
                                        />
                                    </div>

                                    {/* Liability Rows list */}
                                    <div className="space-y-1 max-h-40 overflow-y-auto custom-scrollbar">
                                        {filteredLiabilities.map((liability, idx) => {
                                            const isSelected = selectedLiabilityIds.includes(liability.id);
                                            return (
                                                <div
                                                    key={liability.id}
                                                    onClick={() => toggleLiability(liability.id)}
                                                    className={`flex items-center justify-between p-2 rounded-lg transition-all duration-200 cursor-pointer ${
                                                        isSelected 
                                                            ? 'bg-red-950/20 border border-red-800/30 hover:bg-red-950/30' 
                                                            : 'bg-zinc-950/40 border border-transparent hover:bg-zinc-800/20 hover:border-zinc-800/50'
                                                    }`}
                                                >
                                                    <div className="flex items-center gap-2.5 truncate">
                                                        <div className="shrink-0 text-zinc-500">
                                                            {isSelected ? (
                                                                <CheckSquare className="h-4 w-4 text-red-400 fill-red-950/40" />
                                                            ) : (
                                                                <Square className="h-4 w-4" />
                                                            )}
                                                        </div>
                                                        <div className="truncate">
                                                            <div className={`text-xs font-semibold truncate ${isSelected ? 'text-red-100' : 'text-zinc-400'}`}>
                                                                {liability.name}
                                                            </div>
                                                            <div className="text-[9px] text-zinc-600 capitalize">
                                                                {liability.type.replace('_', ' ')}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="text-right shrink-0 ml-2">
                                                        <span className="font-mono text-xs font-bold text-zinc-200">
                                                            {currency(liability.balance)}
                                                        </span>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                        {filteredLiabilities.length === 0 && (
                                            <div className="text-center py-4 text-xs text-zinc-600">No liabilities found</div>
                                        )}
                                    </div>
                                </div>

                            </CardContent>
                        </Card>
                    </div>
                </div>

                {/* 3. DYNAMIC METRICS SUMMARY GRID */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <Card className="border-none bg-zinc-900/40 backdrop-blur-xl">
                        <CardContent className="p-4 flex items-center justify-between">
                            <div>
                                <p className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Selected Assets</p>
                                <h3 className="text-xl font-bold text-white mt-1 font-mono">{currency(selectedAssetsCurrentTotal)}</h3>
                            </div>
                            <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400">
                                <DollarSign className="h-4 w-4" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-none bg-zinc-900/40 backdrop-blur-xl">
                        <CardContent className="p-4 flex items-center justify-between">
                            <div>
                                <p className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Selected Liabilities</p>
                                <h3 className="text-xl font-bold text-white mt-1 font-mono">{currency(selectedLiabilitiesCurrentTotal)}</h3>
                            </div>
                            <div className="p-2.5 rounded-lg bg-red-500/10 text-red-400">
                                <DollarSign className="h-4 w-4" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-none bg-zinc-900/40 backdrop-blur-xl">
                        <CardContent className="p-4 flex items-center justify-between">
                            <div>
                                <p className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Selected Net Subset</p>
                                <h3 className={`text-xl font-bold mt-1 font-mono ${selectedNetValueCurrent >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                                    {currency(selectedNetValueCurrent)}
                                </h3>
                            </div>
                            <div className={`p-2.5 rounded-lg ${selectedNetValueCurrent >= 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                                {selectedNetValueCurrent >= 0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-none bg-zinc-900/40 backdrop-blur-xl">
                        <CardContent className="p-4 flex items-center justify-between">
                            <div>
                                <p className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Weighted Growth Rate</p>
                                <h3 className="text-xl font-bold text-blue-400 mt-1 font-mono">{selectedAssetsWeightedReturn}%</h3>
                            </div>
                            <div className="p-2.5 rounded-lg bg-blue-500/10 text-blue-400">
                                <Activity className="h-4 w-4" />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* 4. DYNAMIC AUTOMATED TEXT INSIGHTS */}
                <Card className="border-none bg-zinc-900/30 backdrop-blur-2xl relative overflow-hidden">
                    <CardContent className="p-4 sm:p-5 flex items-start gap-4">
                        <div className="shrink-0 p-2.5 rounded-full bg-zinc-950 border border-zinc-800 text-blue-400 mt-0.5">
                            <Info className="h-4 w-4" />
                        </div>
                        <div className="space-y-1.5">
                            <h4 className="text-xs uppercase font-bold tracking-wider text-zinc-400">AI Portfolio Insight</h4>
                            <p className="text-xs md:text-sm text-zinc-300 leading-relaxed">
                                {selectedAssetIds.length === 0 && selectedLiabilityIds.length === 0 ? (
                                    "Select items in the picklist above to compile an automatic asset/liability dynamic analysis."
                                ) : (
                                    <>
                                        This selected sub-portfolio holds <span className="font-bold text-white font-mono">{currency(selectedAssetsCurrentTotal)}</span> in active assets growing at a weighted rate of <span className="font-bold text-emerald-400 font-mono">{selectedAssetsWeightedReturn}%</span> annually, balanced against <span className="font-bold text-white font-mono">{currency(selectedLiabilitiesCurrentTotal)}</span> in debt.
                                        {selectedMonthlyContribution > 0 && (
                                            <>
                                                {" "}You are contributing <span className="font-bold text-emerald-400 font-mono">{currency(selectedMonthlyContribution)}</span> monthly to these assets,
                                            </>
                                        )}
                                        {selectedMonthlyLiabilityPayments > 0 ? (
                                            <>
                                                {" "}which is offset by <span className="font-bold text-red-400 font-mono">{currency(selectedMonthlyLiabilityPayments)}/mo</span> in liability paydowns, resulting in a net monthly wealth-flow of <span className="font-bold text-white font-mono">{currency(selectedMonthlyContribution - selectedMonthlyLiabilityPayments)}</span>.
                                            </>
                                        ) : (
                                            " with zero current ongoing liability payments, resulting in an unencumbered compound growth structure."
                                        )}
                                    </>
                                )}
                            </p>
                        </div>
                    </CardContent>
                </Card>

            </div>
        </div>
    );
}
