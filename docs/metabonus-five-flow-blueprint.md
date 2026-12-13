# `/lp/metabonus` five-flow experiment blueprint

## Conversion goal

- Primary: completed consultation lead (`form_submit_success`).
- Secondary: hero and sticky CTA clicks, calculator interaction, form start, each form-step completion, media selection, and scroll depth.
- Control: `/lp/meta` remains byte-for-byte unchanged by this release.
- Variant: `/lp/metabonus` must differ structurally, not only by headline copy or field grouping.

## Five-flow information architecture

1. **Core proposition** — APPSILON identity, Meta partner evidence, the existing approved value proposition, one consultation CTA, and the working savings calculator.
2. **Payment-cost diagnosis** — the two existing card/DCC examples under the semantic `#payment-cost-example` anchor; the legacy `#calculator` anchor remains as a compatibility alias.
3. **Operations and benefits** — selectable media catalog and one payment-method comparison. Decorative media marquees, the hidden 21-logo duplicate inventory, the icon flow, and the 01/02/03 cards are not part of the rendered variant.
4. **Customer evidence** — the approved three testimonial cards and variability disclosure.
5. **Consultation and FAQ** — a two-screen visual form that keeps every current required API field, followed by the six highest-priority FAQ items and one representative email route.
   - Screen 1: primary media, that media's average monthly spend, and industry.
   - Screen 2: company, website/app URL, contact name, company email, and phone.

## Responsive and accessibility contract

- Keep Korean headings free of decorative English kickers.
- Preserve `word-break: keep-all`, 48 px minimum touch targets, and the existing reduced-motion handling.
- Verify 320, 360, 390, 430, and 1440 px without horizontal overflow, clipping, inaccessible hidden content, or console errors.
- The five rendered flow containers expose `data-flow-step="1"` through `data-flow-step="5"` and meaningful `data-section` values.

## Form and backend boundary

- This release regroups the existing required fields into two visual screens and adds a required primary-media selector. The selector maps to the existing `services` array; monthly spend keeps the existing integer 만원 contract.
- It does not persist a partial lead or change `/api/lead`, retention, deletion, notification, or conversion-deduplication behavior.
- Durable intermediate submission remains a separate backend-gated project.

## Experiment integrity

- Preserve the existing `meta_bonus_v1` assignment cookie and assignment event.
- Add explicit flow-view and form-start events without changing lead submission semantics.
- Do not declare a winner by elapsed days alone; calculate the required sample from observed traffic and baseline conversion after deployment.
