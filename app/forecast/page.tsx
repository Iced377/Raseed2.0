
import { createClient } from "@/lib/supabase/server";
import { ForecastPageWrapper } from "@/components/financial/ForecastPageWrapper";

export default async function ForecastPage() {
    let assets: any[] = [];
    let liabilities: any[] = [];
    let incomes: any[] = [];
    let goals: any[] = [];
    let profile: any = null;
    let expenseEvents: any[] = [];
    let currentAge = 30;
    let liquidAssets = 0;
    let isAuthenticated = false;

    try {
        const supabase = await createClient();
        if (supabase) {
            const { data: { user } } = await supabase.auth.getUser();

            if (user) {
                isAuthenticated = true;

                const { data: assetsData } = await supabase.from('assets').select('*').eq('user_id', user.id);
                const { data: liabilitiesData } = await supabase.from('liabilities').select('*').eq('user_id', user.id);
                const { data: incomesData } = await supabase.from('income_streams').select('*').eq('user_id', user.id);
                const { data: goalsData } = await supabase.from('financial_goals').select('*').eq('user_id', user.id);
                const { data: profileData } = await supabase.from('profiles').select('*').eq('id', user.id).single();
                const { data: expenseEventsData } = await supabase.from('expense_events').select('*').eq('user_id', user.id).order('age', { ascending: true });

                assets = assetsData || [];
                liabilities = liabilitiesData || [];
                incomes = incomesData || [];
                goals = goalsData || [];
                profile = profileData;
                expenseEvents = expenseEventsData || [];

                currentAge = new Date().getFullYear() - new Date(profile?.dob || '1990').getFullYear();
                liquidAssets = assets.filter((a: any) => a.is_liquid === true).reduce((sum: number, a: any) => sum + (Number(a.monitor_value) || 0), 0);
            }
        }
    } catch (e) {
        console.log('Forecast page: Auth check failed, demo mode available on client');
    }

    return (
        <ForecastPageWrapper
            serverAssets={assets}
            serverLiabilities={liabilities}
            serverIncomes={incomes}
            serverGoals={goals}
            serverProfile={profile}
            serverExpenseEvents={expenseEvents}
            serverCurrentAge={currentAge}
            serverLiquidAssets={liquidAssets}
            isAuthenticated={isAuthenticated}
        />
    );
}
