"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Compass, TrendingUp, AlertTriangle, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface RetirementCompassProps {
    currentSavings: number;
    monthlyContribution: number;
    targetAmount: number;
    yearsToRetirement: number;
    annualReturn?: number; // default 7%
}

export function RetirementCompass({
    currentSavings,
    monthlyContribution,
    targetAmount,
    yearsToRetirement,
    annualReturn = 7,
}: RetirementCompassProps) {
    const [status, setStatus] = useState<"on-track" | "drift" | "correction">("on-track");
    const [projectedAmount, setProjectedAmount] = useState(0);

    useEffect(() => {
        // Simple compound interest for projection logic
        const r = annualReturn / 100 / 12;
        const n = yearsToRetirement * 12;
        const fvPrincipal = currentSavings * Math.pow(1 + r, n);
        const fvContributions = (monthlyContribution * (Math.pow(1 + r, n) - 1)) / r;
        const total = fvPrincipal + fvContributions;

        setProjectedAmount(total);

        const ratio = total / targetAmount;
        if (ratio >= 0.95) setStatus("on-track");
        else if (ratio >= 0.75) setStatus("drift");
        else setStatus("correction");
    }, [currentSavings, monthlyContribution, targetAmount, yearsToRetirement, annualReturn]);

    const glowColors = {
        "on-track": "bg-green-500 shadow-green-500/50",
        drift: "bg-amber-500 shadow-amber-500/50",
        correction: "bg-red-500 shadow-red-500/50",
    };

    const statusText = {
        "on-track": "On Track",
        drift: "Slight Drift",
        correction: "Course Correction Needed",
    };

    return (
        <Card className="relative overflow-hidden border-none bg-zinc-900/50 backdrop-blur-xl">
            <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent pointer-events-none" />
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-zinc-400">Retirement Compass</CardTitle>
                <Compass className="h-4 w-4 text-zinc-500" />
            </CardHeader>
            <CardContent>
                <div className="flex flex-col items-center justify-center py-8">
                    <motion.div
                        className={cn(
                            "relative flex items-center justify-center w-24 h-24 rounded-full shadow-[0_0_50px_rgba(0,0,0,0.5)] transition-colors duration-1000",
                            glowColors[status].split(" ")[0] // Background color
                        )}
                        animate={{
                            boxShadow: [
                                `0 0 20px ${status === "on-track" ? "#22c55e" : status === "drift" ? "#f59e0b" : "#ef4444"}`,
                                `0 0 60px ${status === "on-track" ? "#22c55e" : status === "drift" ? "#f59e0b" : "#ef4444"}`,
                                `0 0 20px ${status === "on-track" ? "#22c55e" : status === "drift" ? "#f59e0b" : "#ef4444"}`
                            ],
                        }}
                        transition={{
                            duration: 3,
                            repeat: Infinity,
                            ease: "easeInOut",
                        }}
                    >
                        <div className="absolute inset-1 bg-black rounded-full flex items-center justify-center z-10">
                            {status === "on-track" && <CheckCircle className="w-8 h-8 text-green-500" />}
                            {status === "drift" && <TrendingUp className="w-8 h-8 text-amber-500" />}
                            {status === "correction" && <AlertTriangle className="w-8 h-8 text-red-500" />}
                        </div>
                    </motion.div>

                    <div className="mt-6 text-center z-10">
                        <h3 className={cn("text-lg font-semibold tracking-tight transition-colors duration-500",
                            status === "on-track" ? "text-green-500" : status === "drift" ? "text-amber-500" : "text-red-500"
                        )}>
                            {statusText[status]}
                        </h3>
                        <p className="text-xs text-zinc-500 mt-1 uppercase tracking-widest font-medium">Signal Strength</p>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
