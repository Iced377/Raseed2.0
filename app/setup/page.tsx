"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { BasicInfo } from "./steps/BasicInfo";
import { IncomeStreams } from "./steps/IncomeStreams";
import { Assets } from "./steps/Assets";
import { Liabilities } from "./steps/Liabilities";
import { Review } from "./steps/Review";
import { Progress } from "@/components/ui/progress";
import { useRouter } from "next/navigation";

const STEPS = ["The Basics", "Income", "Assets", "Liabilities", "Review"];

export default function SetupPage() {
    const [currentStep, setCurrentStep] = useState(0);
    const router = useRouter();

    const handleNext = () => {
        if (currentStep < STEPS.length - 1) {
            setCurrentStep((prev) => prev + 1);
        } else {
            router.push("/"); // Finish
        }
    };

    const handleBack = () => {
        if (currentStep > 0) {
            setCurrentStep((prev) => prev - 1);
        }
    };

    const progress = ((currentStep + 1) / STEPS.length) * 100;

    return (
        <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-4 md:p-12">
            <div className="w-full max-w-2xl space-y-8">

                {/* Header */}
                <div className="space-y-2">
                    <div className="flex justify-between items-center text-sm text-zinc-500 uppercase tracking-widest">
                        <span>Step {currentStep + 1} of {STEPS.length}</span>
                        <span>{STEPS[currentStep]}</span>
                    </div>
                    <Progress value={progress} className="h-1 bg-zinc-800" indicatorClassName="bg-green-500" />
                </div>

                {/* Step Content */}
                <div className="relative">
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={currentStep}
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                            transition={{ duration: 0.3 }}
                        >
                            {currentStep === 0 && <BasicInfo onNext={handleNext} />}
                            {currentStep === 1 && <IncomeStreams onNext={handleNext} onBack={handleBack} />}
                            {currentStep === 2 && <Assets onNext={handleNext} onBack={handleBack} />}
                            {currentStep === 3 && <Liabilities onNext={handleNext} onBack={handleBack} />}
                            {currentStep === 4 && <Review onNext={handleNext} onBack={handleBack} />}
                        </motion.div>
                    </AnimatePresence>
                </div>
            </div>
        </div>
    );
}
