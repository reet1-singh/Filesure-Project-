# Company story from filings

Turns a company's raw filings (JSON) into a page a business owner can understand quickly. The company and all figures are made up.

**Live page:** <add your link>

## What it shows
- A short summary of revenue and profit
- Revenue and profit for each financial year, with missing years shown as gaps
- A year-by-year timeline with filing IDs
- Problems found in the data and how each was handled

## How it works
Everything is in `index.html`, with no framework or build step.

1. `clean()` checks records, converts units, removes duplicates and notes problems.
2. `sentence()` turns a filing into plain English.
3. `render()` draws the page.

## Run it locally
Run `python -m http.server` in this folder and open http://localhost:8000.
You can also open `index.html` directly and choose `filings.json` with the file picker.

## Decisions about the data
- The FY 2023-24 unit is treated as crores, and marked as our correction.
- Revised FY 2021-22 accounts replace the original.
- Missing figures are not estimated.
- The loan repayment date is flagged, not changed.

## Limitations
- A wrong unit in the first or latest year is not detected.
- The unit correction is an inference and should be checked against the original document.
- The missing annual returns list covers only years that have accounts, so FY 2020-21 is left out.

## AI use
Built with Claude. Chats are in the `ai-chats` folder.
