/** Private design slots only. No offer, price, allowance, or entitlement is approved. */
export type Pending = { readonly status: 'pending'; readonly label: 'Pending' };
export const PENDING: Pending = { status: 'pending', label: 'Pending' };
export const plans = [1, 2, 3].map((n) => ({
  number: String(n).padStart(2, '0'),
  price: { status: 'pending' as const, label: 'Price pending' as const },
  details: PENDING,
}));
export const billingLabels = {
  Monthly: 'Monthly billing · terms pending',
  Annual: 'Annual billing · terms pending',
} as const;
export const highlights = ['Brand allowance', 'Team access', 'Shared credits', 'Support level'] as const;
export const comparisonGroups = [
  { name: 'Workspace & access', rows: ['Organization membership', 'Brand allowance', 'Team access & roles'] },
  { name: 'Marketing workflow', rows: ['Brand DNA', 'Authorized research', 'Campaign planning', 'Creative generation', 'Human review & approvals', 'Supported publication', 'Performance insights'] },
  { name: 'Usage & billing', rows: ['Shared credit allowance', 'Additional usage terms', 'Billing frequency', 'Trial eligibility'] },
  { name: 'Support', rows: ['Onboarding assistance', 'Support channels', 'Premium / sales assistance'] },
] as const;
export const pricingFaq = [
  ['How do I choose a plan?', 'Compare the final workspace, brand, usage and support allowances. The actual subscription structure has not yet been approved for public display.'],
  ['How does the trial work?', 'The internal product baseline describes a 14-day trial starting after onboarding and approval of the first Brand DNA. Confirm the current offer and eligibility before publication.'],
  ['What happens when my trial ends?', 'The internal baseline describes read-only access after trial expiry. Final access, billing and renewal terms must be verified before this answer is published.'],
  ['How are credits and brand allowances handled?', 'The product baseline uses shared credits and organization-level brand limits. The included amounts, replenishment and additional usage rules are pending commercial approval.'],
  ['Can I change or cancel my subscription?', 'Upgrade, downgrade, cancellation, renewal and refund terms are not yet confirmed. No commitment is made in this concept.'],
  ['Does my subscription include advertising spend?', 'Publication and advertising spend require separate human approvals under the product policy. Whether any costs are included in a subscription is not yet confirmed.'],
  ['Is there an option for agencies or larger teams?', 'Lunes is intended for businesses and agencies. The premium contact-sales path exists in the internal baseline; final plan names, eligibility and contact destination are pending.'],
] as const;
