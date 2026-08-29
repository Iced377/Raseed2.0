"use client";

import { useState, useEffect, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, LineChart, Line } from "recharts";
import { Loader2, TrendingUp, TrendingDown, Edit2, Check, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";

export function NetWorthBreakdown({
    initialAssets = [],
    initialLiabilities = []
}: {
    initialAssets?: any[],
    initialLiabilities?: any[]
}) {
    const [loading, setLoading] = useState(initialAssets.length === 0 && initialLiabilities.length === 0);
    const [assets, setAssets] = useState<any[]>(initialAssets);
    const [liabilities, setLiabilities] = useState<any[]>(initialLiabilities);
    const [history, setHistory] = useState<any[]>([]);
    const [view, setView] = useState<'waterfall' | 'trend'>('waterfall');

    // Inline Edit State
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editValue, setEditValue] = useState("");

    const supabase = createClient();

    const loadData = async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) {
                setLoading(false);
                return;
            }

            const { data: aData } = await supabase.from('assets').select('*').eq('user_id', user.id);
            const { data: lData } = await supabase.from('liabilities').select('*').eq('user_id', user.id);
            const { data: hData } = await supabase.from('wealth_history').select('*').eq('user_id', user.id).order('date', { ascending: true });

            // Trigger snapshot if none exists for today
            if (!hData || hData.length === 0 || hData[hData.length - 1].date !== new Date().toISOString().split('T')[0]) {
                await supabase.rpc('capture_wealth_snapshot');
            }

            setAssets(aData || []);
            setLiabilities(lData || []);
            setHistory(hData || []);
        } catch (e) {
            console.error("Error loading net worth data:", e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (initialAssets.length > 0 || initialLiabilities.length > 0) {
            setAssets(initialAssets);
            setLiabilities(initialLiabilities);
            setLoading(false);
        } else {
            loadData();
        }

        // Listen for wealth updates from other components
        const handleWealthUpdate = () => loadData();
        window.addEventListener('wealth-updated', handleWealthUpdate);

        return () => window.removeEventListener('wealth-updated', handleWealthUpdate);
    }, [initialAssets, initialLiabilities]);

    const totals = useMemo(() => {
        const totalAssets = assets.reduce((acc, curr) => acc + (Number(curr.monitor_value) || 0), 0);
        const totalLiabilities = liabilities.reduce((acc, curr) => acc + (Number(curr.balance) || 0), 0);
        return {
            assets: totalAssets,
            liabilities: totalLiabilities,
            netWorth: totalAssets - totalLiabilities
        };
    }, [assets, liabilities]);

    // Generate shades for categories
    const getShade = (index: number, type: 'asset' | 'liability') => {
        // Tailwind-ish hex codes
        const greens = ['#10b981', '#059669', '#34d399', '#047857', '#6ee7b7']; // Emerald 500, 600, 400, 700, 300
        const reds = ['#ef4444', '#dc2626', '#f87171', '#b91c1c', '#fca5a5'];   // Red 500, 600, 400, 700, 300
        const palette = type === 'asset' ? greens : reds;
        return palette[index % palette.length];
    };

    const { waterfallData, assetKeys, liabilityKeys } = useMemo(() => {
        // 1. Group Assets by Type
        const assetGroups: Record<string, number> = {};
        assets.forEach(a => {
            assetGroups[a.type] = (assetGroups[a.type] || 0) + (Number(a.monitor_value) || 0);
        });

        // 2. Group Liabilities by Type
        const liabilityGroups: Record<string, number> = {};
        liabilities.forEach(l => {
            liabilityGroups[l.type] = (liabilityGroups[l.type] || 0) + (Number(l.balance) || 0);
        });

        const netWorth = totals.netWorth;

        // 3. Construct Data Objects
        // Assets Bar: Start at 0, stack simple categories
        const assetBar = { name: 'Assets', base: 0, ...assetGroups };

        // Liabilities Bar: Start at NetWorth, stack liability categories
        // Note: 'base' pushes them up to float
        const liabilityBar = { name: 'Liabilities', base: netWorth, ...liabilityGroups };

        // Net Worth Bar: Just the total
        const netWorthBar = { name: 'Net Worth', base: 0, net_worth: netWorth };

        return {
            waterfallData: [assetBar, liabilityBar, netWorthBar],
            assetKeys: Object.keys(assetGroups),
            liabilityKeys: Object.keys(liabilityGroups)
        };

    }, [assets, liabilities, totals]);

    const currency = (val: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val);

    if (loading) return <div className="h-96 flex items-center justify-center text-zinc-500"><Loader2 className="animate-spin mr-2" /> Loading Financials...</div>;

    const CustomTooltip = ({ active, payload, label }: any) => {
        if (!active || !payload || !payload.length) return null;

        // Filter out 'base'
        const items = payload.filter((p: any) => p.dataKey !== 'base');

        if (items.length === 0) return null;

        // Determine Total for % calc logic
        let total = 0;
        if (label === 'Assets') total = totals.assets;
        else if (label === 'Liabilities') total = totals.liabilities;
        else if (label === 'Net Worth') total = totals.netWorth;

        return (
            <div className="bg-zinc-900 border border-zinc-800 p-3 rounded-lg shadow-xl text-xs">
                <p className="font-bold text-zinc-300 mb-2">{label}</p>
                {items.map((item: any) => {
                    const val = Number(item.value);
                    const pct = total !== 0 ? ((val / total) * 100).toFixed(1) : '0.0';
                    const name = item.name.replace('_', ' ');

                    // Don't show % for Net Worth total bar itself
                    const showPct = label !== 'Net Worth' && item.dataKey !== 'net_worth';

                    return (
                        <div key={item.dataKey} className="flex items-center gap-4 justify-between mb-1 last:mb-0">
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.fill }} />
                                <span className="text-zinc-400 capitalize">{name}</span>
                            </div>
                            <div className="text-right">
                                <span className="text-zinc-200 font-mono mr-2">{currency(val)}</span>
                                {showPct && <span className="text-zinc-500">({pct}%)</span>}
                            </div>
                        </div>
                    );
                })}
            </div>
        );
    };

    return (
        <Card className="border-none bg-zinc-900/50 backdrop-blur-xl h-full">
            <CardHeader className="pb-1 pt-3">
                <CardTitle className="text-zinc-400 font-medium text-sm truncate">Net Worth</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col h-full gap-3 pt-0 pb-2">
                {/* Net Worth Number */}
                <div className="text-center py-2">
                    <div className="text-3xl font-bold text-white">{currency(totals.netWorth)}</div>
                    <div className="flex justify-center gap-3 mt-2 text-xs">
                        <span className="text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded">
                            Assets: {currency(totals.assets)}
                        </span>
                        <span className="text-red-500 bg-red-500/10 px-2 py-0.5 rounded">
                            Liabilities: {currency(totals.liabilities)}
                        </span>
                    </div>
                </div>

                {/* View Toggle */}
                <div className="flex gap-2 justify-center">
                    <button
                        onClick={() => setView('waterfall')}
                        className={`px-4 py-1.5 text-xs font-medium rounded-md transition-all ${view === 'waterfall' ? 'btn-primary' : 'btn-secondary'}`}
                    >
                        Breakdown
                    </button>
                    <button
                        onClick={() => setView('trend')}
                        className={`px-4 py-1.5 text-xs font-medium rounded-md transition-all ${view === 'trend' ? 'btn-primary' : 'btn-secondary'}`}
                    >
                        Trend
                    </button>
                </div>

                {/* Chart */}
                <div className="h-[200px] flex-1 min-h-0">
                    {view === 'waterfall' ? (
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={waterfallData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                                <XAxis dataKey="name" stroke="#52525b" fontSize={12} tickLine={false} axisLine={false} />
                                <YAxis hide />
                                <Tooltip content={<CustomTooltip />} cursor={{ fill: 'transparent' }} />

                                {/* Transparent Base Stacker */}
                                <Bar dataKey="base" stackId="a" fill="transparent" stroke="none" fillOpacity={0} />

                                {/* Asset Segments */}
                                {assetKeys.map((key, index) => (
                                    <Bar key={key} dataKey={key} stackId="a" fill={getShade(index, 'asset')} radius={[0, 0, 0, 0]} />
                                ))}

                                {/* Liability Segments */}
                                {liabilityKeys.map((key, index) => (
                                    <Bar key={key} dataKey={key} stackId="a" fill={getShade(index, 'liability')} radius={[0, 0, 0, 0]} />
                                ))}

                                {/* Net Worth Segment */}
                                <Bar dataKey="net_worth" stackId="a" fill="#3b82f6" radius={[4, 4, 4, 4]} />
                            </BarChart>
                        </ResponsiveContainer>
                    ) : (
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={history.length > 0 ? history : [{ date: 'Today', net_worth: totals.netWorth }]}>
                                <XAxis dataKey="date" stroke="#52525b" fontSize={12} tickLine={false} axisLine={false} />
                                <YAxis stroke="#52525b" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `$${v / 1000}k`} domain={['auto', 'auto']} />
                                <Tooltip
                                    contentStyle={{ backgroundColor: "#18181b", border: "1px solid #27272a" }}
                                    labelStyle={{ color: "#a1a1aa" }}
                                    formatter={(v: number | undefined) => [currency(v ?? 0), 'Net Worth']}
                                />
                                <Line type="monotone" dataKey="net_worth" stroke="#3b82f6" strokeWidth={2} dot={false} />
                            </LineChart>
                        </ResponsiveContainer>
                    )}
                </div>

            </CardContent>
        </Card>
    );
}
