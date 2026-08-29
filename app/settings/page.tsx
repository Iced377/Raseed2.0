import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { SettingsPageClient } from "@/components/financial/SettingsPageClient";

export default async function SettingsPage() {
    const supabase = await createClient();

    if (!supabase) {
        redirect("/login");
        return;
    }

    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login");
        return;
    }

    // Fetch all available jurisdictions
    const { data: jurisdictions } = await supabase
        .from('jurisdictions')
        .select('*')
        .eq('is_active', true)
        .order('name');

    // Fetch user's current jurisdiction setting
    const { data: userJurisdiction } = await supabase
        .from('user_jurisdictions')
        .select('*, jurisdictions(*)')
        .eq('user_id', user.id)
        .eq('is_primary', true)
        .single();

    // Fetch jurisdiction rules for the selected jurisdiction
    let incomeBands: any[] = [];
    let allowances: any[] = [];
    let cgtRules: any[] = [];

    if (userJurisdiction?.jurisdiction_id) {
        const { data: bands } = await supabase
            .from('jurisdiction_income_bands')
            .select('*')
            .eq('jurisdiction_id', userJurisdiction.jurisdiction_id)
            .order('band_order');
        incomeBands = bands || [];

        const { data: allw } = await supabase
            .from('jurisdiction_allowances')
            .select('*')
            .eq('jurisdiction_id', userJurisdiction.jurisdiction_id);
        allowances = allw || [];

        const { data: cgt } = await supabase
            .from('jurisdiction_cgt_rules')
            .select('*')
            .eq('jurisdiction_id', userJurisdiction.jurisdiction_id);
        cgtRules = cgt || [];
    }

    // Fetch user profile
    const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

    return (
        <SettingsPageClient
            jurisdictions={jurisdictions || []}
            userJurisdiction={userJurisdiction}
            incomeBands={incomeBands}
            allowances={allowances}
            cgtRules={cgtRules}
            profile={profile}
            userId={user.id}
        />
    );
}
