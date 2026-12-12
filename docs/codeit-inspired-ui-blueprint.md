# PartnerAgency Codeit-Inspired UI Blueprint

## Inputs

- Project / brand: PartnerAgency by APPSILON
- Landing type: consultation lead-generation landing page
- Visual mood: APPSILON navy and white with one cobalt-blue conversion accent
- Primary traffic: Meta / Instagram / Facebook mobile ads, plus Google search traffic
- Target and offer: advertisers paying overseas-media spend by card; expose payment-cost leakage, explain eligible rewards, and guide them into an invoice-account diagnosis
- Primary CTA: `무료 광고비 절감 진단`

## Conversion architecture

1. Hero: state the overseas-card payment problem and expose the interactive savings estimate.
2. Cost evidence: show the payment statement and DCC examples before introducing the service.
3. Customer outcomes: turn the three existing verified testimonials into a swipeable result slider.
4. Media support: retain the existing media tabs and slider, but align their segmented-control styling with the page navigation.
5. Transition process: add a four-tab story (`무료 진단 → 조건 확인 → 결제 전환 → 정산·운영`) with one large visual panel at a time.
6. Comparison: keep the card-versus-invoice table visible and outside any collapsed panel.
7. Lead form and FAQ: preserve the progressive form, then resolve objections.

## Interaction contract

- Sticky scroll-spy navigation: `비용 구조 / 고객사 결과 / 지원 매체 / 전환 과정 / 무료 진단 / FAQ`.
- Active navigation updates through `IntersectionObserver`; selecting an item scrolls to its section and centers the active item on mobile.
- Customer slider supports previous / next controls, dots, keyboard focus, touch swipe, and reduced-motion mode.
- Process tabs use WAI-ARIA tab semantics, arrow-key navigation, and a restrained fade/slide transition.
- Existing media catalog tabs and swipe pagination remain operational.
- Critical proof and CTA content stay visible; tabs only fold supporting detail.

## Visual tokens

- Base 60%: `#FFFFFF`
- Surface 30%: `#F5F8FD`
- Accent 10%: `#1652A5` / existing CTA blue
- Ink: `#0B1220`
- Dark proof field: `#0B1029`
- Border: `#CBD8E7`
- Radius: 16–20px cards, 12px controls
- Motion: `cubic-bezier(.16,1,.3,1)`, 240–420ms; disabled under `prefers-reduced-motion`

## Validation gates

- No horizontal page overflow at 320, 375, 390, 430, and 1440px.
- Sticky navigation never covers the target section heading.
- Every tab remains keyboard reachable and accurately exposes `aria-selected` / `aria-controls` state.
- Slider controls, swipe, and dots remain synchronized.
- Existing calculator, media selection, lead form, experiment, and FAQ behavior regressions remain green.
- All CTA and interaction controls retain stable IDs or tracking attributes.
