import { createClient } from "@/lib/supabase/server";
import { AnalyzePageWrapper } from "@/components/financial/AnalyzePageWrapper";

export default async function AnalyzePage() {
    let assets: any[] = [];
    let liabilities: any[] = [];
    let profile: any = null;
    let currentAge = 30;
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
                const { data: profileData } = await supabase.from('profiles').select('*').eq('id', user.id).single();

                assets = assetsData || [];
                liabilities = liabilitiesData || [];
                profile = profileData;

                if (profile?.dob) {
                    currentAge = new Date().getFullYear() - new Date(profile.dob).getFullYear();
                }
            }
        }
    } catch (e) {
        console.log('Analyze page: Auth check failed, demo mode available on client', e);
    }

    return (
        <AnalyzePageWrapper
            serverAssets={assets}
            serverLiabilities={liabilities}
            serverProfile={profile}
            serverCurrentAge={currentAge}
            serverUserId={userId}
            isAuthenticated={isAuthenticated}
        />
    );
}
