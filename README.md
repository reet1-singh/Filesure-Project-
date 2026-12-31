# Filesure — company filings, made clear

A static, dependency-free page that turns the sample company filings into a business story. It also accepts another JSON file or pasted JSON. Files are analyzed in the browser and are not uploaded or saved.

## Run locally

From this folder, start a static web server:

```powershell
```

Then open <http://localhost:8000>. The page starts with an empty results area. Choose `filings.json` in the file picker, select another JSON file, or paste JSON and click **Analyze filings** to reveal the results.

The configured public site name is <https://filesure.vercel.app>. After publishing to Vercel, the project name and this URL must match the Vercel project domain.

## Publish free

The folder is a static site and can be published on GitHub Pages, Netlify, or Vercel without a build step:

- **GitHub Pages:** Put these files in a repository, then choose **Settings → Pages → Deploy from a branch** and select the branch and folder containing `index.html`.
- **Netlify / Vercel:** Import the repository and use the project folder as the site root. No build command or output directory is needed.

Keep `filings.json` alongside `index.html` so it is available to select as the included example. Results are never preloaded on page open.

## Data handling

- Converts `rupees`, `lakhs`, and `crores` to rupees for trend comparisons.
- Uses a revised or latest-dated accounts filing for each financial year; earlier submissions remain visible in the timeline.
- Removes exact duplicate records from the analysis and calls out the handling.
- Flags missing accounts years, unsupported or incomplete accounts, sharp revenue changes, and contradictory loan dates without guessing corrections.
- Supports JSON uploads up to 10 MB, pasted JSON, timeline search and filters, and long timelines with progressive display.
