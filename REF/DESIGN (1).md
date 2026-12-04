# DESIGN.md — Premium Immersive Handcrafted E-commerce

> **Project design blueprint**  
> **Reference:** User-provided `MODEL.mp4` (Orizon immersive luxury fashion-store concept)  
> **Adapted brand direction:** Premium handcrafted wooden toys and Indian craft  
> **Working brand name:** Little Wonders (provisional; replace if the brand name changes)  
> **Document status:** Design specification; no implementation code  
> **Measurement note:** Values marked **ESTIMATE** are visual approximations from the video, not measured source values.

---

## 0. How to interpret this document

This document separates three kinds of information:

- **Observed:** directly visible in the uploaded video.
- **Estimated:** a reasonable design value inferred from the visual appearance; not an exact measurement.
- **Recommended:** a deliberate adaptation or improvement for the target e-commerce brand.

The uploaded video is a short concept demonstration, not a complete responsive website specification. It shows an immersive boutique scene, category navigation, overlapping product cards, a selected-product presentation and a floating action toolbar. It does not show a complete checkout journey, mobile layout, keyboard behavior or confirmed implementation details.

Do not represent inferred interactions as verified source behavior.

## 1. Design philosophy and visual direction

### 1.1 Core concept

Create an **immersive handcrafted boutique**: a digital shopping space that feels like entering a beautifully curated wooden craft gallery.

The design combines:

1. The immersive, warm, architectural atmosphere of the reference.
2. The floating translucent interface cards and pill-shaped navigation.
3. Authentic product photography and tactile material storytelling.
4. A clearer, more accessible shopping experience suitable for families and gift buyers.

The store must feel premium and memorable without sacrificing product discovery, readability, trust or checkout usability.

### 1.2 Visual character

- Warm, rich, natural and editorial.
- Premium rather than flashy.
- Crafted rather than mass-produced.
- Playful through product color and imagery, not through childish interface decoration.
- Modern Indian heritage expressed subtly through materials, craft stories and product details.

### 1.3 Preserve, adapt and improve

| Reference characteristic | Decision | Target-store treatment |
|---|---|---|
| Dark walnut boutique interior | Preserve and adapt | Use as a hero environment and selected storytelling backgrounds |
| Warm architectural lighting | Preserve | Soft amber light around wood textures and product displays |
| Floating translucent cards | Preserve | Use for categories, featured collections and selected product information |
| Rounded pill navigation | Preserve | Use compact, readable navigation pills |
| Fashion editorial imagery | Adapt | Replace with real wooden toys, dolls and educational products |
| Isolated selected dress | Adapt | Show a hero toy or doll as a large, clear product showcase |
| Overlapping product cards | Use selectively | Keep overlap subtle; never obscure prices or purchase controls |
| Very dark overall environment | Improve | Alternate dark immersive scenes with light shopping sections |
| Tiny low-contrast text over imagery | Improve | Use solid or sufficiently opaque text surfaces and accessible contrast |
| Unshown mobile behavior | Define | Provide a simplified, touch-first mobile shopping experience |

### 1.4 Brand experience principles

- **Craft first:** products and their handmade character remain the focus.
- **Clarity first:** users should always understand what they are viewing and how to buy it.
- **Tactile visual language:** wood grain, warm light, natural surfaces and carefully controlled depth.
- **Quiet motion:** animations should support orientation and feedback, not distract.
- **Trust:** show materials, dimensions, age suitability where supplied, care information, shipping and returns clearly.

## 2. Complete color palette

All HEX values below are **RECOMMENDED STARTING TOKENS**, estimated and selected to translate the reference's walnut, amber lighting and neutral glass surfaces into a handcrafted brand. They are not extracted pixel values from the video.

### 2.1 Brand and surface colors

| Token | HEX | Intended use |
|---|---|---|
| Walnut 950 | `#211713` | Deep hero background, footer, dark immersive scenes |
| Walnut 900 | `#302019` | Dark panels and navigation backdrop |
| Walnut 800 | `#493024` | Wood-toned sections and secondary dark surfaces |
| Walnut 700 | `#654632` | Warm wood accents |
| Walnut 500 | `#9A7050` | Secondary brand accent |
| Amber 500 | `#C58A4A` | Small highlights and selected details |
| Cream 50 | `#FBF8F2` | Main light page background |
| Cream 100 | `#F3EDE2` | Alternate section background |
| Sand 200 | `#E5D8C6` | Borders and neutral card surfaces |
| Stone 500 | `#8B8176` | Secondary text on light surfaces |
| Ink 900 | `#28231F` | Main text on light surfaces |
| White | `#FFFFFF` | Clean product surfaces and text on dark backgrounds |

### 2.2 Product accent colors

Use product colors as accents rather than allowing them to compete with the brand palette.

| Token | HEX | Use |
|---|---|---|
| Leaf Green | `#557A50` | Natural/product highlight |
| Terracotta | `#B96343` | Craft storytelling accent |
| Marigold | `#D7A33F` | Small highlight |
| Indigo | `#465B78` | Occasional category accent |

### 2.3 Semantic colors

| Purpose | HEX | Use |
|---|---|---|
| Success | `#39734D` | Added-to-cart confirmation, successful form state |
| Warning | `#A66A24` | Stock or delivery warning |
| Error | `#B34436` | Validation and destructive-action errors |
| Information | `#426783` | Neutral informational messages |

### 2.4 Contrast and usage rules

- Main body text on Cream 50: use Ink 900.
- Secondary text on Cream 50: use a sufficiently dark neutral; do not use Sand 200.
- Text on Walnut 950: use White or Cream 50.
- Do not place small text directly over detailed wood photography without a dark/light scrim.
- Amber and Marigold are accents, not body-text colors.
- Meet WCAG 2.2 AA contrast targets: 4.5:1 for normal text and 3:1 for large text and meaningful UI graphics.

### 2.5 Background treatments

Recommended treatments:

- Light shopping canvas: Cream 50.
- Alternate editorial section: Cream 100.
- Immersive hero: Walnut 950 with a photographic wood environment.
- Dark feature panel: Walnut 900 with subtle warm lighting.
- Glass cards: translucent warm-white or charcoal surfaces with a visible border and adequate opacity.

Avoid applying gradients to every section. Use them only to support lighting, depth or text legibility.

## 3. Typography system

The exact typeface in the reference cannot be confirmed from the video. The source appears editorial and restrained, with a refined serif-like display treatment and small interface labels.

### 3.1 Recommended type pairing

- **Display and editorial headings:** `Playfair Display` or `Cormorant Garamond`.
- **Interface, body and product details:** `Inter` or `DM Sans`.

Preferred starting pair: **Playfair Display + Inter**.

Use a maximum of two font families, with system fallbacks. Confirm font licensing and loading performance before launch.

### 3.2 Type scale

Values are **ESTIMATES / RECOMMENDED CSS DESIGN TOKENS**.

| Style | Desktop | Mobile | Weight | Line height |
|---|---:|---:|---:|---:|
| Display XL | 64 px | 40 px | 500 | 1.05 |
| Display L | 52 px | 36 px | 500 | 1.08 |
| H1 | 44 px | 32 px | 600 | 1.15 |
| H2 | 34 px | 28 px | 600 | 1.2 |
| H3 | 24 px | 22 px | 600 | 1.25 |
| H4 | 20 px | 18 px | 600 | 1.3 |
| Body large | 18 px | 17 px | 400 | 1.6 |
| Body | 16 px | 16 px | 400 | 1.55 |
| Small | 14 px | 14 px | 400 | 1.45 |
| Eyebrow / label | 12 px | 12 px | 600 | 1.3 |
| Price | 18 px | 17 px | 600 | 1.3 |

### 3.3 Typography rules

- Use display serif for emotional brand headlines and editorial storytelling.
- Use sans-serif for navigation, filters, product names, prices, forms and buttons.
- Avoid all-caps for long labels; use sparingly for short category eyebrows.
- Keep paragraph measure around 45–75 characters where practical.
- Do not reduce mobile body text below 14 px for essential content.
- Prices and product dimensions must remain easy to scan.

## 4. Spacing, grid and layout system

All measurements are **ESTIMATES / RECOMMENDED TOKENS**, not source measurements.

### 4.1 Spacing scale

Use a consistent 4 px base scale:

`4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 120`

Recommended usage:
- Tight icon-to-label gap: 8 px.
- Form field internal spacing: 12–16 px.
- Card content padding: 20–24 px.
- Section vertical padding: 72–96 px desktop; 48–64 px mobile.
- Hero content-to-edge spacing: 48–80 px desktop; 20–24 px mobile.

### 4.2 Grid

- Desktop content max-width: **ESTIMATE 1440 px**.
- Wide hero may use full viewport width.
- Main content horizontal padding: **ESTIMATE 5–6vw**, capped around 80 px.
- Desktop product grid: 4 columns on wide screens; 3 on medium desktop.
- Tablet product grid: 2–3 columns depending on available width.
- Mobile product grid: 2 columns where cards remain legible; use 1 column for oversized editorial product features.
- Grid gap: **ESTIMATE 20–28 px desktop**, 12–16 px mobile.

### 4.3 Alignment

- Use a consistent page container for all light shopping sections.
- Align section headings, grids and editorial text to the same container edges.
- Hero composition may be intentionally asymmetric.
- Keep floating cards within safe viewport bounds.
- Do not allow decorative overlap to hide content or create accidental horizontal scrolling.

## 5. Page structure and section layouts

The reference shows a concept storefront rather than every required commerce page. The following is the **recommended complete site architecture**.

### 5.1 Homepage

1. **Announcement strip**
   - One concise offer, shipping or service message.
   - Cream or Walnut background with high-contrast text.
   - Dismissible only if useful; preserve enough space on mobile.

2. **Primary navigation**
   - Brand mark and name.
   - Shop, categories, Our Story and Contact.
   - Search, account and cart actions.
   - Desktop floating/pill treatment may sit over the hero; on scroll it should become a stable readable header.

3. **Immersive hero**
   - Walnut boutique-inspired environment, real craft studio or carefully produced 3D environment.
   - Editorial headline about handmade play and thoughtful craftsmanship.
   - One primary CTA: “Explore the collection”.
   - Secondary CTA: “Our craft story”.
   - Ensure the hero remains understandable if its background image or motion is unavailable.

4. **Floating category navigation**
   - Wooden dolls, educational toys, puzzles, pretend play and gifts.
   - Use translucent cards or warm solid cards.
   - Each category has an image, short title and clear link.

5. **Featured collection**
   - Selected products displayed in clean cards.
   - Product image, name, price and quick action.
   - Do not use overlapping cards in the core product grid.

6. **Craft story**
   - Explain the craft tradition, materials and making process using verified brand information.
   - Use documentary photography rather than generic stock imagery.
   - Do not claim certifications, safety testing or geographic origin unless verified.

7. **Product spotlight**
   - One hero product shown large and isolated.
   - Supporting details: materials, dimensions, age guidance and care instructions when available.
   - CTA to view product.

8. **Why shop with us**
   - Only substantiated benefits such as handmade, gift-ready, locally sourced or responsibly packaged when true.

9. **Reviews and customer stories**
   - Use genuine, permissioned customer feedback.
   - Do not fabricate ratings or testimonials.

10. **Newsletter / updates**
    - Clear value proposition and privacy notice.

11. **Footer**
    - Shop links, support, contact, policies, social links if active and payment/delivery information.

### 5.2 Collection / category page

- Page title and short category introduction.
- Breadcrumbs.
- Product count where available.
- Sort control.
- Filters appropriate to actual catalog data: category, price, age range, material, availability or gift type.
- Product grid.
- Clear empty state and reset-filters action.
- Mobile filters open in a full-height drawer or accessible bottom sheet.

### 5.3 Product detail page

- Large image gallery with thumbnails.
- Product name and price.
- Availability status.
- Variant or quantity selection only when applicable.
- Add to Cart as the dominant action.
- Wishlist as a secondary action.
- Product description and verified details.
- Dimensions, materials, care and age guidance where supplied.
- Shipping, returns and delivery information.
- Related products.
- On mobile, consider a sticky purchase bar that does not cover content or system controls.

### 5.4 Cart and checkout

The reference video does not show checkout. Use a conventional, low-friction and accessible checkout rather than an immersive 3D experiment.

- Clearly list item, selected variant, quantity, price and subtotal.
- Allow quantity update and removal.
- Show shipping, taxes and total transparently.
- Avoid surprise fees.
- Use clear validation and error recovery.
- Provide guest checkout if supported by the commerce platform.
- Keep payment and personal-data forms simple and secure.

### 5.5 Supporting pages

- About / Our Craft.
- Contact and support.
- FAQ.
- Shipping and delivery.
- Returns and refunds.
- Privacy policy.
- Terms and conditions.
- Order tracking, if supported.

## 6. Navigation and header design

### 6.1 Desktop header

**Observed in reference:** compact rounded/pill navigation elements float over the immersive scene.

**Recommended adaptation:**

- Transparent or dark translucent header over the hero.
- Brand logo on the left.
- Primary links centered or grouped after the logo.
- Search, account and cart on the right.
- Use a restrained pill treatment for category links.
- On scroll, transition to a stable cream or Walnut 950 header with adequate contrast.

### 6.2 Navigation content

Suggested primary links:
- Shop
- Wooden Toys
- Dolls
- Learning & Puzzles
- Our Story

Utility actions:
- Search
- Account
- Wishlist (if implemented)
- Cart

### 6.3 Menus

- Use a clear dropdown or mega-menu for categories only when the catalog needs it.
- Support keyboard focus and Escape to close.
- Do not rely on hover alone; touch and keyboard users must be able to open menus.
- Show visible active and focus states.
- On mobile, use a compact menu drawer with a clear close control.

## 7. Product cards and product display system

### 7.1 Standard product card

- Product image on a clean Cream 100 or neutral background.
- Consistent image frame and crop within each collection.
- Product title and price below image.
- Optional small category or availability label.
- Wishlist control only if the feature exists.
- Quick-add only when variants and product requirements make it safe.
- Entire card may link to the product page, but nested controls must remain independently operable.

### 7.2 Image ratios

Recommended ratios (not measured from reference):
- Product listing: 1:1 or 4:5; select one primary standard and use consistently.
- Editorial feature: 4:5 or 3:2.
- Hero: 16:9 or wider desktop composition; use art-directed mobile crop.
- Product detail main image: 4:5 or 1:1 depending on product shape.

Show the full toy where shape and craftsmanship matter. Avoid cropping distinctive features.

### 7.3 Floating feature cards

Adapt the reference's overlapping floating product cards for:
- Featured collections.
- Seasonal selection.
- Curated gift edits.
- A small number of hero products.

Rules:
- Use modest overlap.
- Keep the main product and CTA unobstructed.
- Ensure text remains readable against the card surface.
- On mobile, transform overlapping compositions into a horizontal carousel or vertically stacked cards.

### 7.4 Product viewer

A selected product can be presented in a larger immersive viewer.

Recommended controls:
- Close/back.
- Favourite, if supported.
- Share, if supported.
- Zoom.
- Image thumbnails or alternate views.

A true 3D model or rotation control is optional and must only appear if an actual 3D asset and interaction are implemented. Do not show fake controls.

## 8. Buttons, badges, icons and UI components

### 8.1 Buttons

Primary:
- Walnut 900 background, Cream 50 text.
- On light sections, high-contrast dark button.
- Clear verb-led labels: “Shop toys”, “Add to cart”, “Explore collection”.

Secondary:
- Transparent or Cream 50 background.
- Walnut border and text.

Tertiary:
- Text button with visible hover, focus and active states.

Recommended sizing:
- Standard height: **ESTIMATE 48 px**.
- Compact height: **ESTIMATE 40 px**.
- Touch target: at least 44 × 44 CSS px where practical.
- Horizontal padding: **ESTIMATE 20–24 px**.
- Radius: **ESTIMATE 999 px** for pill buttons or 12 px for standard controls.

### 8.2 Badges

Use sparingly:
- New.
- Bestseller (only if supported by sales data).
- Limited stock (only if inventory is accurate).
- Sale (only when a genuine sale price exists).

Do not use decorative badges to make every product appear special.

### 8.3 Icons

- Use one consistent line-icon family.
- Prefer simple, recognizable icons for search, account, cart, menu, close, favourite, filter and share.
- Pair ambiguous icons with accessible labels or tooltips.
- Do not mix filled, outlined and hand-drawn icon styles without a clear system.

### 8.4 Surfaces and radii

Recommended radii:
- Small control: **ESTIMATE 8 px**.
- Product card: **ESTIMATE 16 px**.
- Floating glass card: **ESTIMATE 18–24 px**.
- Pill: fully rounded.

Borders should be subtle but visible where needed. Avoid relying on shadow alone to communicate boundaries.

## 9. Backgrounds, gradients, shadows, glass effects and depth

### 9.1 Reference treatment

**Observed:** dark wood environment, warm highlights, layered translucent-looking cards and depth between foreground UI and background architecture.

**Not measurable from the video:** exact blur radius, opacity, shadow spread, light position and rendering technology.

### 9.2 Recommended glass-card treatment

Use a restrained frosted-glass appearance:
- Warm-white translucent surface on dark photography.
- Dark translucent surface only when text contrast remains strong.
- Subtle light border.
- Background blur as progressive enhancement.
- Solid fallback for browsers or devices where blur is unsupported or expensive.

Suggested starting estimates:
- Light glass opacity: 78–88%.
- Dark glass opacity: 65–78%.
- Blur: 12–20 px.
- Border: 1 px translucent white or warm neutral.
- Shadow: broad, soft and low contrast.

These are design starting points, not values recovered from the source.

### 9.3 Depth hierarchy

1. Background environment / photography.
2. Main page content.
3. Elevated category or product cards.
4. Modal, drawer or product viewer.
5. Focused control / active state.

Use depth consistently. Avoid excessive glow, neon outlines and multiple competing shadow layers.

### 9.4 Performance and legibility

- Do not blur large full-screen layers continuously on low-powered mobile devices.
- Provide opaque fallback surfaces.
- Do not put essential text over visually busy areas.
- Use overlays or scrims to preserve contrast.

## 10. Animation and interaction specifications

The video demonstrates changing interface compositions, but does not establish exact animation timing or whether interactions are driven by pointer, scroll, touch or scripted playback. The following are **recommended behaviors**, not verified source behavior.

### 10.1 Motion principles

- Smooth, purposeful and restrained.
- Motion should clarify hierarchy, state or feedback.
- Keep essential content visible without waiting for animation.
- Respect `prefers-reduced-motion`.
- Avoid forced scroll hijacking and motion that blocks shopping.

### 10.2 Recommended motion tokens

All values are estimates:
- Fast control feedback: 120–180 ms.
- Standard hover / card transition: 180–260 ms.
- Panel or drawer transition: 240–360 ms.
- Editorial entrance: 400–650 ms.
- Easing: standard ease-out for entrances; ease-in-out for state changes.

### 10.3 Interaction inventory

| Element | Recommended behavior |
|---|---|
| Navigation pill | Subtle surface/contrast change on hover and focus |
| Category card | Small lift and image scale; no layout shift |
| Product card | Image swap only if alternate image exists; subtle elevation |
| Add to Cart | Immediate confirmation and cart count update |
| Wishlist | Toggle state with accessible announced feedback |
| Product gallery | Select image; zoom available without trapping focus |
| Product viewer | Close, zoom and gallery controls; 3D only if supported |
| Filter drawer | Opens, applies filters and announces result changes |
| Cart drawer | Shows items, quantities and subtotal; accessible close |
| Menu drawer | Keyboard/touch operable and focus managed |

### 10.4 Motion fallback

- With reduced motion enabled, remove parallax and large travel animations.
- Replace animated entrances with immediate visibility or short opacity transitions.
- Never hide the only purchase CTA until an animation completes.
- Ensure functionality does not depend on hover.

## 11. Responsive design rules and breakpoints

The uploaded video does not show responsive states. All breakpoints below are **RECOMMENDED implementation targets**, not observations.

| Target | Width |
|---|---:|
| Small mobile | 320–374 px |
| Standard mobile | 375–767 px |
| Tablet | 768–1023 px |
| Desktop | 1024–1439 px |
| Wide desktop | 1440 px and above |

Use content-driven breakpoints where layout needs them; these values are starting points, not rigid device categories.

### 11.1 Desktop

- Immersive hero with layered environment and floating cards.
- Full navigation.
- Four-column product grid on wide screens.
- Hover enhancements only as supplementary feedback.
- Keep content within a readable maximum width.

### 11.2 Tablet

- Reduce floating-card count and overlap.
- Use two- or three-column product grid.
- Keep navigation compact; switch to menu drawer when space becomes constrained.
- Avoid small text over image backgrounds.

### 11.3 Mobile

- Replace the desktop immersive composition with a simpler art-directed hero image or lightweight scene.
- Use a single-column hero with clear heading and CTA.
- Use two-column product grid only when product cards remain legible; otherwise one column.
- Convert floating overlapping category cards into a swipeable row or stacked cards.
- Use touch-friendly controls and visible labels.
- Use a menu drawer and accessible filter sheet.
- Keep cart and purchase actions easy to reach.
- Prevent horizontal page overflow.
- Avoid hover-only interactions and expensive continuous 3D scenes.

### 11.4 Mobile performance

- Use appropriately sized responsive images.
- Prefer static or short-loop hero media over a heavy real-time 3D environment.
- Lazy-load below-the-fold images.
- Avoid loading 3D assets until the user requests the viewer.
- Keep layout stable while images load by reserving image dimensions.

## 12. Mobile-specific UI/UX behavior

1. Announcement strip should be concise and not consume excessive vertical space.
2. Header should remain compact and expose menu, search and cart.
3. Search should be easy to open and dismiss.
4. Category navigation should support swipe and clear focus states.
5. Product cards should show price and product name without hover.
6. Filters should open in a drawer or bottom sheet with Apply and Reset actions.
7. Product gallery should support touch swipe and accessible controls.
8. Add-to-cart feedback should be clear without relying only on animation.
9. Sticky purchase controls must not obscure product details, consent notices or browser controls.
10. Forms should use appropriate mobile input types and clear validation.

## 13. Image and asset guidelines

### 13.1 Photography direction

- Use authentic photographs of the actual products.
- Show craftsmanship, finish, grain, color and scale.
- Prefer soft natural light with warm, realistic shadows.
- Use neutral cream, warm wood or simple lifestyle environments.
- Include close-ups of details and at least one scale/context image where useful.
- Keep color representation accurate; avoid filters that alter the product's actual appearance.

### 13.2 Asset list

Recommended assets to prepare:
- Brand logo and favicon.
- Hero environment image or lightweight 3D scene.
- Category images.
- Product listing images.
- Product detail gallery images.
- Craft process photographs.
- Lifestyle photographs.
- Icons and decorative patterns, if used.
- Optional 3D models for selected products.

### 13.3 Asset quality and formats

- Use modern image formats such as AVIF or WebP with fallbacks where required.
- Supply responsive image sizes.
- Use transparent PNG or SVG only where transparency/vector quality is needed.
- Use SVG for simple brand marks and icons where appropriate.
- Compress assets and avoid oversized source images.
- Provide meaningful alt text for informative images; use empty alt text for purely decorative imagery.

### 13.4 3D asset policy

A 3D viewer is an optional premium enhancement, not a requirement for every product.
- Only use models that accurately represent the real item.
- Provide a static image fallback.
- Include keyboard-accessible controls and a non-3D product information alternative.
- Defer loading until needed.
- Do not invent product geometry or imply a model is an exact representation when it is not.

## 14. Component design specifications

This section defines reusable visual component roles; it does not prescribe implementation code.

| Component | Visual specification | Required states |
|---|---|---|
| Announcement bar | Compact, high contrast, simple text | Default, dismissed if applicable |
| Site header | Logo, primary nav and utility actions | Default, scrolled, mobile open |
| Navigation pill | Rounded, restrained surface | Default, hover, focus, active |
| Hero scene | Warm immersive environment, readable text and CTA | Loaded, fallback |
| Category card | Image, title, subtle elevation | Default, hover, focus |
| Product card | Image, name, price, optional badge | Default, hover, unavailable |
| Product gallery | Main image and thumbnails | Selected, zoom, loading |
| Product viewer | Focused product and action toolbar | Open, closed, zoomed |
| Primary button | Strong contrast and clear verb | Default, hover, focus, disabled, loading |
| Secondary button | Outlined or light surface | Default, hover, focus, disabled |
| Filter control | Clear label and selected state | Closed, open, applied |
| Drawer / modal | Clear title, close control and managed focus | Open, closed |
| Cart item | Image, product details, quantity and price | Default, updating, error |
| Toast / feedback | Concise status message | Success, error, info |
| Footer | Structured support and policy links | Default |

All components need loading, empty, error and disabled states where relevant.

## 15. Accessibility and usability guidelines

Target WCAG 2.2 AA.

- Semantic page landmarks and heading hierarchy.
- Full keyboard access to navigation, filters, galleries, drawers and dialogs.
- Visible focus indicators with sufficient contrast.
- Minimum 4.5:1 contrast for normal text and 3:1 for large text and meaningful UI graphics.
- Touch targets at least 24 × 24 CSS px under WCAG 2.2 AA, with a preferred practical target of 44 × 44 px for primary touch controls.
- Do not communicate availability, errors or selection by color alone.
- Provide labels for all form controls.
- Announce cart updates and validation feedback to assistive technology.
- Manage focus when opening and closing dialogs or drawers.
- Support Escape to close dismissible overlays.
- Respect reduced-motion preferences.
- Use descriptive links and buttons; avoid ambiguous “Click here”.
- Ensure product images have useful alt text.
- Provide text alternatives for meaningful 3D or animated content.
- Keep essential product information available without animation or hover.
- Ensure sticky controls do not obscure focused elements.

## 16. Frontend implementation recommendations

These are architecture recommendations for the later build phase, not coding instructions or generated source code.

### 16.1 Design tokens

Maintain a single source of truth for:
- Brand and semantic colors.
- Typography families and type scale.
- Spacing.
- Layout widths and grid gaps.
- Radii and borders.
- Elevation and shadow levels.
- Motion durations and easing.
- Breakpoints.

Avoid one-off values unless a documented exception is necessary.

### 16.2 Component architecture

Organize the future UI into reusable groups:
- Global shell: announcement, header, navigation, footer.
- Commerce: product card, product grid, filters, gallery, cart and checkout.
- Editorial: hero, category showcase, craft story and testimonials.
- Feedback: toast, alert, empty state, loading and error state.
- Overlays: menu drawer, filter drawer, cart drawer and product viewer.

### 16.3 Rendering and performance

- Prefer server-rendered or statically generated content where the chosen platform supports it.
- Keep interactive client-side behavior limited to components that need it.
- Optimize images and font loading.
- Avoid unnecessary animation libraries or 3D dependencies.
- Load 3D scenes and heavy media on demand.
- Avoid layout shifts by reserving media dimensions.
- Test on lower-powered mobile devices and slower networks.

### 16.4 Commerce integrity

- Product price, stock, variants, cart totals and order state must come from the commerce data layer, not decorative UI assumptions.
- Validate cart and checkout values on the server.
- Never treat a front-end success animation as proof that an order or payment succeeded.
- Use a trusted payment provider and secure handling of personal data.

### 16.5 Design fidelity

The reference is a visual direction, not a pixel-perfect specification. Preserve its atmosphere and interaction language while adapting hierarchy and usability to the actual catalog and brand.

## 17. Design quality checklist

### Visual identity
- [ ] The store feels like a coherent handcrafted premium brand.
- [ ] Walnut, cream and warm accents are used consistently.
- [ ] Typography hierarchy is clear.
- [ ] Product imagery feels authentic and consistent.
- [ ] Glass surfaces are restrained and readable.

### Layout
- [ ] Header and content align consistently.
- [ ] Hero has one clear primary action.
- [ ] Product grids are consistent.
- [ ] Floating elements do not obscure information.
- [ ] Section spacing feels intentional.

### Commerce UX
- [ ] Categories are easy to discover.
- [ ] Product names and prices are easy to scan.
- [ ] Product detail information is complete and truthful.
- [ ] Add-to-cart feedback is clear.
- [ ] Cart totals and checkout costs are transparent.

### Interaction
- [ ] Hover is not the only way to access an action.
- [ ] Focus and active states are visible.
- [ ] Drawers and dialogs are keyboard accessible.
- [ ] Reduced motion is supported.
- [ ] No decorative control pretends to perform a function.

### Responsive
- [ ] No horizontal overflow at 320 px.
- [ ] Mobile navigation works with touch and keyboard.
- [ ] Product cards remain readable.
- [ ] Floating cards become mobile-friendly layouts.
- [ ] Images are correctly art-directed and sized.

### Accessibility and performance
- [ ] WCAG 2.2 AA contrast is checked.
- [ ] Meaningful images have alt text.
- [ ] Focus is managed in overlays.
- [ ] Images and fonts are optimized.
- [ ] Heavy 3D is optional and deferred.
- [ ] Loading, empty and error states are designed.

## 18. Implementation priorities

### Priority 1 — Essential foundation
- Brand identity and design tokens.
- Responsive site shell and navigation.
- Homepage structure.
- Category and product listing pages.
- Product detail page.
- Cart and checkout usability.
- Accessible controls and responsive behavior.

### Priority 2 — Reference character
- Immersive hero photography or lightweight environment.
- Floating category cards.
- Warm architectural lighting and wood textures.
- Refined typography and editorial storytelling.
- Subtle hover and scroll transitions.

### Priority 3 — Premium enhancements
- Selected-product immersive viewer.
- Optional 3D product models.
- Carefully designed parallax or depth effects.
- Additional curated collection experiences.
- Advanced product imagery interactions.

Do not let Priority 3 delay a reliable, accessible shopping experience.

---

## Final design direction

**Working direction: “The Immersive Craft Boutique.”**

A warm walnut-and-cream digital craft gallery with editorial typography, floating translucent category cards, authentic handcrafted product photography and a clean, dependable shopping journey.

The design should retain the strongest visual character of the Orizon reference—immersive depth, warm lighting, floating interface elements and focused product presentation—while improving readability, accessibility, mobile behavior and commerce clarity.

**Non-negotiable rule:** the products and the craft story must remain the heroes. Immersive effects are there to make the experience memorable, never to make shopping harder.

**Source limitation:** This specification is based on the uploaded short video. Exact source CSS values, font files, responsive breakpoints, animation implementation, checkout behavior and underlying 3D technology were not available for inspection. All such values in this document are explicitly recommendations or estimates.
