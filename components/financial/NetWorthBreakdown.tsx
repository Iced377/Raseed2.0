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

export function NetWorthBreakdown() {
    const [loading, setLoading] = useState(true);
    const [assets, setAssets] = useState<any[]>([]);
    const [liabilities, setLiabilities] = useState<any[]>([]);
    const [history, setHistory] = useState<any[]>([]);
    const [view, setView] = useState<'waterfall' | 'trend'>('waterfall');

    // Inline Edit State
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editValue, setEditValue] = useState("");

    const supabase = createClient();

    const loadData = async () => {
        setLoading(true);
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data: aData } = await supabase.from('assets').select('*').eq('user_id', user.id);
        const { data: lData } = await supabase.from('liabilities').select('*').eq('user_id', user.id);
        const { data: hData } = await supabase.from('wealth_history').select('*').eq('user_id', user.id).order('date', { ascending: true });

        // Trigger snapshot if none exists for today (simple logic)
        // ideally this should be server-side, but client-side trigger is fine for MVP
        if (!hData || hData.length === 0 || hData[hData.length - 1].date !== new Date().toISOString().split('T')[0]) {
            await supabase.rpc('capture_wealth_snapshot');
        }

        setAssets(aData || []);
        setLiabilities(lData || []);
        setHistory(hData || []);
        setLoading(false);
    };

    useEffect(() => {
        loadData();
    }, []);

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

    const handleUpdate = async (type: 'asset' | 'liability', id: string) => {
        const table = type === 'asset' ? 'assets' : 'liabilities';
        const field = type === 'asset' ? 'monitor_value' : 'balance';
        const val = parseFloat(editValue);

        if (isNaN(val)) return;

        const { error } = await supabase.from(table).update({ [field]: val }).eq('id', id);

        if (!error) {
            setEditingId(null);
            loadData(); // Refresh and snapshot
        }
    };

    const currency = (val: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val);

    if (loading) return <div className="h-96 flex items-center justify-center text-zinc-500"><Loader2 className="animate-spin mr-2" /> Loading Financials...</div>;

    const ListItem = ({ item, type }: { item: any, type: 'asset' | 'liability' }) => {
        const value = type === 'asset' ? item.monitor_value : item.balance;
        const isEditing = editingId === item.id;

        return (
            <div className="flex items-center justify-between p-3 hover:bg-zinc-800/50 rounded-lg group transition-colors cursor-pointer" onClick={() => !isEditing && setView('trend')}>
                {/* Clicking item could switch to item-specific trend in future, for now just global trend */}
                <div className="flex items-center gap-3">
                    <div className={`w-1 h-8 rounded-full ${type === 'asset' ? 'bg-emerald-500' : 'bg-red-500'}`} />
                    <div>
                        <div className="font-medium text-zinc-200">{item.name}</div>
                        <div className="text-xs text-zinc-500 capitalize">{item.type.replace('_', ' ')}</div>
                    </div>
                </div>

                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    {isEditing ? (
                        <div className="flex items-center gap-1">
                            <Input
                                autoFocus
                                className="w-24 h-8 bg-black border-zinc-700 text-right"
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleUpdate(type, item.id)}
                            />
                            <Button size="icon" variant="ghost" className="h-8 w-8 text-green-400" onClick={() => handleUpdate(type, item.id)}><Check className="h-4 w-4" /></Button>
                            <Button size="icon" variant="ghost" className="h-8 w-8 text-zinc-500" onClick={() => setEditingId(null)}><X className="h-4 w-4" /></Button>
                        </div>
                    ) : (
                        <div
                            className="font-mono font-bold text-zinc-300 hover:text-white hover:bg-zinc-800 px-2 py-1 rounded cursor-text flex items-center gap-2"
                            onClick={(e) => {
                                e.stopPropagation();
                                setEditingId(item.id);
                                setEditValue(value.toString());
                            }}
                        >
                            {currency(value)}
                            <Edit2 className="h-3 w-3 opacity-0 group-hover:opacity-50" />
                        </div>
                    )}
                </div>
            </div>
        );
    }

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
        <Card className="border-none bg-zinc-900/50 backdrop-blur-xl md:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-zinc-400 font-medium text-sm">Net Worth Breakdown</CardTitle>
                <Tabs value={view} onValueChange={(v: any) => setView(v)} className="w-[200px]">
                    <TabsList className="grid w-full grid-cols-2 bg-zinc-950/50">
                        <TabsTrigger value="waterfall">Current</TabsTrigger>
                        <TabsTrigger value="trend">History</TabsTrigger>
                    </TabsList>
                </Tabs>
            </CardHeader>
            <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {/* Left Side: Chart */}
                    <div className="h-[300px]">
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
                                    <YAxis stroke="#52525b" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `$${v / 1000}k`} />
                                    <Tooltip
                                        contentStyle={{ backgroundColor: "#18181b", border: "1px solid #27272a" }}
                                        itemStyle={{ color: "#e4e4e7" }}
                                    />
                                    <Line type="monotone" dataKey="net_worth" stroke="#3b82f6" strokeWidth={3} dot={{ fill: '#3b82f6' }} />
                                </LineChart>
                            </ResponsiveContainer>
                        )}

                        <div className="mt-4 text-center">
                            <div className="text-3xl font-bold text-white">{currency(totals.netWorth)}</div>
                            <div className="text-sm text-zinc-500 flex items-center justify-center gap-1">
                                Total Net Worth
                                <span className="text-emerald-500 bg-emerald-500/10 px-1 rounded text-xs ml-2">+0% (Today)</span>
                            </div>
                        </div>
                    </div>

                    {/* Right Side: Interactive Lists */}
                    <div className="space-y-6 max-h-[350px] overflow-y-auto pr-2 custom-scrollbar">
                        <div>
                            <h4 className="text-sm font-medium text-zinc-400 mb-2 flex items-center justify-between">
                                Assets
                                <span className="bg-emerald-500/10 text-emerald-500 px-2 py-0.5 rounded text-xs">{currency(totals.assets)}</span>
                            </h4>
                            <div className="space-y-1">
                                {assets.map(a => <ListItem key={a.id} item={a} type="asset" />)}
                                {assets.length === 0 && <div className="text-zinc-600 text-xs text-center py-4">No assets tracked</div>}
                            </div>
                        </div>

                        <div>
                            <h4 className="text-sm font-medium text-zinc-400 mb-2 flex items-center justify-between">
                                Liabilities
                                <span className="bg-red-500/10 text-red-500 px-2 py-0.5 rounded text-xs">{currency(totals.liabilities)}</span>
                            </h4>
                            <div className="space-y-1">
                                {liabilities.map(l => <ListItem key={l.id} item={l} type="liability" />)}
                                {liabilities.length === 0 && <div className="text-zinc-600 text-xs text-center py-4">Debt free!</div>}
                            </div>
                        </div>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}

// Add simple CSS for custom scrollbar if not exists in globals
