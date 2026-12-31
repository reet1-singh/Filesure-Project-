Companies file forms every year, and the raw list is hard to read. Build a page that turns one made-up company’s filings into a story a business owner understands in a minute. It should:

Show what happened to the company, year by year
Show how revenue and profit changed
Find the problems hidden in the data, and tell the reader how you handled them
Make it work as well on a phone as on a laptop
Download the filings (JSON)
Then put the page online on any free host (GitHub Pages, Vercel, Netlify, …).

How we assess the project. AI steering 35 points, system architecture 20, functionality 20, presentation 15 and design 10. We use automated checks and AI to assess submissions and rank qualified projects for interview slots. Design it as if it were going live on filesure.in tomorrow, for CAs, lawyers and business owners. We will judge:

How clear and pleasant it is to use, the first time, with no instructions
Layout, typography, spacing and colour
How it looks and works on a phone as well as on a laptop
What it shows when the input is empty, wrong, or very long
I am attaching the JSON file. Give me a proper code for this particular problem and make sure that the page works smoothly and is user friendly as well as attractive 
{}filings.json

The planning workflow has opened a Requirements view. Please review and submit it so I can continue building the page.


+128
-0
8:08 PM
•
20m 51s
i need a code for a page that shows the information from the provided json file, is interactive and easy to use.

8:18 PM
I’ll build this as a responsive, data-driven page using the supplied JSON, with clear filing highlights and explicit data-quality notes. I’m checking the starter files and the JSON shape first.

node --version; npm --version; Get-ChildItem -Force | Select-Object Name,Mode
The starter folder is empty, so I’m keeping the implementation dependency-free and deployable as static files. I’m tightening the data checks and long-list rendering before I run it.

app.jsstyles.css
Serve the static page locally completed

Edited
 app.js+10-1
The example now loads in the browser, including the duplicate, revised accounts, unit conversions and filing-date conflict. I’m checking the final states on desktop and phone, including an empty dataset and a long timeline.

app.js
Edited
 app.js+46-21
Search for runtimeErrors":\[\]

The responsive preview and the sample, upload, invalid/empty, and 500-filing cases all pass in-browser. I’m wrapping up the temporary preview server; the files are ready for a static host.

Built the static, dependency-free app in filings-story/. It loads the supplied company data and includes revenue/profit trends, a year-by-year filing timelinewith search and filters, and clear notes about duplicate filings, revisions, mixed units, missing years, sharp revenue changes, and the loan-date conflict. It also supports JSON upload or paste, invalid and empty input states, and long timelines.

Files: index.html · app.js · styles.css · filings.json · README.md

Verified in-browser: sample data and file upload work; empty and invalid JSON are handled; a 500-filing test stayed responsive; the 390px phone layout had no horizontal overflow or JavaScript errors.

I haven’t published a public URL: no hosting account or repository is connected here. The project needs no build step, and the README includes free-host setup instructions.


+2526
-0
8:40 PM
•
22m 4s
remove the "sample loaded. this company and all figures are fictional"

8:44 PM
I’ve removed that sample-success banner while keeping the sample’s illustrative label. I’m refreshing the shared preview so the change is visible there too.

Removed the “Sample loaded…” banner. The sample company and illustrative label still display, and import/error messages are unchanged. Verified in the refreshed preview: the banner is hidden and the company data still loads.

Updated app.js.why is there are break between 2018-19 to 2021-22? If it is an error, fix it.

8:53 PM
Search for missingYearCount|Line breaks mark

It isn’t a chart error: FY 2019–20 is plotted, but the JSON has no accounts filing for FY 2020–21. The line intentionally breaks before FY 2021–22 rather than implying figures for the missing year.

I updated the chart note to name FY 2020–21 explicitly and verified the plotted years and break in the preview. app.js

open the websites

8:50 PM
Filesure is open at http://localhost:8000. The sample data loads, and the banner is gone.

+15
-5
I want to change the website a little. I need the option to enter the json file before the results are show. Do'nt show me the results already, first I need to enter the json file, then show the results.

9:12 PM
I’ll change the startup flow so the page opens on the JSON input form and keeps all results hidden until you submit a file or pasted JSON.

Edited
 app.js+0-1
Done. The page now opens with the JSON file picker and paste form; results stay hidden until a file is selected or pasted JSON is analyzed. Invalid JSON keeps the results hidden and shows an error.

Verified the upload flow and refreshed the browser preview. Updated index.html, app.js, and README.md.


+40
-44



