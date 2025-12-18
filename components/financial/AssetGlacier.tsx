"use client";

import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { calculateProjection, ProjectionPoint, Scenario, StrategyMode } from "@/lib/projection-engine";
import { ZoomIn, ZoomOut, TrendingUp, TrendingDown, Activity, ShieldCheck, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";

interface AssetGlacierProps {
    assets: any[];
    incomes: any[];
    inflationRate: number;
    currentAge: number;
    retirementAge: number;
    monthlyExpenses: number;
    monthlyLiabilityPayment?: number;
    goals: any[];
}

export function AssetGlacier({
    assets,
    incomes,
    inflationRate,
    currentAge,
    retirementAge,
    monthlyExpenses,
    monthlyLiabilityPayment = 0,
    goals
}: AssetGlacierProps) {

    // Controls State
    const [scenario, setScenario] = useState<Scenario>('baseline');
    const [strategy, setStrategy] = useState<StrategyMode>('sustainable');
    const [zoom, setZoom] = useState<'decade' | 'lifetime'>('lifetime');
    const [viewMode, setViewMode] = useState<'chart' | 'audit'>('chart');

    // Derived Data
    const totalLiquidAssets = useMemo(() => assets.filter(a => a.is_liquid).reduce((sum, a) => sum + (Number(a.monitor_value) || 0), 0), [assets]);
    const totalInvestedAssets = useMemo(() => assets.reduce((sum, a) => sum + (Number(a.monitor_value) || 0), 0), [assets]); // Simpler for now

    // Active Income Calculation (Monthly)
    const monthlyActiveIncome = useMemo(() => {
        let total = 0;
        incomes.forEach(i => {
            let amt = Number(i.amount) || 0;
            if (['quarterly', 'annually'].includes(i.frequency)) {
                if (i.frequency === 'quarterly') amt = amt / 3;
                if (i.frequency === 'annually') amt = amt / 12;
            }
            total += amt;
        });
        return total;
    }, [incomes]);

    // Projection Engine
    const data = useMemo(() => {
        return calculateProjection({
            currentAge,
            retirementAge,
            lifeExpectancy: 95,
            currentLiquidAssets: totalLiquidAssets,
            totalInvestedAssets: totalInvestedAssets,
            monthlyActiveIncome,
            monthlyExpenses,
            monthlyLiabilityPayment,
            inflationRate,
            incomeGrowthRate: 2.0, // Default assumption
            assets,
            goals,
            scenario,
            strategy
        });
    }, [currentAge, retirementAge, totalLiquidAssets, totalInvestedAssets, monthlyActiveIncome, monthlyExpenses, monthlyLiabilityPayment, inflationRate, assets, goals, scenario, strategy]);

    // Zoom Filter
    const filteredData = useMemo(() => {
        if (zoom === 'decade') {
            return data.filter(d => d.year <= new Date().getFullYear() + 10);
        }
        return data; // Lifetime
    }, [data, zoom]);

    // Formatters
    const currency = (val: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val);

    return (
        <Card className="border-none bg-zinc-900/50 backdrop-blur-xl col-span-2 overflow-hidden flex flex-col h-[500px]">
            <CardHeader className="flex flex-row items-center justify-between pb-2 border-b border-zinc-800/50">
                <div className="flex items-center gap-4">
                    <CardTitle className="text-zinc-400 font-medium text-sm flex items-center gap-2">
                        <TrendingUp className="h-4 w-4" /> The Asset Glacier
                    </CardTitle>

                    {/* Strategy Toggle */}
                    <div className="flex items-center bg-zinc-950 rounded-lg p-1 border border-zinc-800">
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setStrategy('sustainable')}
                            className={`h-7 px-3 text-xs ${strategy === 'sustainable' ? 'bg-zinc-800 text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-300'}`}
                        >
                            <ShieldCheck className="h-3 w-3 mr-1.5" /> Sustainable
                        </Button>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setStrategy('drawdown')}
                            className={`h-7 px-3 text-xs ${strategy === 'drawdown' ? 'bg-zinc-800 text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-300'}`}
                        >
                            <Wallet className="h-3 w-3 mr-1.5" /> Drawdown
                        </Button>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    {/* View Text Toggle */}
                    <div className="flex items-center bg-zinc-950 rounded-lg p-1 border border-zinc-800">
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setViewMode('chart')}
                            className={`h-7 px-2 text-xs ${viewMode === 'chart' ? 'bg-zinc-800 text-white' : 'text-zinc-500'}`}
                        >
                            <Activity className="h-3 w-3" />
                        </Button>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setViewMode('audit')}
                            className={`h-7 px-2 text-xs ${viewMode === 'audit' ? 'bg-zinc-800 text-white' : 'text-zinc-500'}`}
                        >
                            <ZoomIn className="h-3 w-3" />
                        </Button>
                    </div>

                    {/* Zoom Control */}
                    <Select value={zoom} onValueChange={(v: any) => setZoom(v)}>
                        <SelectTrigger className="h-8 w-32 bg-zinc-950 border-zinc-800 text-xs">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="decade">10 Year View</SelectItem>
                            <SelectItem value="lifetime">Lifetime View</SelectItem>
                        </SelectContent>
                    </Select>

                    {/* Lens Toggles (Tabs) */}
                    <Tabs value={scenario} onValueChange={(v) => setScenario(v as Scenario)}>
                        <TabsList className="h-8 bg-zinc-950 border border-zinc-800">
                            <TabsTrigger value="pessimistic" className="text-xs px-2 data-[state=active]:bg-red-900/20 data-[state=active]:text-red-400">Bear</TabsTrigger>
                            <TabsTrigger value="baseline" className="text-xs px-2">Base</TabsTrigger>
                            <TabsTrigger value="optimistic" className="text-xs px-2 data-[state=active]:bg-emerald-900/20 data-[state=active]:text-emerald-400">Bull</TabsTrigger>
                        </TabsList>
                    </Tabs>
                </div>
            </CardHeader>

            <CardContent className="flex-1 min-h-0 pt-4 overflow-auto">
                {viewMode === 'chart' ? (
                    <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={filteredData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                            <defs>
                                <linearGradient id="colorInvestments" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#22c55e" stopOpacity={0.8} />
                                    <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                                </linearGradient>
                                <linearGradient id="colorProperty" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8} />
                                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                            <XAxis
                                dataKey="year"
                                stroke="#52525b"
                                fontSize={12}
                                tickLine={false}
                                axisLine={false}
                                minTickGap={30}
                            />
                            <YAxis
                                stroke="#52525b"
                                fontSize={12}
                                tickLine={false}
                                axisLine={false}
                                tickFormatter={(value) => `$${value / 1000}k`}
                            />
                            <Tooltip
                                contentStyle={{ backgroundColor: "#09090b", border: "1px solid #27272a", borderRadius: "8px" }}
                                itemStyle={{ color: "#e4e4e7" }}
                                formatter={(value: any) => currency(Number(value))}
                                labelFormatter={(label) => `Year ${label}`}
                            />

                            {/* Retirement Line */}
                            <ReferenceLine x={new Date().getFullYear() + (retirementAge - currentAge)} stroke="#f59e0b" strokeDasharray="3 3" label={{ value: "Retirement", fill: "#f59e0b", fontSize: 10, position: "insideTopRight" }} />

                            <Area
                                type="monotone"
                                dataKey="realEstate"
                                stackId="1"
                                stroke="#3b82f6"
                                fill="url(#colorProperty)"
                                name="Real Estate"
                                animationDuration={1000}
                            />
                            <Area
                                type="monotone"
                                dataKey="investments"
                                stackId="1"
                                stroke="#22c55e"
                                fill="url(#colorInvestments)"
                                name="Investments"
                                animationDuration={1000}
                            />
                            <Area
                                type="monotone"
                                dataKey="cash"
                                stackId="1"
                                stroke="#eab308"
                                fill="#eab308"
                                fillOpacity={0.3}
                                name="Cash"
                                animationDuration={1000}
                            />
                        </ComposedChart>
                    </ResponsiveContainer>
                ) : (
                    <div className="w-full h-full overflow-auto">
                        <table className="w-full text-left text-xs text-zinc-400">
                            <thead className="bg-zinc-950/50 text-zinc-500 sticky top-0">
                                <tr>
                                    <th className="p-2 font-medium">Year</th>
                                    <th className="p-2 font-medium">Age</th>
                                    <th className="p-2 font-medium text-right">Cash</th>
                                    <th className="p-2 font-medium text-right">Invested</th>
                                    <th className="p-2 font-medium text-right">Property</th>
                                    <th className="p-2 font-medium text-right">Total Wealth</th>
                                    <th className="p-2 font-medium text-right">Net Flow</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-800/50">
                                {filteredData.map((row) => (
                                    <tr key={row.year} className="hover:bg-zinc-900/40 transition-colors">
                                        <td className="p-2 font-mono text-zinc-300">{row.year}</td>
                                        <td className="p-2">{row.age}</td>
                                        <td className="p-2 text-right font-mono text-amber-500/80">{currency(row.cash)}</td>
                                        <td className="p-2 text-right font-mono text-emerald-500/80">{currency(row.investments)}</td>
                                        <td className="p-2 text-right font-mono text-blue-500/80">{currency(row.realEstate)}</td>
                                        <td className="p-2 text-right font-mono text-white font-bold">{currency(row.totalWealth)}</td>
                                        <td className={`p-2 text-right font-mono ${row.netFlow >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                            {row.netFlow > 0 ? '+' : ''}{currency(row.netFlow)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
