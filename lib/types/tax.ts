/**
 * Global Tax Model Type Definitions
 * 
 * Core design: Assets declare tax characteristics, jurisdictions supply rules,
 * the engine combines the two.
 */

// ============================================================================
// TAX WRAPPERS & CLASSIFICATIONS
// ============================================================================

/**
 * Tax Wrapper - The legal/tax container of the asset
 */
export type TaxWrapper =
    | 'taxable'         // Standard taxable account
    | 'tax_deferred'    // Tax-deferred (401k, traditional IRA)
    | 'tax_exempt'      // Tax-exempt (Roth, ISA)
    | 'pension'         // Pension/retirement account
    | 'offshore'        // Offshore account
    | 'special_regime'; // Custom/special tax treatment

/**
 * Income Classification - Rule-driven, not country-specific
 */
export type IncomeClassification =
    | 'earned_income'       // Salary, wages, self-employment
    | 'pension_income'      // Pension/retirement distributions
    | 'rental_income'       // Property rental income
    | 'interest'            // Bank interest, bonds
    | 'dividends'           // Stock dividends
    | 'annuity_income'      // Annuity payments
    | 'capital_withdrawal'  // Withdrawal from capital
    | 'other';              // Other income types

/**
 * Beneficiary types for estate planning
 */
export type BeneficiaryType = 'spouse' | 'child' | 'other';

/**
 * Residency status for jurisdiction-specific rules
 */
export type ResidencyStatus = 'local' | 'expat' | 'citizen';

// ============================================================================
// ASSET TAX PROFILE
// ============================================================================

/**
 * Tax profile attached to each asset
 */
export interface AssetTaxProfile {
    // Tax Wrapper
    tax_wrapper: TaxWrapper;
    tax_wrapper_custom?: string;

    // Income Classification
    income_classification: IncomeClassification;

    // Capital Gains
    capital_gains_applicable: boolean;
    cost_basis?: number;
    acquisition_date?: string;
    planned_disposal_date?: string;
    planned_disposal_age?: number;

    // Inheritance/Estate
    included_in_estate: boolean;
    beneficiary_type?: BeneficiaryType;
    transfer_restrictions?: string;
}

// ============================================================================
// ASSET LIFECYCLE
// ============================================================================

export type LifecycleTrigger = 'immediately' | 'at_retirement' | 'custom_age';
export type GrowthStopTrigger = 'never' | 'at_retirement' | 'custom_age';
export type EndStateAction = 'retain' | 'sell' | 'convert_to_income' | 'transfer';

export interface AssetLifecycle {
    income_start_trigger: LifecycleTrigger;
    income_start_age?: number;

    growth_stop_trigger: GrowthStopTrigger;
    growth_stop_age?: number;

    end_state_action: EndStateAction;
    end_state_age?: number;
}

// ============================================================================
// OWNERSHIP & ATTRIBUTION
// ============================================================================

export type OwnerType = 'primary' | 'partner' | 'joint';
export type IncomeAttributionRule = 'proportional' | 'fixed_split' | 'custom';

export interface AssetOwnership {
    id: string;
    asset_id: string;
    owner_type: OwnerType;
    ownership_percentage: number;
    income_attribution_rule: IncomeAttributionRule;
    custom_income_split?: number;
}

// ============================================================================
// TAX EVENTS
// ============================================================================

export type TaxEventType =
    | 'sale'
    | 'partial_disposal'
    | 'lump_sum_withdrawal'
    | 'crystallisation'
    | 'gift'
    | 'transfer';

export interface TaxEvent {
    id: string;
    user_id: string;
    asset_id: string;
    event_type: TaxEventType;
    event_date?: string;
    event_age?: number;
    amount: number;
    classification?: string;
    notes?: string;
    created_at: string;
}

// ============================================================================
// JURISDICTION CONFIGURATION
// ============================================================================

export interface Jurisdiction {
    id: string;
    code: string;           // 'BH', 'UK', 'US'
    name: string;
    tax_year_start_month: number;
    tax_year_start_day: number;
    currency: string;
    version: number;
    effective_from?: string;
    effective_until?: string;
    is_active: boolean;
}

export interface JurisdictionIncomeBand {
    id: string;
    jurisdiction_id: string;
    income_classification?: IncomeClassification;
    band_order: number;
    threshold_lower: number;
    threshold_upper: number;
    rate: number;           // Decimal, e.g., 0.20 = 20%
    band_name?: string;
}

export interface JurisdictionAllowance {
    id: string;
    jurisdiction_id: string;
    allowance_type: string;   // 'personal_allowance', 'dividend_allowance', etc.
    amount: number;
    income_taper_threshold?: number;
    taper_rate?: number;
}

export interface JurisdictionCGTRule {
    id: string;
    jurisdiction_id: string;
    asset_type?: string;
    holding_period_months?: number;
    short_term_rate: number;
    long_term_rate: number;
    primary_residence_exempt: boolean;
}

export interface JurisdictionPensionRule {
    id: string;
    jurisdiction_id: string;
    pension_wrapper: string;
    contribution_deductible: boolean;
    growth_taxable: boolean;
    withdrawal_taxable: boolean;
    early_withdrawal_penalty: number;
    min_access_age?: number;
    required_distribution_age?: number;
}

export interface UserJurisdiction {
    id: string;
    user_id: string;
    jurisdiction_id: string;
    is_primary: boolean;
    residency_status: ResidencyStatus;
    tax_residency_start?: string;
    tax_residency_end?: string;
}

// ============================================================================
// TAX CALCULATION RESULTS
// ============================================================================

export interface TaxBreakdown {
    income_tax: number;
    capital_gains_tax: number;
    dividend_tax: number;
    social_insurance: number;
    other_taxes: number;
    total_tax: number;
    effective_rate: number;
}

export interface AnnualTaxProjection {
    year: number;
    age: number;
    gross_income: number;
    taxable_income: number;
    tax_breakdown: TaxBreakdown;
    net_income: number;
}

// ============================================================================
// EXTENDED ASSET TYPE (with tax profile)
// ============================================================================

export interface AssetWithTaxProfile {
    // Existing fields
    id: string;
    user_id: string;
    name: string;
    type: string;
    monitor_value: number;
    expected_return: number;
    yield: number;
    yield_frequency: string;
    contribution_amount: number;
    contribution_amount_external: number;
    is_liquid: boolean;
    is_home: boolean;
    is_fixed_yield: boolean;

    // New tax profile fields
    tax_profile?: AssetTaxProfile;
    lifecycle?: AssetLifecycle;
    ownership?: AssetOwnership[];
}
