"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { WizardControls } from "@/components/ui/wizard-controls";

export function BasicInfo({ onNext }: { onNext: () => void }) {
    const [loading, setLoading] = useState(false);
    const [date, setDate] = useState<Date>();
    const [monthlyExpenses, setMonthlyExpenses] = useState(""); // Add Expenses State

    // Load Data on Mount
    useEffect(() => {
        const loadProfile = async () => {
            const supabase = createClient();
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
                if (data) {
                    if (data.dob) setDate(new Date(data.dob));
                    if (data.monthly_expenses) setMonthlyExpenses(data.monthly_expenses.toString());
                }
            }
        };
        loadProfile();
    }, []);

    const handleSave = async () => {
        if (!date) {
            alert("Please select your date of birth");
            return;
        }

        setLoading(true);
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (user) {
            const { error } = await supabase
                .from('profiles')
                .upsert({
                    id: user.id,
                    dob: format(date, "yyyy-MM-dd"),
                    monthly_expenses: parseFloat(monthlyExpenses) || 0
                });

            if (!error) onNext();
            else alert("Failed to save: " + error.message);
        }
        setLoading(false);
    };

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold">Let's start with the basics.</h2>
                <p className="text-zinc-400">To know where you're going, we need to know where you are.</p>
            </div>

            <div className="space-y-4">
                <div className="space-y-2 flex flex-col">
                    <Label>Date of Birth</Label>
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button
                                variant={"outline"}
                                className={cn(
                                    "w-full justify-start text-left font-normal bg-zinc-900 border-zinc-800 hover:bg-zinc-800 hover:text-white",
                                    !date && "text-muted-foreground"
                                )}
                            >
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {date ? format(date, "PPP") : <span>Pick a date</span>}
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0 bg-zinc-900 border-zinc-800" align="start">
                            <Calendar
                                mode="single"
                                selected={date}
                                onSelect={setDate}
                                initialFocus
                                captionLayout="dropdown"
                                fromYear={1950}
                                toYear={2010}
                            />
                        </PopoverContent>
                    </Popover>
                </div>

                <div className="space-y-2">
                    <Label>Monthly Living Expenses (Rent, Food, etc)</Label>
                    <Input
                        type="number"
                        value={monthlyExpenses}
                        onChange={(e) => setMonthlyExpenses(e.target.value)}
                        placeholder="e.g. 5000"
                        className="bg-zinc-950 border-zinc-800"
                    />
                </div>
            </div>


            <WizardControls
                onNext={handleSave}
                isStepComplete={!!date && !!monthlyExpenses}
                loading={loading}
            />
        </div>
    );
}
