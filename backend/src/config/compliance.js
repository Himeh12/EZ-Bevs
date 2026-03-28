/**
 * EZ-BEVS COMPLIANCE MODULE
 * ═══════════════════════════════════════════════════════════════════════════════
 * This file documents the legal and regulatory landscape for a subscription-based
 * BOGO alcohol deal application. It exports runtime constants used throughout the
 * app to enforce compliance rules.
 *
 * DISCLAIMER: This is not legal advice. Consult a licensed attorney familiar with
 * alcohol beverage control law, FTC regulations, and your target states before
 * launching. Laws vary by state and change frequently.
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * ───────────────────────────────────────────────────────────────────────────────
 * 1. AGE VERIFICATION
 * ───────────────────────────────────────────────────────────────────────────────
 * Federal minimum drinking age: 21 (National Minimum Drinking Age Act of 1984)
 *
 * REQUIREMENTS FOR THIS APP:
 *   - Server-side DOB validation at registration (implemented in auth.js)
 *   - Identity document verification before first redemption (age_verified flag)
 *   - Physical ID check by venue staff at point of redemption remains the
 *     venue's responsibility under their liquor license
 *
 * TWO-FACTOR AGE VERIFICATION (recommended):
 *   Layer 1: ID document verification at signup (Stripe Identity / Persona / Jumio)
 *   Layer 2: Physical ID check by bartender at venue (venue responsibility)
 *
 * RECOMMENDED PROVIDERS:
 *   - Stripe Identity:  $1.50/verification, global coverage, SOTA OCR + selfie match
 *                       https://stripe.com/docs/identity
 *   - Persona:          Enterprise pricing, highly configurable, best for scale
 *                       https://withpersona.com
 *   - Jumio:            Enterprise pricing, strong global compliance, eKYC
 *                       https://jumio.com
 *   - IDology:          Database-based (no photo), fast, lower cost but less secure
 *                       https://www.idology.com/solutions/expectid-age-verification
 *
 * STATE VARIATIONS:
 *   - Utah:     3.2% ABW beer laws (changing); strict ABC enforcement
 *   - Kansas:   Dry counties exist; verify venue's county before listing
 *   - Mississippi: Still has some dry counties; check county-level rules
 *   - Tennessee: Some counties require membership (private club laws)
 *   - Texas:    TABC (Texas Alcoholic Beverage Commission) has specific advertising rules
 *
 * ───────────────────────────────────────────────────────────────────────────────
 * 2. RESPONSIBLE SERVICE OF ALCOHOL
 * ───────────────────────────────────────────────────────────────────────────────
 * DRAM SHOP LIABILITY:
 *   - 43 states + DC have Dram Shop laws holding alcohol sellers liable for
 *     injuries caused by visibly intoxicated customers they served
 *   - Venues remain the primary liable party; EZ-Bevs as a promoter has secondary exposure
 *   - Venues should carry Liquor Liability Insurance (typically $1M-$2M policy)
 *   - State Dram Shop info: https://responsibility.org/get-the-facts/research/dram-shop-laws/
 *
 * APP-LEVEL SAFEGUARDS:
 *   - Enforce MAX_DAILY_REDEMPTIONS_PER_USER (2 per day) to prevent binge-enabling
 *   - Enforce REDEMPTION_BLACKOUT_START/END (2am-6am) — state last-call laws vary:
 *       Alaska: 5am, New York: 4am, most states: 2am
 *   - Do not show deals as "nearby" to users who have already hit daily limit
 *   - Log all redemption attempts for audit trails
 *
 * SIGNAGE / MESSAGING:
 *   - Include "Drink Responsibly" messaging in app (required by many state ABCs)
 *   - Include NIAAA resources: https://www.rethinkingdrinking.niaaa.nih.gov/
 *   - SAMHSA helpline: 1-800-662-4357
 *
 * ───────────────────────────────────────────────────────────────────────────────
 * 3. SUBSCRIPTION & AUTO-RENEWAL LAWS
 * ───────────────────────────────────────────────────────────────────────────────
 * FTC RULE - "CLICK TO CANCEL" (Negative Option Rule, effective 2024):
 *   - Cancellation must be at least as easy as signup
 *   - Cannot require phone call or chat to cancel (if signup was online)
 *   - Must clearly disclose all material terms before charge
 *   - Must send reminder before annual subscription renewal
 *   - Implementation: POST /api/subscriptions/cancel must always work
 *   - Reference: https://www.ftc.gov/rules-regulations/2024/10/negative-option-rule
 *
 * CALIFORNIA AUTOMATIC RENEWAL LAW (ARL - Bus. & Prof. Code § 17600 et seq.):
 *   - Most stringent in the US; applies to any subscriber in California
 *   - Must clearly and conspicuously disclose: price, renewal terms, cancellation policy
 *   - Disclosure must appear IMMEDIATELY before the checkout button
 *   - Must provide acknowledgment with terms after signup
 *   - Annual plans: send reminder notice 15-45 days before renewal
 *   - Class action risk is significant - ensure legal review before CA launch
 *
 * OTHER STATE AUTO-RENEWAL LAWS:
 *   - New York, Illinois, Oregon, Vermont, Virginia have similar requirements
 *   - Generally: clear disclosure + easy cancellation = compliance
 *
 * CAN-SPAM (Email Marketing):
 *   - All marketing emails must include physical mailing address
 *   - Opt-out mechanism must work within 10 business days
 *   - No deceptive subject lines
 *   - Transactional emails (receipts, redemption confirmations) are exempt
 *   - Reference: https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business
 *
 * ───────────────────────────────────────────────────────────────────────────────
 * 4. ALCOHOL ADVERTISING LAWS
 * ───────────────────────────────────────────────────────────────────────────────
 * FEDERAL - TTB (Alcohol and Tobacco Tax and Trade Bureau):
 *   - Advertising must not be deceptive or misleading
 *   - Cannot use symbols/language appealing primarily to under-21 audiences
 *   - Health claims are heavily restricted
 *   - "Responsible drinking" statement recommended in ads
 *   - Reference: https://www.ttb.gov/advertising
 *
 * FTC SELF-REGULATORY GUIDELINES:
 *   - Digital alcohol advertising: audience must be 71.6%+ legal drinking age
 *   - Use age-gating on any landing pages
 *   - Reference: https://www.ftc.gov/news-events/topics/alcohol/advertising
 *
 * STATE ALCOHOL ADVERTISING LAWS - CRITICAL ISSUE:
 *   Many states prohibit or restrict advertising alcohol prices:
 *   - Massachusetts: Price advertising restrictions (varies by tier)
 *   - Pennsylvania: PLCB has strict price advertising rules
 *   - Utah: Very restrictive advertising rules
 *   - New York: SLA restricts certain price promotions
 *   - Do not show specific prices in app marketing without state-by-state legal review
 *   - "BOGO" framing (not showing drink prices) may be safer than "50% off"
 *
 * THREE-TIER SYSTEM CONSIDERATION:
 *   The US alcohol industry uses a three-tier system: producers → distributors → retailers.
 *   EZ-Bevs operates as a PROMOTER (technology platform), not a retailer.
 *   However, some states may require:
 *   - Solicitor/agent license to solicit alcohol sales
 *   - Advertising agency registration with state ABC
 *   Check requirements in: STATES_REQUIRING_ADDITIONAL_LICENSING
 *
 * ───────────────────────────────────────────────────────────────────────────────
 * 5. PAYMENT & SUBSCRIPTION COMPLIANCE
 * ───────────────────────────────────────────────────────────────────────────────
 * PCI-DSS:
 *   - Stripe handles all cardholder data; EZ-Bevs never touches raw card numbers
 *   - Using Stripe Checkout = SAQ A compliance level (lowest, easiest to certify)
 *   - Do NOT add custom payment fields that would put card data through your servers
 *
 * STRIPE-SPECIFIC:
 *   - Stripe Identity for age verification adds $1.50/check to your Stripe bill
 *   - Stripe Checkout includes built-in ARL disclosure support (configure in settings)
 *   - Use Stripe's customer portal for subscription management (self-service cancel)
 *     Portal setup: https://dashboard.stripe.com/settings/billing/portal
 *
 * ───────────────────────────────────────────────────────────────────────────────
 * 6. PRIVACY & DATA PROTECTION
 * ───────────────────────────────────────────────────────────────────────────────
 * DATA CLASSIFICATION:
 *   - Date of birth: Sensitive PII - encrypt at rest, hash in logs, limit access
 *   - Government ID images (from age verification): Highly sensitive - do not store
 *     raw images; use provider's hosted storage or delete after verification
 *   - Email + name: Standard PII
 *   - Redemption history: Behavioral data linked to PII
 *
 * CALIFORNIA CONSUMER PRIVACY ACT (CCPA / CPRA):
 *   - Applies if: >$25M annual revenue OR process data of >100K CA consumers
 *   - Rights: access, deletion, opt-out of sale/sharing
 *   - Required: Privacy Policy, "Do Not Sell or Share My Personal Information" link
 *   - Reference: https://cppa.ca.gov/
 *
 * GENERAL PRIVACY BEST PRACTICES:
 *   - Delete/anonymize DOB and ID data 30 days after account deletion
 *   - Log access to DOB fields for audit purposes
 *   - Do not sell or share redemption behavioral data with third parties
 *   - Privacy policy must clearly describe all data collected and why
 *   - COPPA (Children's Online Privacy Protection Act): Not applicable (21+ only),
 *     but document 21+ requirement to demonstrate scope exclusion
 *
 * DATA RETENTION POLICY (recommended):
 *   - Active accounts: retain all data
 *   - Closed/deleted accounts: anonymize within 90 days, retain aggregate stats
 *   - Age verification records: retain for 3 years (regulatory requirement may vary by state)
 *   - Transaction records: retain for 7 years (standard accounting/tax requirement)
 *
 * ───────────────────────────────────────────────────────────────────────────────
 * 7. TOAST POS INTEGRATION LEGAL CONSIDERATIONS
 * ───────────────────────────────────────────────────────────────────────────────
 * VENUE AGREEMENTS:
 *   - Each venue must sign a Platform Participation Agreement covering:
 *     * License to list their deals on EZ-Bevs
 *     * Revenue sharing / subscription revenue model
 *     * Liability allocation for over-service incidents
 *     * Data sharing terms (redemption data, customer counts)
 *   - Venues retain full responsibility for compliance with their liquor license
 *
 * LIQUOR LICENSE RESTRICTIONS:
 *   - Some liquor licenses (especially limited licenses) PROHIBIT discounted alcohol
 *   - Venues must verify with their state ABC that participating in BOGO promotions
 *     is permitted under their license type
 *   - Common restricted license types: limited on-premise, tavern, club licenses
 *   - Safer framing: "complimentary drink with purchase" vs "discounted alcohol"
 *
 * TOAST PARTNER TERMS:
 *   - Review Toast's Platform Developer Agreement before publishing integration
 *   - Toast may have revenue sharing requirements for integrations
 *   - Ensure discount application via API complies with Toast Partner terms
 *   - Reference: https://doc.toasttab.com/partners
 */

// ─── Exported Compliance Constants ───────────────────────────────────────────

/** Minimum age required to use EZ-Bevs (federal US minimum) */
const MIN_AGE = 21;

/** Maximum BOGO deal redemptions per user per calendar day */
const MAX_DAILY_REDEMPTIONS_PER_USER = 2;

/** Start of redemption blackout window (24h format HH:MM) - no redemptions after 2am */
const REDEMPTION_BLACKOUT_START = '02:00';

/** End of redemption blackout window (24h format HH:MM) - deals resume at 6am */
const REDEMPTION_BLACKOUT_END = '06:00';

/**
 * States where additional licensing or extra caution is required.
 * This list is NOT exhaustive. Consult local counsel in each state.
 *   UT = Utah (strict ABC, 3.2% beer laws, advertising restrictions)
 *   KS = Kansas (dry counties exist)
 *   MS = Mississippi (dry counties exist)
 */
const STATES_REQUIRING_ADDITIONAL_LICENSING = ['UT', 'KS', 'MS'];

/**
 * QR token expiration window in minutes.
 * Short window limits abuse (token sharing, resale).
 */
const QR_TOKEN_EXPIRY_MINUTES = 15;

/**
 * How many days to retain anonymized redemption records after account deletion.
 * Kept for fraud detection and aggregate analytics.
 */
const REDEMPTION_RETENTION_DAYS = 90 * 365 / 12; // ~3 years in days

module.exports = {
  MIN_AGE,
  MAX_DAILY_REDEMPTIONS_PER_USER,
  REDEMPTION_BLACKOUT_START,
  REDEMPTION_BLACKOUT_END,
  STATES_REQUIRING_ADDITIONAL_LICENSING,
  QR_TOKEN_EXPIRY_MINUTES,
  REDEMPTION_RETENTION_DAYS,
};
