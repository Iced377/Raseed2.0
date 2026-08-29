import { DashboardWrapper } from "@/components/financial/DashboardWrapper";
import { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";

export default async function Home() {
  // Try to get authenticated user
  let user = null;
  let profile = null;
  let assets: any[] = [];
  let incomes: any[] = [];
  let liabilities: any[] = [];
  let expenseEvents: any[] = [];
  let goals: any[] = [];
  let glacierData: any[] = [];
  let age = 30;
  let retirementAge = 65;
  let inflationRate = 3.5;
  let isAuthenticated = false;
  let userName = '';

  try {
    const supabase = await createClient();
    if (supabase) {
      const { data: { user: authUser } } = await supabase.auth.getUser();

      if (authUser) {
        user = authUser;
        isAuthenticated = true;

        // Fetch Financial Data
        const { data: profileData } = await supabase.from('profiles').select('*').eq('id', user.id).single();
        const { data: assetsData } = await supabase.from('assets').select('*').eq('user_id', user.id);
        const { data: incomesData } = await supabase.from('income_streams').select('*').eq('user_id', user.id);
        const { data: liabilitiesData } = await supabase.from('liabilities').select('*').eq('user_id', user.id);
        const { data: expenseEventsData } = await supabase.from('expense_events').select('*').eq('user_id', user.id).order('age', { ascending: true });
        const { data: goalsData } = await supabase.from('financial_goals').select('*').eq('user_id', user.id);

        profile = profileData;
        assets = assetsData || [];
        incomes = incomesData || [];
        liabilities = liabilitiesData || [];
        expenseEvents = expenseEventsData || [];
        goals = goalsData || [];
        userName = user.user_metadata?.full_name || user.email || 'User';

        // Calculate age and retirement
        const dob = new Date(profile?.dob || '1990-01-01');
        const now = new Date();
        age = now.getFullYear() - dob.getFullYear();
        retirementAge = profile?.retirement_age || 65;
        inflationRate = Number(profile?.inflation_rate) || 3.5;

        // Calculate totals for glacier data
        let totalAssets = 0;
        let monthlyContribution = 0;
        assets.forEach(a => {
          const val = Number(a.monitor_value) || 0;
          totalAssets += val;
          const amt = Number(a.contribution_amount) || 0;
          const freq = a.contribution_frequency || 'monthly';
          if (freq === 'monthly') monthlyContribution += amt;
          else if (freq === 'annually') monthlyContribution += amt / 12;
          else if (freq === 'quarterly') monthlyContribution += amt / 3;
          else if (freq === 'weekly') monthlyContribution += amt * 4.33;
        });

        // Calculate weighted return
        let totalWeightedReturn = 0;
        let totalInvestedAssets = 0;
        assets.forEach(a => {
          const val = Number(a.monitor_value) || 0;
          const expReturn = Number(a.expected_return);
          if (val > 0) {
            totalInvestedAssets += val;
            totalWeightedReturn += val * ((!isNaN(expReturn) ? expReturn : 5.0) / 100);
          }
        });
        const weightedAnnualReturn = totalInvestedAssets > 0 ? (totalWeightedReturn / totalInvestedAssets) : 0.05;

        // Generate glacier data
        const yearsToRetirement = Math.max(1, retirementAge - age);
        const projectionYears = Math.max(30, yearsToRetirement + 10);
        const startYear = now.getFullYear();
        const retirementYear = startYear + yearsToRetirement;
        const annualContribution = monthlyContribution * 12;

        const simulationPoints = [];
        let currentWealth = totalAssets;

        for (let year = startYear; year <= startYear + projectionYears; year++) {
          const isRetired = year >= retirementYear;
          const growth = currentWealth * weightedAnnualReturn;
          const contribution = isRetired ? 0 : annualContribution;
          currentWealth += growth + contribution;
          simulationPoints.push({ year, value: currentWealth });
        }

        // Downsample to 8 steps
        const steps = 8;
        const realEstate = assets.filter(a => a.type === 'real_estate').reduce((acc, a) => acc + (Number(a.monitor_value) || 0), 0);
        const cash = assets.filter(a => a.type === 'cash').reduce((acc, a) => acc + (Number(a.monitor_value) || 0), 0);
        const ratioRealEstate = totalAssets > 0 ? realEstate / totalAssets : 0;
        const ratioCash = totalAssets > 0 ? cash / totalAssets : 0;
        const ratioInvestments = 1 - ratioRealEstate - ratioCash;

        for (let i = 0; i <= steps; i++) {
          const index = Math.floor((i / steps) * (simulationPoints.length - 1));
          const point = simulationPoints[index];
          const fvTotal = point.value;

          glacierData.push({
            year: point.year.toString(),
            savings: Math.round(fvTotal * ratioCash),
            investments: Math.round(fvTotal * ratioInvestments),
            property: Math.round(fvTotal * ratioRealEstate)
          });
        }
      }
    }
  } catch (e) {
    // Supabase not configured or error - will use demo mode on client
    console.log('Auth check failed, demo mode will be available on client');
  }

  return (
    <DashboardWrapper
      serverAssets={assets}
      serverIncomes={incomes}
      serverLiabilities={liabilities}
      serverGlacierData={glacierData}
      serverInflationRate={inflationRate}
      serverExpenseEvents={expenseEvents}
      serverAge={age}
      serverGoals={goals}
      serverRetirementAge={retirementAge}
      isAuthenticated={isAuthenticated}
      userName={userName}
    />
  );
}

