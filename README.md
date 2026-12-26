# SayBill

Build only the core feature now, well and with as little rework as possible. No other features yet.

Build a mobile-friendly web app called SayBill for small businesses in the UAE. It makes quotes and invoices from plain words.

CORE
- A text box: "Describe the job". Example: "Painted two rooms for Sara at Blue Cafe, 500 dirhams each, due in 14 days."
- Use Lovable's built-in AI to pull out the client name, line items, quantity, unit price and due date.
- Accept the description in any language or a mix (English, Arabic, Urdu, Hindi). Always write the preview, document and PDF in English. Keep numbers exact.
- Show the result as an editable preview before saving. If a price or client name is missing, ask for it. Never guess.
- Calculate subtotal, 5% VAT and total in code, not with AI. Amounts in AED with two decimals. VAT can be switched off.
- Save as Quote or Invoice with its own number (Q-001, INV-001).
- Download or print as a clean PDF.
- Business settings: business name, address, phone, optional TRN, logo upload and bank details (bank name, account title, account number, IBAN, SWIFT). If a TRN is filled in, title invoices "Tax Invoice".

PDF LAYOUT (A4, white page)
- Top: logo left, large bold "INVOICE" or "QUOTE" right.
- Left under the logo: business address, phone, email.
- Right, label and value rows: Invoice #, Inv. Date, Due Date, Amount (bold). A small gap, then Bill To, Address, Contact, Email.
- "SERVICE DETAILS" heading with two optional lines: Reference and Scope.
- Items table with a yellow header row and thin grey borders: Code, Description, Qty, Rate, Curr., Amount (AED).
- Totals box on the right: Subtotal, VAT, Advance, Total (large, bold). Total = Subtotal + VAT - Advance. Leave VAT and Advance blank when not used.
- "BANK DETAILS" block bottom left, then a thin line and a centred "Thank you for your business."

COLOURS
- Navy #072658: headings, top bar, main buttons (white text).
- Blue #267AB7: links, secondary buttons.
- Orange #E87608: accents.
- Yellow #FEC62B: table header (navy text).
- White background, thin grey borders, dark text.

RULES
- No login. Save data in the browser.
- One column on a phone, big tap targets.
- Made-up sample data only, including made-up bank details.
- If the AI call fails, show a friendly message and let the user fill in the form by hand.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://saybill.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/12350df0-8b4c-4bcd-8930-31fa8742fe9f).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
