# Eventyra | Interface direction

## Brand and foundations

Use a deep navy canvas for key navigation and a vivid purple primary action. Keep event photography dominant. Use Geist Sans with system fallbacks, tabular numerals for counts and currency, and Lucide icons with visible action labels. Format INR with Indian grouping and present dates with explicit local zone.

| Token | Light | Dark |
|---|---|---|
| Background | #F7F8FC | #090F22 |
| Surface | #FFFFFF | #121B33 |
| Text | #101830 | #F1F4FF |
| Secondary text | #495570 | #B7C2DF |
| Action / label | #6033CE / #FFFFFF | #BCA6FF / #101830 |
| Focus ring | #6941DC | #CBB8FF |
| Divider | #DFE4F0 | #34405F |

Use 4 px spacing increments, 12 px control radius and 18 px card radius. Body 16/24, metadata 14/20, section title 28/36 and hero 40–64 px. Max content width 1248 px. Use 16, 24 and 40 px gutters across phone, tablet and desktop. Respect system theme initially and persist explicit preference without a flash.

## Composition

- Home opens with a single editorial feature, readable gradient and a prominent search field. Follow with category navigation and upcoming events. Avoid empty promotional claims. Explore uses a desktop filter rail or mobile sheet, applied chips and a result count.
- Cards use a reserved 16:9 image area, date, two-line title, venue, starting price or Free, and independent save button. Sold-out status takes priority. Use licensed or approved uploads and a branded fallback.
- Detail pairs a wide banner and schedule with a sticky purchase panel. Mobile uses a bottom action clear of safe areas. Checkout groups attendee inputs by tier and repeats total, deadline and terms near confirmation. Announce meaningful deadline warnings without reading every tick.
- Account emphasizes the next ticket. Ticket view uses a high-contrast QR on white with quiet zone, readable reference and venue instructions. Scanner shows text, icon and timestamp for admitted, repeated and invalid scans. Never assume success offline.
- Management shell uses a collapsible sidebar, page heading, primary action and scoped date controls. Recharts trends include units, exact values, accessible tables and explicit no-data states. Tables keep identifying columns and move secondary fields into mobile details.

## Component acceptance

Build on shadcn/ui primitives with Tailwind semantic tokens. Standardize button, input, combobox, dialog, drawer, toast, badge, skeleton, table, image uploader and confirmation states. Use Motion for 150–220 ms feedback and respect reduced motion. Require visible focus, labelled fields, inline errors plus summary, restored dialog focus, keyboard operation, 44 px touch targets and text equivalents for color. Verify contrast, zoom, 320 px reflow and both themes. Preserve edits on recoverable failures.
