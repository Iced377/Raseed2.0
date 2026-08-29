"use client";

import { useState, useRef, useMemo } from "react";
import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    ReferenceLine,
    Legend
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

interface ForecastPreviewProps {
    currentNetWorth: number;
    monthlyContribution: number;
    annualGrowthRate?: number;
    currentAge: number;
    retirementAge: number;
}

const SLIDES = [
    { id: 'net-worth-trend', title: 'Net Worth Projection' },
    { id: 'fi-progress', title: 'Path to FI' },
];

interface ForecastPoint {
    age: number;
    year: number;
    netWorth: number;
}

export function ForecastPreview({
    currentNetWorth,
    monthlyContribution,
    annualGrowthRate = 0.07,
    currentAge,
    retirementAge
}: ForecastPreviewProps) {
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

    // Generate simplified forecast data
    const forecastData = useMemo(() => {
        const data: ForecastPoint[] = [];
        const currentYear = new Date().getFullYear();
        let netWorth = currentNetWorth;
        const yearlyContrib = monthlyContribution * 12;

        // Project until age 95
        for (let i = 0; i <= (95 - currentAge); i++) {
            const age = currentAge + i;
            const year = currentYear + i;

            data.push({
                age,
                year,
                netWorth: Math.round(netWorth)
            });

            // Apply growth and contributions (stop contributions after retirement)
            const growth = netWorth * annualGrowthRate;
            const contrib = age < retirementAge ? yearlyContrib : 0;
            netWorth = netWorth + growth + contrib;
        }

        return data;
    }, [currentNetWorth, monthlyContribution, annualGrowthRate, currentAge, retirementAge]);

    const currencyK = (val: number) => {
        const inK = val / 1000;
        return `$${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(inK)}K`;
    };

    const CustomTooltip = ({ active, payload, label }: any) => {
        if (!active || !payload?.length) return null;
        const row = forecastData.find(r => r.age === label);
        if (!row) return null;

        return (
            <div className="bg-zinc-900/95 border border-zinc-700 p-3 rounded-lg shadow-xl text-xs">
                <div className="font-bold text-zinc-200 mb-2">Age {label} ({row.year})</div>
                <div className="flex justify-between gap-4">
                    <span className="text-purple-400">Net Worth:</span>
                    <span className="font-mono text-white">{currencyK(row.netWorth)}</span>
                </div>
            </div>
        );
    };

    const renderNetWorthTrend = () => (
        <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                    data={forecastData}
                    margin={{ top: 20, right: 30, left: 0, bottom: 20 }}
                >
                    <defs>
                        <linearGradient id="previewNetWorthGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#a855f7" stopOpacity={0.4} />
                            <stop offset="95%" stopColor="#a855f7" stopOpacity={0.05} />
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
                        tickFormatter={(val) => currencyK(val)}
                        width={70}
                        domain={['auto', 'auto']}
                    />
                    <Tooltip content={<CustomTooltip />} />

                    <Area
                        type="monotone"
                        dataKey="netWorth"
                        stroke="#a855f7"
                        strokeWidth={2}
                        fill="url(#previewNetWorthGradient)"
                        name="Net Worth"
                    />

                    {/* Retirement Age Line */}
                    <ReferenceLine
                        x={retirementAge}
                        stroke="#f59e0b"
                        strokeWidth={2}
                        strokeDasharray="5 5"
                        label={{
                            value: `Retire`,
                            position: 'top',
                            fill: '#f59e0b',
                            fontSize: 10
                        }}
                    />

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

    return (
        <Card className="bg-zinc-950 border-zinc-800">
            <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">
                        {SLIDES[currentSlide].title}
                    </CardTitle>
                    <Link
                        href="/forecast"
                        className="flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300 transition-colors"
                    >
                        View Full Forecast
                        <ArrowRight className="w-3 h-3" />
                    </Link>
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
                    {currentSlide === 0 && renderNetWorthTrend()}
                    {currentSlide === 1 && renderNetWorthTrend()}
                </div>

                {/* Carousel Indicators */}
                {SLIDES.length > 1 && (
                    <div className="flex justify-center gap-3 mt-4 pb-2">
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
