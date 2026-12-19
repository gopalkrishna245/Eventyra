# Eventyra | Interface direction

## Brand and foundations

Use warm neutral surfaces, a subdued forest-green primary action and clear editorial headings. Keep event photography prominent. Use system sans-serif text, Georgia for editorial headings, tabular numerals for counts and currency, and Lucide icons with visible action labels. Format INR with Indian grouping and present dates with explicit local zone.

| Token | Light | Dark |
|---|---|---|
| Background | #F7F7F3 | #141C18 |
| Surface | #FFFFFF | #202B24 |
| Muted surface | #E9EDE6 | #2D3B30 |
| Text | #202823 | #EEF0E9 |
| Secondary text | #56625B | #BAC6BB |
| Action / label | #315D48 / #FFFFFF | #A9CBB4 / #172B20 |
| Focus ring | #315D48 | #A9CBB4 |
| Divider | #D9DFD6 | #405246 |

Use 4 px spacing increments, 8 px control radius and 12–16 px card radius. Body 16/24, metadata 14/20, section title 28/36 and hero 40–64 px. Use 20–40 px gutters across phone, tablet and desktop. Respect system theme initially and persist explicit preference without a flash.

## Composition

- Home opens with a split editorial feature, unobstructed photograph and a prominent search field. Follow with category navigation and upcoming events. Explore uses a desktop filter rail, responsive stacked filters on mobile and an actual result count.
- Use restrained borders and solid surfaces. Avoid neon UI accents, gradients, glass effects, floating decoration, oversized shadows, decorative animations and fabricated social proof.
- Cards use a reserved 16:9 image area, date, two-line title, venue, starting price or Free, and independent save button. Sold-out status takes priority. Use licensed or approved uploads and a branded fallback.
- Detail pairs a wide banner and schedule with a sticky purchase panel. Mobile uses a bottom action clear of safe areas. Checkout groups attendee inputs by tier and repeats total, deadline and terms near confirmation. Announce meaningful deadline warnings without reading every tick.
- Account emphasizes the next ticket. Ticket view uses a high-contrast QR on white with quiet zone, readable reference and venue instructions. Scanner shows text, icon and timestamp for admitted, repeated and invalid scans. Never assume success offline.
- Management shell uses a collapsible sidebar, page heading, primary action and scoped date controls. Recharts trends include units, exact values, accessible tables and explicit no-data states. Tables keep identifying columns and move secondary fields into mobile details.

## Component acceptance

Build on existing primitives with Tailwind semantic tokens. Standardize button, input, combobox, dialog, drawer, toast, badge, skeleton, table, image uploader and confirmation states. Keep interaction feedback subtle and respect reduced motion. Require visible focus, labelled fields, inline errors plus summary, restored dialog focus, keyboard operation, 44 px touch targets and text equivalents for color. Verify contrast, zoom, 320 px reflow and both themes. Preserve edits on recoverable failures.
