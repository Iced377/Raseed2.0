"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface WizardControlsProps {
    onNext: () => void;
    onBack?: () => void;
    isNextDisabled?: boolean;
    isStepComplete: boolean;
    loading?: boolean;
    nextLabel?: string;
    backLabel?: string;
    className?: string;
}

export function WizardControls({
    onNext,
    onBack,
    isNextDisabled = false,
    isStepComplete,
    loading = false,
    nextLabel = "Next Step",
    backLabel = "Back",
    className
}: WizardControlsProps) {
    return (
        <div className={cn("flex items-center justify-between pt-8 px-4 pb-4", className)}>
            {onBack ? (
                <Button
                    variant="ghost"
                    onClick={onBack}
                    className="text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
                >
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    {backLabel}
                </Button>
            ) : (
                <div /> /* Spacer */
            )}

            <div className="relative group">
                <AnimatePresence>
                    {isStepComplete && !loading && (
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.9 }}
                            transition={{ type: "spring", stiffness: 300, damping: 20 }}
                            className="absolute -inset-1 bg-gradient-to-r from-green-500 to-emerald-600 rounded-lg blur opacity-70 group-hover:opacity-100 transition duration-200"
                        />
                    )}
                </AnimatePresence>

                <motion.div
                    whileTap={{ scale: 0.95 }}
                >
                    <Button
                        onClick={onNext}
                        disabled={isNextDisabled || loading}
                        className={cn(
                            "relative min-w-[140px] transition-all duration-300 font-medium cursor-pointer",
                            isStepComplete
                                ? "bg-green-500 text-black hover:bg-green-400 shadow-[0_0_15px_rgba(34,197,94,0.5)] border-transparent"
                                : "bg-zinc-800 text-zinc-400 border-zinc-700 hover:bg-zinc-700 hover:text-zinc-200"
                        )}
                        variant={isStepComplete ? "default" : "outline"}
                    >
                        {loading ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Saving...
                            </>
                        ) : (
                            <>
                                {nextLabel}
                                <ArrowRight className={cn("ml-2 h-4 w-4 transition-transform", isStepComplete && "group-hover:translate-x-1")} />
                            </>
                        )}
                    </Button>
                </motion.div>
            </div>
        </div>
    );
}
