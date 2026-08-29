import { createClient } from "@/lib/supabase/server";
import { TaxPageWrapper } from "@/components/financial/TaxPageWrapper";

export default async function TaxPage() {
    let assets: any[] = [];
    let liabilities: any[] = [];
    let incomes: any[] = [];
    let profile: any = null;
    let currentAge = 30;
    let taxEvents: any[] = [];
    let userJurisdiction: any = null;
    let userId = '';
    let isAuthenticated = false;

    try {
        const supabase = await createClient();
        if (supabase) {
            const { data: { user } } = await supabase.auth.getUser();

            if (user) {
                isAuthenticated = true;
                userId = user.id;

                const { data: assetsData } = await supabase.from('assets').select('*').eq('user_id', user.id);
                const { data: liabilitiesData } = await supabase.from('liabilities').select('*').eq('user_id', user.id);
                const { data: incomesData } = await supabase.from('income_streams').select('*').eq('user_id', user.id);
                const { data: profileData } = await supabase.from('profiles').select('*').eq('id', user.id).single();

                const { data: taxEventsData } = await supabase
                    .from('tax_events')
                    .select('*')
                    .eq('user_id', user.id)
                    .order('event_date', { ascending: true });

                const { data: userJurisdictionData } = await supabase
                    .from('user_jurisdictions')
                    .select('*, jurisdictions(*)')
                    .eq('user_id', user.id)
                    .eq('is_primary', true)
                    .single();

                assets = assetsData || [];
                liabilities = liabilitiesData || [];
                incomes = incomesData || [];
                profile = profileData;
                taxEvents = taxEventsData || [];
                userJurisdiction = userJurisdictionData;

                currentAge = new Date().getFullYear() - new Date(profile?.dob || '1990').getFullYear();
            }
        }
    } catch (e) {
        console.log('Tax page: Auth check failed, demo mode available on client');
    }

    return (
        <TaxPageWrapper
            serverAssets={assets}
            serverLiabilities={liabilities}
            serverIncomes={incomes}
            serverProfile={profile}
            serverCurrentAge={currentAge}
            serverTaxEvents={taxEvents}
            serverUserJurisdiction={userJurisdiction}
            serverUserId={userId}
            isAuthenticated={isAuthenticated}
        />
    );
}
