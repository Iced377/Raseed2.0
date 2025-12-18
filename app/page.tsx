import { RetirementCompass } from "@/components/financial/RetirementCompass";
import { AssetGlacier } from "@/components/financial/AssetGlacier";
import { LifestyleSculptor } from "@/components/financial/LifestyleSculptor";
import { TimeToFreedom } from "@/components/financial/TimeToFreedom";
import { NetWorthBreakdown } from "@/components/financial/NetWorthBreakdown";
import { GoalTimeline } from "@/components/financial/GoalTimeline";
import { DashboardGrid } from "@/components/financial/DashboardGrid";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Settings } from "lucide-react";

export default async function Home() {
  const supabase = await createClient();
  if (!supabase) {
    redirect("/login");
  }
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Fetch Financial Data
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  const { data: assets } = await supabase.from('assets').select('*').eq('user_id', user.id);
  const { data: incomes } = await supabase.from('income_streams').select('*').eq('user_id', user.id);
  const { data: liabilities } = await supabase.from('liabilities').select('*').eq('user_id', user.id);
  // Fetch new lifestyle data
  const { data: expenseEvents } = await supabase.from('expense_events').select('*').eq('user_id', user.id).order('age', { ascending: true });
  // Fetch goals
  const { data: goals } = await supabase.from('financial_goals').select('*').eq('user_id', user.id);

  // 1. Calculate Current Savings (Liquid Assets)
  let currentSavings = 0;
  let totalAssets = 0;
  assets?.forEach(a => {
    const val = Number(a.monitor_value) || 0;
    totalAssets += val;
    if (a.is_liquid === true) currentSavings += val;
  });

  // 2. Calculate Monthly Contributions (from Assets)
  let monthlyContribution = 0;
  assets?.forEach(a => {
    const amt = Number(a.contribution_amount) || 0;
    const freq = a.contribution_frequency || 'monthly';
    // Normalize to monthly
    if (freq === 'monthly') monthlyContribution += amt;
    else if (freq === 'annually') monthlyContribution += amt / 12;
    else if (freq === 'quarterly') monthlyContribution += amt / 3;
    else if (freq === 'weekly') monthlyContribution += amt * 4.33;
  });

  // 3. Current Age & Retirement
  // dob is YYYY-MM-DD
  const dob = new Date(profile?.dob || '1990-01-01');
  const now = new Date();
  const age = now.getFullYear() - dob.getFullYear();
  const retirementAge = profile?.retirement_age || 65;
  const yearsToRetirement = Math.max(1, retirementAge - age);

  // 4. Generate Glacier Data (Real Projection)

  // Calculate Weighted Average Return
  let totalWeightedReturn = 0;
  let totalInvestedAssets = 0;

  assets?.forEach(a => {
    const val = Number(a.monitor_value) || 0;
    const expReturn = Number(a.expected_return); // Already a percentage e.g. 7.0

    // Only include valid assets in weight
    if (val > 0) {
      totalInvestedAssets += val;
      totalWeightedReturn += val * ((!isNaN(expReturn) ? expReturn : 5.0) / 100);
    }
  });

  const weightedAnnualReturn = totalInvestedAssets > 0 ? (totalWeightedReturn / totalInvestedAssets) : 0.05; // Default 5% if no data

  const glacierData = [];
  let simulatedTotal = totalAssets; // Starting Point
  const annualContribution = monthlyContribution * 12;

  // Projection Parameters
  const projectionYears = Math.max(30, yearsToRetirement + 10);
  const startYear = now.getFullYear();
  const retirementYear = startYear + yearsToRetirement;

  // Year-by-Year Simulation
  // We simulate every single year to handle "events" (like retirement stops contributions) correctly
  // Then we sample data points to fit the Chart's X-Axis (8 steps)

  const simulationPoints = [];
  let currentWealth = totalAssets;

  for (let year = startYear; year <= startYear + projectionYears; year++) {
    const isRetired = year >= retirementYear;

    // 1. Apply Growth (Weighted Average Return)
    // We assume wealth grows at the weighted rate
    const growth = currentWealth * weightedAnnualReturn;

    // 2. Apply Contributions
    // STOP contributions if retired ("Accrued assets stop accruing")
    const contribution = isRetired ? 0 : annualContribution;

    currentWealth += growth + contribution;

    simulationPoints.push({
      year: year,
      value: currentWealth
    });
  }

  // Downsample to 8 steps for the Chart
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    // Calculate which index in simulationPoints corresponds to this step
    const index = Math.floor((i / steps) * (simulationPoints.length - 1));
    const point = simulationPoints[index];

    const fvTotal = point.value;

    // Approximate Split for Visualization
    // Ratios (safe check for divide by zero)
    const realEstate = assets?.filter(a => a.type === 'real_estate').reduce((acc, a) => acc + (Number(a.monitor_value) || 0), 0) || 0;
    const cash = assets?.filter(a => a.type === 'cash').reduce((acc, a) => acc + (Number(a.monitor_value) || 0), 0) || 0;

    const ratioRealEstate = totalAssets > 0 ? realEstate / totalAssets : 0;
    const ratioCash = totalAssets > 0 ? cash / totalAssets : 0;
    const ratioInvestments = 1 - ratioRealEstate - ratioCash;

    glacierData.push({
      year: point.year.toString(),
      savings: Math.round(fvTotal * ratioCash),
      investments: Math.round(fvTotal * ratioInvestments),
      property: Math.round(fvTotal * ratioRealEstate)
    });
  }

  return (
    <div className="min-h-screen bg-black text-foreground p-8">
      <header className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Financial Oracle</h1>
          <p className="text-zinc-400">Your quiet guide to financial freedom.</p>
        </div>
        <Link href="/setup" className="h-10 w-10 rounded-full bg-zinc-900 border border-zinc-700 flex items-center justify-center hover:bg-zinc-800 transition-colors">
          <Settings className="h-5 w-5 text-zinc-400" />
        </Link>
      </header>

      <DashboardGrid
        initialAssets={assets || []}
        initialIncomes={incomes || []}
        initialLiabilities={liabilities || []}
        serverGlacierData={glacierData}
        initialInflationRate={Number(profile?.inflation_rate) || 3.5}
        initialExpenseEvents={expenseEvents || []}
        initialAge={age || 30}
        initialGoals={goals || []}
        initialRetirementAge={retirementAge}
      />
    </div>
  );
}
