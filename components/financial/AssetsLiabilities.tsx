"use client";

import { useState, useEffect, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, Edit2, Check, X, TrendingUp, Download } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

export function AssetsLiabilities({
    initialAssets = [],
    initialLiabilities = []
}: {
    initialAssets?: any[],
    initialLiabilities?: any[]
}) {
    const [loading, setLoading] = useState(initialAssets.length === 0 && initialLiabilities.length === 0);
    const [assets, setAssets] = useState<any[]>(initialAssets);
    const [liabilities, setLiabilities] = useState<any[]>(initialLiabilities);
    const [selectedItem, setSelectedItem] = useState<any | null>(null);
    const [itemHistory, setItemHistory] = useState<any[]>([]);
    const [dialogOpen, setDialogOpen] = useState(false);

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

            setAssets(aData || []);
            setLiabilities(lData || []);
        } catch (e) {
            console.error("Error loading assets/liabilities data:", e);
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
    }, [initialAssets, initialLiabilities]);

    // Load history when dialog opens
    useEffect(() => {
        const loadItemHistory = async () => {
            if (!selectedItem || !dialogOpen) {
                setItemHistory([]);
                return;
            }

            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            const table = selectedItem.itemType === 'asset' ? 'asset_history' : 'liability_history';
            const { data, error } = await supabase
                .from(table)
                .select('*')
                .eq('item_id', selectedItem.id)
                .order('date', { ascending: true });

            if (data && !error) {
                setItemHistory(data.map(d => ({ date: d.date, value: d.value })));
            } else {
                const currentValue = selectedItem.itemType === 'asset'
                    ? selectedItem.monitor_value
                    : selectedItem.balance;
                setItemHistory([{ date: 'Today', value: currentValue || 0 }]);
            }
        };
        loadItemHistory();
    }, [selectedItem, dialogOpen]);

    const totals = useMemo(() => {
        const totalAssets = assets.reduce((acc, curr) => acc + (Number(curr.monitor_value) || 0), 0);
        const totalLiabilities = liabilities.reduce((acc, curr) => acc + (Number(curr.balance) || 0), 0);
        return { assets: totalAssets, liabilities: totalLiabilities };
    }, [assets, liabilities]);

    const handleUpdate = async (type: 'asset' | 'liability', id: string) => {
        const table = type === 'asset' ? 'assets' : 'liabilities';
        const field = type === 'asset' ? 'monitor_value' : 'balance';
        const val = parseFloat(editValue);
        if (isNaN(val)) return;

        const { error } = await supabase.from(table).update({ [field]: val }).eq('id', id);
        if (!error) {
            setEditingId(null);

            // Recalculate net worth immediately
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                // Fetch latest data to calculate accurate net worth
                const { data: latestAssets } = await supabase.from('assets').select('*').eq('user_id', user.id);
                const { data: latestLiabilities } = await supabase.from('liabilities').select('*').eq('user_id', user.id);

                const totalAssets = (latestAssets || []).reduce((acc, curr) => acc + (Number(curr.monitor_value) || 0), 0);
                const totalLiabilities = (latestLiabilities || []).reduce((acc, curr) => acc + (Number(curr.balance) || 0), 0);
                const newNetWorth = totalAssets - totalLiabilities;

                // Get today's date in YYYY-MM-DD format
                const today = new Date().toISOString().split('T')[0];

                // Delete any existing record for today, then insert the new value
                // This ensures same-day changes are reflected immediately
                await supabase.from('wealth_history')
                    .delete()
                    .eq('user_id', user.id)
                    .eq('date', today);

                await supabase.from('wealth_history').insert({
                    user_id: user.id,
                    date: today,
                    net_worth: newNetWorth,
                    total_assets: totalAssets,
                    total_liabilities: totalLiabilities
                });
            }

            // Dispatch event to notify other components (like NetWorthBreakdown) to refresh
            window.dispatchEvent(new CustomEvent('wealth-updated'));

            loadData();
        }
    };

    const handleItemClick = (item: any, type: 'asset' | 'liability') => {
        setSelectedItem({ ...item, itemType: type });
        setDialogOpen(true);
    };

    const handleExportCSV = () => {
        const today = new Date().toISOString().split('T')[0];
        
        let csvContent = "Type,Category,Name,Balance (USD),As Of Date\n";
        
        assets.forEach(a => {
            const val = a.monitor_value || 0;
            const category = a.type ? a.type.replace('_', ' ') : '';
            const name = `"${(a.name || '').replace(/"/g, '""')}"`;
            csvContent += `Asset,${category},${name},${val},${today}\n`;
        });
        
        liabilities.forEach(l => {
            const val = l.balance || 0;
            const category = l.type ? l.type.replace('_', ' ') : '';
            const name = `"${(l.name || '').replace(/"/g, '""')}"`;
            csvContent += `Liability,${category},${name},${val},${today}\n`;
        });
        
        const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `portfolio_export_${today}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const currency = (val: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val);

    if (loading) return <div className="h-48 flex items-center justify-center text-zinc-500"><Loader2 className="animate-spin mr-2" /> Loading...</div>;

    const ListItem = ({ item, type }: { item: any, type: 'asset' | 'liability' }) => {
        const value = type === 'asset' ? item.monitor_value : item.balance;
        const isEditing = editingId === item.id;

        return (
            <div
                className="flex items-center justify-between p-2 hover:bg-zinc-800/50 rounded-lg group transition-colors cursor-pointer"
                onClick={() => !isEditing && handleItemClick(item, type)}
            >
                <div className="flex items-center gap-2">
                    <div className={`w-1 h-6 rounded-full ${type === 'asset' ? 'bg-emerald-500' : 'bg-red-500'}`} />
                    <div>
                        <div className="font-medium text-zinc-200 text-sm">{item.name}</div>
                        <div className="text-[10px] text-zinc-500 capitalize">{item.type?.replace('_', ' ')}</div>
                    </div>
                </div>

                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    {isEditing ? (
                        <div className="flex items-center gap-1">
                            <Input
                                autoFocus
                                className="w-20 h-6 bg-black border-zinc-700 text-right text-xs"
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleUpdate(type, item.id)}
                            />
                            <Button size="icon" variant="ghost" className="h-6 w-6 text-green-400" onClick={() => handleUpdate(type, item.id)}><Check className="h-3 w-3" /></Button>
                            <Button size="icon" variant="ghost" className="h-6 w-6 text-zinc-500" onClick={() => setEditingId(null)}><X className="h-3 w-3" /></Button>
                        </div>
                    ) : (
                        <div
                            className="font-mono text-sm text-zinc-300 hover:text-white hover:bg-zinc-800 px-1 py-0.5 rounded cursor-text flex items-center gap-1"
                            onClick={(e) => {
                                e.stopPropagation();
                                setEditingId(item.id);
                                setEditValue(value.toString());
                            }}
                        >
                            {currency(value)}
                            <Edit2 className="h-2.5 w-2.5 opacity-0 group-hover:opacity-50" />
                        </div>
                    )}
                </div>
            </div>
        );
    }

    return (
        <>
            <Card className="border-none bg-zinc-900/50 backdrop-blur-xl h-full">
                <CardHeader className="pb-1 pt-3 flex flex-row items-center justify-between">
                    <CardTitle className="text-zinc-400 font-medium text-sm truncate">Assets & Liabilities</CardTitle>
                    <Button variant="ghost" size="sm" className="h-6 px-2 text-[10px] text-zinc-400 hover:text-white hover:bg-zinc-800" onClick={handleExportCSV}>
                        <Download className="h-3 w-3 mr-1" /> Export CSV
                    </Button>
                </CardHeader>
                <CardContent className="flex flex-col gap-2 pt-0 pb-2">
                    {/* Assets & Liabilities Lists */}
                    <div className="flex-1 overflow-y-auto custom-scrollbar max-h-[calc(100vh-380px)]">
                        <div>
                            <h4 className="text-xs font-medium text-zinc-400 mb-1 flex items-center justify-between sticky top-0 bg-zinc-900/90 py-1">
                                Assets
                                <span className="bg-emerald-500/10 text-emerald-500 px-2 py-0.5 rounded text-[10px]">{currency(totals.assets)}</span>
                            </h4>
                            <div className="space-y-0.5">
                                {assets.map(a => <ListItem key={a.id} item={a} type="asset" />)}
                                {assets.length === 0 && <div className="text-zinc-600 text-xs text-center py-2">No assets tracked</div>}
                            </div>
                        </div>

                        <div className="mt-2">
                            <h4 className="text-xs font-medium text-zinc-400 mb-1 flex items-center justify-between sticky top-0 bg-zinc-900/90 py-1">
                                Liabilities
                                <span className="bg-red-500/10 text-red-500 px-2 py-0.5 rounded text-[10px]">{currency(totals.liabilities)}</span>
                            </h4>
                            <div className="space-y-0.5">
                                {liabilities.map(l => <ListItem key={l.id} item={l} type="liability" />)}
                                {liabilities.length === 0 && <div className="text-zinc-600 text-xs text-center py-2">Debt free!</div>}
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Asset Detail Dialog */}
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="fixed left-[50%] top-[50%] z-50 w-full max-w-md translate-x-[-50%] translate-y-[-50%] border border-zinc-700 bg-zinc-900/95 p-6 shadow-2xl sm:rounded-lg backdrop-blur-3xl">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-semibold text-white flex items-center gap-2">
                            <div className={`w-2 h-2 rounded-full ${selectedItem?.itemType === 'asset' ? 'bg-emerald-500' : 'bg-red-500'}`} />
                            {selectedItem?.name}
                        </DialogTitle>
                    </DialogHeader>

                    {selectedItem && (
                        <div className="space-y-4 pt-2">
                            {/* Current Value */}
                            <div className="bg-zinc-950/50 border border-zinc-800 rounded-lg p-4">
                                <div className="text-xs text-zinc-500 uppercase tracking-wider mb-1">Current Value</div>
                                <div className="text-2xl font-bold text-white">
                                    {currency(selectedItem.itemType === 'asset' ? selectedItem.monitor_value : selectedItem.balance)}
                                </div>
                            </div>

                            {/* Asset Details Grid */}
                            <div className="grid grid-cols-2 gap-3">
                                <div className="bg-zinc-950/50 border border-zinc-800 rounded-lg p-3">
                                    <div className="text-[10px] text-zinc-500 uppercase">Type</div>
                                    <div className="text-sm text-zinc-200 capitalize">{selectedItem.type?.replace('_', ' ')}</div>
                                </div>
                                {selectedItem.itemType === 'asset' && selectedItem.yield > 0 && (
                                    <div className="bg-zinc-950/50 border border-zinc-800 rounded-lg p-3">
                                        <div className="text-[10px] text-zinc-500 uppercase">Expected Yield</div>
                                        <div className="text-sm text-emerald-400">{selectedItem.yield}%</div>
                                    </div>
                                )}
                                {selectedItem.itemType === 'asset' && selectedItem.expected_return > 0 && (
                                    <div className="bg-zinc-950/50 border border-zinc-800 rounded-lg p-3">
                                        <div className="text-[10px] text-zinc-500 uppercase">Expected Return</div>
                                        <div className="text-sm text-blue-400">{selectedItem.expected_return}%</div>
                                    </div>
                                )}
                                {selectedItem.itemType === 'asset' && selectedItem.contribution_amount > 0 && (
                                    <div className="bg-zinc-950/50 border border-zinc-800 rounded-lg p-3">
                                        <div className="text-[10px] text-zinc-500 uppercase">Monthly Contribution</div>
                                        <div className="text-sm text-teal-400">{currency(selectedItem.contribution_amount)}</div>
                                    </div>
                                )}
                                {selectedItem.is_liquid !== undefined && (
                                    <div className="bg-zinc-950/50 border border-zinc-800 rounded-lg p-3">
                                        <div className="text-[10px] text-zinc-500 uppercase">Liquidity</div>
                                        <div className={`text-sm ${selectedItem.is_liquid ? 'text-green-400' : 'text-amber-400'}`}>
                                            {selectedItem.is_liquid ? 'Liquid' : 'Illiquid'}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Trend Chart */}
                            <div className="bg-zinc-950/50 border border-zinc-800 rounded-lg p-3">
                                <div className="flex items-center gap-2 text-xs text-zinc-400 mb-2">
                                    <TrendingUp className="h-3 w-3" />
                                    <span>Value Trend</span>
                                </div>
                                <div className="h-[140px]">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <LineChart data={itemHistory}>
                                            <XAxis dataKey="date" stroke="#52525b" fontSize={10} tickLine={false} axisLine={false} />
                                            <YAxis stroke="#52525b" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(v) => `$${v / 1000}k`} />
                                            <Tooltip
                                                contentStyle={{ backgroundColor: "#18181b", border: "1px solid #27272a" }}
                                                labelStyle={{ color: "#a1a1aa" }}
                                                formatter={(v: number | undefined) => [currency(v ?? 0), 'Value']}
                                            />
                                            <Line
                                                type="monotone"
                                                dataKey="value"
                                                stroke={selectedItem.itemType === 'asset' ? "#10b981" : "#ef4444"}
                                                strokeWidth={2}
                                                dot={false}
                                            />
                                        </LineChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}
