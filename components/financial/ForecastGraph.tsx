"use client";

import { useState, useRef } from "react";
import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    ReferenceLine,
    Legend,
    ComposedChart,
    Bar,
    Cell
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { ForecastRow } from "./ForecastTable";

interface ForecastGraphProps {
    forecastData: ForecastRow[];
    retirementAge: number;
    milestone1Age: number | null;
    milestone2Age: number | null;
    milestone3Age: number | null;
    selectedFIMethod: 'traditional' | 'actual';
    onFIMethodChange?: (method: 'traditional' | 'actual') => void;
}

const SLIDES = [
    { id: 'path-to-fi', title: 'Path to Financial Independence' },
    { id: 'surplus-breakdown', title: 'Surplus Components' },
];

export function ForecastGraph({
    forecastData,
    retirementAge,
    milestone1Age,
    milestone2Age,
    milestone3Age,
    selectedFIMethod,
    onFIMethodChange
}: ForecastGraphProps) {
    const [currentSlide, setCurrentSlide] = useState(0);
    const containerRef = useRef<HTMLDivElement>(null);

    // Touch handling for mobile swipe
    const [touchStart, setTouchStart] = useState<number | null>(null);
    const [touchEnd, setTouchEnd] = useState<number | null>(null);

    const minSwipeDistance = 50;

    const onTouchStart = (e: React.TouchEvent) => {
        setTouchEnd(null);
        setTouchStart(e.targetTouches[0].clientX);
    };

    const onTouchMove = (e: React.TouchEvent) => {
        setTouchEnd(e.targetTouches[0].clientX);
    };

    const onTouchEnd = () => {
        if (!touchStart || !touchEnd) return;
        const distance = touchStart - touchEnd;
        const isLeftSwipe = distance > minSwipeDistance;
        const isRightSwipe = distance < -minSwipeDistance;

        if (isLeftSwipe && currentSlide < SLIDES.length - 1) {
            setCurrentSlide(prev => prev + 1);
        }
        if (isRightSwipe && currentSlide > 0) {
            setCurrentSlide(prev => prev - 1);
        }
    };

    const currency = (val: number) =>
        new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
            maximumFractionDigits: 0,
            notation: 'compact'
        }).format(val);

    // Currency formatter in K notation (e.g., 1M = 1,000K)
    const currencyK = (val: number) => {
        const inK = val / 1000;
        return `$${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(inK)}K`;
    };

    // Get FI target based on selected method
    const getFITarget = (row: ForecastRow) =>
        selectedFIMethod === 'traditional' ? row.fiTarget1 : row.fiTarget2;

    // Custom tooltip for Path to FI chart (uses K notation)
    const CustomTooltip = ({ active, payload, label }: any) => {
        if (!active || !payload?.length) return null;

        const row = forecastData.find(r => r.age === label);
        if (!row) return null;

        return (
            <div className="bg-zinc-900/95 border border-zinc-700 p-3 rounded-lg shadow-xl text-xs">
                <div className="font-bold text-zinc-200 mb-2">Age {label} ({row.year})</div>
                <div className="space-y-1">
                    <div className="flex justify-between gap-4">
                        <span className="text-purple-400">Net Worth:</span>
                        <span className="font-mono text-white">{currencyK(row.netWorth)}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                        <span className="text-blue-400">Available:</span>
                        <span className="font-mono text-white">{currencyK(row.availableFunds)}</span>
                    </div>
                    <div className="border-t border-zinc-700 pt-1 mt-2">
                        <div className="flex justify-between gap-4">
                            <span className="text-zinc-400">FI Target:</span>
                            <span className="font-mono text-zinc-300">{currencyK(getFITarget(row))}</span>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    const renderPathToFI = () => (
        <div className="h-[400px] w-full">
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                    data={forecastData}
                    margin={{ top: 20, right: 30, left: 0, bottom: 20 }}
                >
                    <defs>
                        <linearGradient id="netWorthGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#a855f7" stopOpacity={0.4} />
                            <stop offset="95%" stopColor="#a855f7" stopOpacity={0.05} />
                        </linearGradient>
                        <linearGradient id="availableGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.05} />
                        </linearGradient>
                    </defs>

                    <XAxis
                        dataKey="age"
                        stroke="#52525b"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(val) => `${val}`}
                    />
                    <YAxis
                        stroke="#52525b"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(val) => currency(val)}
                        width={80}
                        domain={['auto', 'auto']}
                    />
                    <Tooltip content={<CustomTooltip />} />

                    {/* Area Charts */}
                    <Area
                        type="monotone"
                        dataKey="netWorth"
                        stroke="#a855f7"
                        strokeWidth={2}
                        fill="url(#netWorthGradient)"
                        name="Net Worth"
                    />
                    <Area
                        type="monotone"
                        dataKey="availableFunds"
                        stroke="#3b82f6"
                        strokeWidth={2}
                        fill="url(#availableGradient)"
                        name="Available Funds"
                    />

                    {/* Retirement Age Line */}
                    <ReferenceLine
                        x={retirementAge}
                        stroke="#f59e0b"
                        strokeWidth={2}
                        strokeDasharray="5 5"
                        label={{
                            value: `Retire ${retirementAge}`,
                            position: 'top',
                            fill: '#f59e0b',
                            fontSize: 10
                        }}
                    />

                    {/* Milestone 1 Line */}
                    {milestone1Age && (
                        <ReferenceLine
                            x={milestone1Age}
                            stroke="#fbbf24"
                            strokeWidth={1.5}
                            label={{
                                value: '🥉',
                                position: 'top',
                                fontSize: 14
                            }}
                        />
                    )}

                    {/* Milestone 2 Line */}
                    {milestone2Age && (
                        <ReferenceLine
                            x={milestone2Age}
                            stroke="#d1d5db"
                            strokeWidth={1.5}
                            label={{
                                value: '🥈',
                                position: 'top',
                                fontSize: 14
                            }}
                        />
                    )}

                    {/* Milestone 3 Line */}
                    {milestone3Age && (
                        <ReferenceLine
                            x={milestone3Age}
                            stroke="#fde047"
                            strokeWidth={1.5}
                            label={{
                                value: '🥇',
                                position: 'top',
                                fontSize: 14
                            }}
                        />
                    )}

                    <Legend
                        verticalAlign="bottom"
                        height={36}
                        wrapperStyle={{ paddingTop: '10px' }}
                        formatter={(value) => (
                            <span className="text-xs text-zinc-400">{value}</span>
                        )}
                    />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    );

    // Custom tooltip for Surplus chart
    const SurplusTooltip = ({ active, payload, label }: any) => {
        if (!active || !payload?.length) return null;

        const row = forecastData.find(r => r.age === label);
        if (!row) return null;

        return (
            <div className="bg-zinc-900/95 border border-zinc-700 p-3 rounded-lg shadow-xl text-xs">
                <div className="font-bold text-zinc-200 mb-2">Age {label} ({row.year})</div>
                <div className="space-y-1">
                    <div className="flex justify-between gap-4">
                        <span className="text-emerald-400">Active Income:</span>
                        <span className="font-mono text-white">{currency(row.activeIncome)}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                        <span className="text-blue-400">Yield Income:</span>
                        <span className="font-mono text-white">{currency(row.yieldIncome)}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                        <span className="text-cyan-400">Liq Growth:</span>
                        <span className="font-mono text-white">{currency(row.liquidatableGrowth)}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                        <span className="text-red-400">Expenses:</span>
                        <span className="font-mono text-white">-{currency(row.yearlyExpenses)}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                        <span className="text-amber-400">Contributions:</span>
                        <span className="font-mono text-white">-{currency(row.contribution)}</span>
                    </div>
                    <div className="border-t border-zinc-700 pt-1 mt-2">
                        <div className="flex justify-between gap-4">
                            <span className={row.surplus >= 0 ? 'text-green-400' : 'text-red-400'}>Surplus:</span>
                            <span className="font-mono text-white">{currency(row.surplus)}</span>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    const renderSurplusBreakdown = () => (
        <div className="h-[400px] w-full">
            <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                    data={forecastData}
                    margin={{ top: 20, right: 30, left: 0, bottom: 20 }}
                >
                    <defs>
                        <linearGradient id="incomeGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0.05} />
                        </linearGradient>
                        <linearGradient id="yieldGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.05} />
                        </linearGradient>
                        <linearGradient id="expenseGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.4} />
                            <stop offset="95%" stopColor="#ef4444" stopOpacity={0.05} />
                        </linearGradient>
                        <linearGradient id="contribGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.4} />
                            <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.05} />
                        </linearGradient>
                        <linearGradient id="liqGrowthGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4} />
                            <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.05} />
                        </linearGradient>
                    </defs>

                    <XAxis
                        dataKey="age"
                        stroke="#52525b"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                    />
                    <YAxis
                        stroke="#52525b"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(val) => currency(val)}
                        width={80}
                        domain={['auto', 'auto']}
                    />
                    <Tooltip content={<SurplusTooltip />} />

                    {/* Surplus bar chart - rendered first to be behind areas */}
                    <Bar
                        dataKey="surplus"
                        opacity={0.6}
                        name="Surplus"
                        radius={[2, 2, 0, 0]}
                    >
                        {forecastData.map((entry, index) => (
                            <Cell
                                key={`cell-${index}`}
                                fill={entry.surplus >= 0 ? '#22c55e' : '#ef4444'}
                            />
                        ))}
                    </Bar>

                    {/* Income components (positive) */}
                    <Area
                        type="monotone"
                        dataKey="activeIncome"
                        stroke="#10b981"
                        strokeWidth={2}
                        fill="url(#incomeGradient)"
                        name="Active Income"
                    />
                    <Area
                        type="monotone"
                        dataKey="yieldIncome"
                        stroke="#3b82f6"
                        strokeWidth={2}
                        fill="url(#yieldGradient)"
                        name="Yield Income"
                    />

                    {/* Outflows (shown as positive for visual comparison) */}
                    <Area
                        type="monotone"
                        dataKey="yearlyExpenses"
                        stroke="#ef4444"
                        strokeWidth={2}
                        fill="url(#expenseGradient)"
                        name="Expenses"
                    />
                    <Area
                        type="monotone"
                        dataKey="contribution"
                        stroke="#f59e0b"
                        strokeWidth={2}
                        fill="url(#contribGradient)"
                        name="Contributions"
                    />

                    {/* Liquid Growth (part of surplus) */}
                    <Area
                        type="monotone"
                        dataKey="liquidatableGrowth"
                        stroke="#06b6d4"
                        strokeWidth={2}
                        fill="url(#liqGrowthGradient)"
                        name="Liq Growth"
                    />

                    {/* Retirement Age Line */}
                    <ReferenceLine
                        x={retirementAge}
                        stroke="#f59e0b"
                        strokeWidth={2}
                        strokeDasharray="5 5"
                        label={{
                            value: `Retire ${retirementAge}`,
                            position: 'top',
                            fill: '#f59e0b',
                            fontSize: 10
                        }}
                    />

                    {/* Milestone Lines */}
                    {milestone1Age && (
                        <ReferenceLine
                            x={milestone1Age}
                            stroke="#fbbf24"
                            strokeWidth={1.5}
                            label={{ value: '🥉', position: 'top', fontSize: 14 }}
                        />
                    )}
                    {milestone2Age && (
                        <ReferenceLine
                            x={milestone2Age}
                            stroke="#d1d5db"
                            strokeWidth={1.5}
                            label={{ value: '🥈', position: 'top', fontSize: 14 }}
                        />
                    )}
                    {milestone3Age && (
                        <ReferenceLine
                            x={milestone3Age}
                            stroke="#fde047"
                            strokeWidth={1.5}
                            label={{ value: '🥇', position: 'top', fontSize: 14 }}
                        />
                    )}

                    <Legend
                        verticalAlign="bottom"
                        height={36}
                        wrapperStyle={{ paddingTop: '10px' }}
                        formatter={(value) => (
                            <span className="text-xs text-zinc-400">{value}</span>
                        )}
                    />
                </ComposedChart>
            </ResponsiveContainer>
        </div>
    );

    return (
        <Card className="bg-zinc-950 border-zinc-800">
            <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">
                        {SLIDES[currentSlide].title}
                    </CardTitle>

                    {/* FI Method Toggle */}
                    {onFIMethodChange && (
                        <button
                            onClick={() => onFIMethodChange(selectedFIMethod === 'traditional' ? 'actual' : 'traditional')}
                            className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs bg-zinc-800 hover:bg-zinc-700 transition-colors border border-zinc-700"
                        >
                            <span className="text-zinc-400">FI:</span>
                            <span className={selectedFIMethod === 'traditional' ? 'text-sky-400' : 'text-indigo-400'}>
                                {selectedFIMethod === 'traditional' ? '4% Rule' : 'Actual 25yr'}
                            </span>
                        </button>
                    )}
                </div>

                {/* Legend for milestones */}
                <div className="flex flex-wrap gap-3 text-[10px] text-zinc-500 mt-2">
                    <span>🥉 Net Worth ≥ FI</span>
                    <span>🥈 Available ≥ FI</span>
                    <span>🥇 Yield + Growth ≥ Expenses</span>
                    <span className="text-amber-500">--- Retirement</span>
                </div>
            </CardHeader>

            <CardContent>
                <div
                    ref={containerRef}
                    onTouchStart={onTouchStart}
                    onTouchMove={onTouchMove}
                    onTouchEnd={onTouchEnd}
                    className="overflow-hidden"
                >
                    {currentSlide === 0 && renderPathToFI()}
                    {currentSlide === 1 && renderSurplusBreakdown()}
                </div>

                {/* Carousel Indicators */}
                {SLIDES.length > 1 && (
                    <div className="flex justify-center gap-3 mt-6 pb-2">
                        {SLIDES.map((_, idx) => (
                            <button
                                key={idx}
                                onClick={() => setCurrentSlide(idx)}
                                style={{
                                    width: idx === currentSlide ? '32px' : '12px',
                                    height: '12px',
                                    borderRadius: '9999px',
                                    backgroundColor: idx === currentSlide ? '#10b981' : '#ffffff',
                                    border: 'none',
                                    cursor: 'pointer',
                                    transition: 'all 0.2s'
                                }}
                            />
                        ))}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
