export const calculateCompoundInterest = (
  principal: number,
  monthlyContribution: number,
  annualRate: number,
  years: number
) => {
  const r = annualRate / 100 / 12;
  const n = years * 12;

  // Future value of principal
  const fvPrincipal = principal * Math.pow(1 + r, n);

  // Future value of a series (monthly contributions)
  const fvContributions =
    (monthlyContribution * (Math.pow(1 + r, n) - 1)) / r;

  return fvPrincipal + fvContributions;
};

export const calculateSafeWithdrawalAmount = (
  portfolioValue: number,
  withdrawalRate: number = 4
) => {
  return (portfolioValue * withdrawalRate) / 100;
};

export const applyInflation = (amount: number, years: number, inflationRate: number = 3) => {
  return amount * Math.pow(1 - inflationRate / 100, years);
};

export const TAX_BRACKETS = [
  { limit: 11000, rate: 0.1 },
  { limit: 44725, rate: 0.12 },
  { limit: 95375, rate: 0.22 },
  { limit: 182100, rate: 0.24 },
  { limit: 231250, rate: 0.32 },
  { limit: 578125, rate: 0.35 },
  { limit: Infinity, rate: 0.37 },
];

export const calculateEstimatedTax = (annualIncome: number) => {
  let tax = 0;
  let remainingIncome = annualIncome;
  let previousLimit = 0;

  for (const bracket of TAX_BRACKETS) {
    const taxableAtThisRate = Math.min(
      Math.max(0, remainingIncome),
      bracket.limit - previousLimit
    );
    tax += taxableAtThisRate * bracket.rate;
    previousLimit = bracket.limit;
    if (remainingIncome <= 0) break;
  }

  return tax;
};

export const TIME_SCALES = {
  SHORT: 5,
  MEDIUM: 15,
  LONG: 30,
};

export const getFrequencyMultiplier = (frequency: string): number => {
  switch (frequency) {
    case 'weekly': return 52;
    case 'monthly': return 12;
    case 'quarterly': return 4;
    case 'annually': return 1;
    default: return 1;
  }
};

export const calculateYieldAmount = (currentValue: number, yieldPercentage: number, frequency: string = 'annually') => {
  const annualAmount = (currentValue * yieldPercentage) / 100;
  return annualAmount / getFrequencyMultiplier(frequency);
};

export const calculateYieldPercentage = (currentValue: number, periodicAmount: number, frequency: string = 'annually') => {
  if (currentValue === 0) return 0;
  const annualAmount = periodicAmount * getFrequencyMultiplier(frequency);
  return (annualAmount / currentValue) * 100;
};
