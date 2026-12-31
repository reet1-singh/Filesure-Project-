const MAX_FILE_BYTES = 10 * 1024 * 1024;
const PAGE_SIZE = 30;
const UNIT_MULTIPLIERS = {
  rupees: 1,
  lakhs: 100_000,
  crores: 10_000_000,
};
const COLORS = {
  green: "#347f60",
  red: "#b3574f",
  grid: "#edf0eb",
  text: "#89938e",
};

const elements = {
  status: document.querySelector("#app-status"),
  results: document.querySelector("#results"),
  companyName: document.querySelector("#company-name"),
  companyMeta: document.querySelector("#company-meta"),
  monogram: document.querySelector("#company-monogram"),
  fictionalBadge: document.querySelector("#fictional-badge"),
  metrics: document.querySelector("#metrics-grid"),
  storyLede: document.querySelector("#story-lede"),
  insights: document.querySelector("#insight-grid"),
  chart: document.querySelector("#trend-chart"),
  chartWrap: document.querySelector("#chart-wrap"),
  chartLabel: document.querySelector("#chart-metric-label"),
  chartFootnote: document.querySelector("#chart-footnote"),
  timeline: document.querySelector("#timeline"),
  timelineCount: document.querySelector("#timeline-count"),
  showMore: document.querySelector("#show-more"),
  qualityCount: document.querySelector("#quality-count"),
  qualityList: document.querySelector("#quality-list"),
  timelineSearch: document.querySelector("#timeline-search"),
  importPanel: document.querySelector("#import-panel"),
  fileInput: document.querySelector("#file-input"),
  jsonInput: document.querySelector("#json-input"),
};

let currentModel = null;
let activeMetric = "revenue";
let activeFilter = "all";
let visibleCount = PAGE_SIZE;
let searchTerm = "";

const escapeHTML = (value) =>
  String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });

function formatNumber(value, maximumFractionDigits = 1) {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits,
    minimumFractionDigits: 0,
  }).format(value);
}

function formatINR(value, compact = true) {
  if (!Number.isFinite(value)) return "Not available";
  const absolute = Math.abs(value);
  let amount = absolute;
  const sign = value < 0 ? "−" : "";
  let suffix = "";
  if (compact && absolute >= 10_000_000) {
    amount = absolute / 10_000_000;
    suffix = " cr";
  } else if (compact && absolute >= 100_000) {
    amount = absolute / 100_000;
    suffix = " lakh";
  }
  return `${sign}₹${formatNumber(amount)}${suffix}`;
}

function formatPercent(value) {
  if (!Number.isFinite(value)) return "—";
  const rounded = Math.round(value * 10) / 10;
  return `${rounded > 0 ? "+" : ""}${formatNumber(rounded)}%`;
}

function formatDate(raw) {
  const date = parseDate(raw);
  if (!date) return raw ? `Date provided: ${String(raw)}` : "Date not available";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function parseDate(raw) {
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  const value = String(raw).trim();
  let year;
  let month;
  let day;
  let match = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (match) {
    [, year, month, day] = match;
  } else {
    match = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (match) [, day, month, year] = match;
  }
  if (!match) return null;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (
    date.getUTCFullYear() !== Number(year) ||
    date.getUTCMonth() !== Number(month) - 1 ||
    date.getUTCDate() !== Number(day)
  ) {
    return null;
  }
  return date;
}

function fiscalStartYear(label) {
  const match = typeof label === "string" && label.match(/^(\d{4})-(\d{2}|\d{4})$/);
  if (!match) return null;
  const start = Number(match[1]);
  const endSuffix = match[2];
  let end = Number(endSuffix);
  if (endSuffix.length === 2) {
    end = Math.floor(start / 100) * 100 + end;
    if (end <= start) end += 100;
  }
  return end === start + 1 ? start : null;
}

function fileYear(filing) {
  return parseDate(filing.filed)?.getUTCFullYear() ?? null;
}

function stableValue(value) {
  if (Array.isArray(value)) return `[${value.map(stableValue).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableValue(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseDataset(raw) {
  const issues = [];
  if (!isObject(raw)) {
    throw new Error("The JSON must be an object with a company name and a filings array.");
  }
  if (!Array.isArray(raw.filings)) {
    throw new Error('We couldn’t find a "filings" list. Check that the JSON has a filings array.');
  }

  const company = typeof raw.company === "string" && raw.company.trim()
    ? raw.company.trim()
    : "Company name not provided";
  if (company === "Company name not provided") {
    issues.push({
      severity: "notice",
      title: "Company name is missing",
      text: "We used a placeholder title. Add a company name to the JSON if you want it shown here.",
    });
  }
  if (raw.filings.length === 0) {
    issues.push({
      severity: "notice",
      title: "No filings in this file",
      text: "The JSON is valid, but the filings array is empty. Add records to build a company timeline.",
    });
  }

  let malformedCount = 0;
  const records = [];
  for (const [index, item] of raw.filings.entries()) {
    if (!isObject(item) || typeof item.form !== "string" || !item.form.trim()) {
      malformedCount += 1;
      continue;
    }
    const normalizedDate = parseDate(item.filed)?.toISOString().slice(0, 10) ?? "";
    const canonicalItem = { ...item, filed: normalizedDate || item.filed };
    const duplicateKey = `${item.id ?? ""}|${item.form.trim().toLowerCase()}|${item.financial_year ?? ""}|${normalizedDate}|${stableValue(canonicalItem)}`;
    records.push({
      ...item,
      _index: index,
      _normalizedDate: normalizedDate,
      _date: parseDate(item.filed),
      _duplicateKey: duplicateKey,
      _unit: typeof item.unit === "string" ? item.unit.trim().toLowerCase() : "",
    });
  }
  if (malformedCount > 0) {
    issues.push({
      severity: "alert",
      title: `${malformedCount} filing${malformedCount === 1 ? "" : "s"} couldn’t be read`,
      text: "Records without a filing form were skipped. Check those entries if they should appear in the story.",
    });
  }

  const seen = new Set();
  const duplicateIds = new Set();
  const idRecords = new Map();
  const filings = [];
  for (const filing of records) {
    const id = typeof filing.id === "string" ? filing.id.trim() : "";
    if (id && idRecords.has(id)) {
      const first = idRecords.get(id);
      if (first._duplicateKey === filing._duplicateKey) {
        duplicateIds.add(id);
        continue;
      }
    } else if (id) {
      idRecords.set(id, filing);
    }
    if (seen.has(filing._duplicateKey)) continue;
    seen.add(filing._duplicateKey);
    filings.push(filing);
  }
  if (duplicateIds.size > 0) {
    const examples = [...duplicateIds].slice(0, 3).join(", ");
    issues.push({
      severity: "notice",
      title: `${duplicateIds.size} exact duplicate filing${duplicateIds.size === 1 ? "" : "s"} removed`,
      text: `Repeated records${examples ? ` (for example ${examples})` : ""} were counted once. Values and dates were not changed.`,
    });
  }

  const accountsByYear = new Map();
  const units = new Set();
  let invalidAccounts = 0;
  for (const filing of filings) {
    if (filing.form.trim().toLowerCase() !== "accounts") continue;
    const unit = filing._unit;
    if (!Object.prototype.hasOwnProperty.call(UNIT_MULTIPLIERS, unit)) {
      invalidAccounts += 1;
      continue;
    }
    if (!Number.isFinite(filing.revenue) || !Number.isFinite(filing.profit)) {
      invalidAccounts += 1;
      continue;
    }
    const year = typeof filing.financial_year === "string" ? filing.financial_year.trim() : "";
    const startYear = fiscalStartYear(year);
    if (startYear === null) {
      invalidAccounts += 1;
      continue;
    }
    units.add(unit);
    const account = {
      ...filing,
      year,
      startYear,
      revenueINR: filing.revenue * UNIT_MULTIPLIERS[unit],
      profitINR: filing.profit * UNIT_MULTIPLIERS[unit],
      revised: /\brevis(ed|ion)\b/i.test(String(filing.note ?? "")),
    };
    if (!accountsByYear.has(year)) accountsByYear.set(year, []);
    accountsByYear.get(year).push(account);
  }

  if (invalidAccounts > 0) {
    issues.push({
      severity: "alert",
      title: `${invalidAccounts} accounts filing${invalidAccounts === 1 ? "" : "s"} excluded from the chart`,
      text: "A financial year, numeric revenue and profit, and a supported unit (rupees, lakhs or crores) are needed. The original filing still appears in the timeline.",
    });
  }

  const accounts = [];
  let revisedCount = 0;
  let multipleAccountYears = 0;
  const multipleAccountExamples = [];
  for (const [year, yearAccounts] of accountsByYear) {
    yearAccounts.sort((a, b) => {
      if (a.revised !== b.revised) return Number(a.revised) - Number(b.revised);
      return (a._date?.getTime() ?? 0) - (b._date?.getTime() ?? 0) || a._index - b._index;
    });
    const selected = yearAccounts[yearAccounts.length - 1];
    if (yearAccounts.length > 1) {
      multipleAccountYears += 1;
      const wasRevised = yearAccounts.some((account) => account.revised);
      revisedCount += wasRevised ? 1 : 0;
      if (multipleAccountExamples.length < 3) {
        multipleAccountExamples.push(`${year}: ${wasRevised ? "revised filing" : "latest dated filing"} on ${formatDate(selected.filed)}`);
      }
    }
    accounts.push(selected);
  }
  if (multipleAccountYears > 0) {
    issues.push({
      severity: "notice",
      title: `${multipleAccountYears} financial year${multipleAccountYears === 1 ? " has" : "s have"} multiple accounts filings`,
      text: `For the chart, we use a marked revision when present; otherwise we use the latest dated filing. Earlier submissions remain in the timeline. ${multipleAccountExamples.join("; ")}${multipleAccountYears > multipleAccountExamples.length ? `; and ${multipleAccountYears - multipleAccountExamples.length} more` : ""}.`,
    });
  }
  accounts.sort((a, b) => (a.startYear ?? 0) - (b.startYear ?? 0) || a.year.localeCompare(b.year));

  const unitNames = [...units];
  if (unitNames.length > 1) {
    issues.unshift({
      severity: "info",
      title: "Figures came in different units",
      text: `Accounts use ${unitNames.join(", ")}. We converted each to rupees before comparing; the source values and units are preserved in the timeline.`,
    });
  }

  const accountYears = accounts.map((account) => account.startYear).filter(Number.isFinite);
  const uniqueYears = [...new Set(accountYears)].sort((a, b) => a - b);
  const missingYears = [];
  for (let index = 1; index < uniqueYears.length; index += 1) {
    for (let year = uniqueYears[index - 1] + 1; year < uniqueYears[index]; year += 1) {
      missingYears.push(`${year}-${String((year + 1) % 100).padStart(2, "0")}`);
    }
  }
  if (missingYears.length > 0) {
    const shown = missingYears.slice(0, 4);
    issues.push({
      severity: "notice",
      title: `${missingYears.length} financial year${missingYears.length === 1 ? "" : "s"} without accounts`,
      text: `No accounts filing was found for ${shown.join(", ")}${missingYears.length > shown.length ? ` and ${missingYears.length - shown.length} more` : ""}. We show the gap instead of estimating figures.`,
    });
  }

  let largeSwings = 0;
  const swingExamples = [];
  for (let index = 1; index < accounts.length; index += 1) {
    const previous = accounts[index - 1];
    const latest = accounts[index];
    if (previous.revenueINR !== 0) {
      const change = (latest.revenueINR - previous.revenueINR) / Math.abs(previous.revenueINR);
      if (Math.abs(change) >= 0.75) {
        largeSwings += 1;
        if (swingExamples.length < 3) {
          swingExamples.push(`${previous.year} to ${latest.year}: ${formatPercent(change * 100)} (${formatINR(previous.revenueINR)} to ${formatINR(latest.revenueINR)})`);
        }
      }
    }
  }
  if (largeSwings > 0) {
    issues.push({
      severity: "alert",
      title: `${largeSwings} sharp revenue change${largeSwings === 1 ? "" : "s"} to review`,
      text: `${swingExamples.join("; ")}${largeSwings > swingExamples.length ? `; and ${largeSwings - swingExamples.length} more` : ""}. We used the values and units as filed; confirm the source units if these changes were unexpected.`,
    });
  }

  const loanEvents = filings.filter((filing) => /loan registered|loan repaid/i.test(filing.form));
  for (const repaid of loanEvents.filter((filing) => /loan repaid/i.test(filing.form) && filing._date)) {
    const registration = loanEvents.find((filing) =>
      /loan registered/i.test(filing.form) &&
      filing._date &&
      filing._date > repaid._date &&
      (!filing.lender || !repaid.lender || filing.lender === repaid.lender),
    );
    if (registration) {
      issues.push({
        severity: "alert",
        title: "A loan repayment is dated before registration",
        text: `The repayment is filed ${formatDate(repaid.filed)}, before the matching registration on ${formatDate(registration.filed)}. We keep both events in date order rather than assuming which date is correct.`,
      });
      break;
    }
  }

  const accountsWithSwings = largeSwings;
  if (filings.some((filing) => !filing._date)) {
    const missingDateCount = filings.filter((filing) => !filing._date).length;
    issues.push({
      severity: "notice",
      title: `${missingDateCount} filing date${missingDateCount === 1 ? "" : "s"} could not be read`,
      text: "Those records are kept at the end of the timeline. Dates in YYYY-MM-DD and DD/MM/YYYY format are supported.",
    });
  }

  return {
    company,
    filings: filings.sort((a, b) => (a._date?.getTime() ?? Infinity) - (b._date?.getTime() ?? Infinity) || a._index - b._index),
    accounts,
    issues,
    isSample: raw.note === "This company and every figure are made up.",
    stats: {
      filingCount: filings.length,
      accountsCount: accounts.length,
      yearCount: accounts.length,
      unitCount: unitNames.length,
      revisedCount,
      largeSwings: accountsWithSwings,
    },
  };
}

function categoryFor(filing) {
  const form = filing.form.toLowerCase();
  if (form === "accounts") return "accounts";
  if (form.includes("director")) return "people";
  return "other";
}

function eventGroup(filing) {
  if (filing.financial_year) return filing.financial_year;
  const year = fileYear(filing);
  return year ? `Calendar ${year}` : "Date not available";
}

function eventDescription(filing) {
  const form = filing.form.toLowerCase();
  if (form === "accounts") {
    const unit = filing._unit || "unit not provided";
    const hasAmounts = Number.isFinite(filing.revenue) && Number.isFinite(filing.profit);
    const details = hasAmounts
      ? `Revenue <strong>${escapeHTML(formatNumber(filing.revenue))} ${escapeHTML(unit)}</strong> · Profit <strong>${escapeHTML(formatNumber(filing.profit))} ${escapeHTML(unit)}</strong>`
      : "Revenue or profit is missing or invalid; this filing is not included in the trend chart.";
    return `${details}${filing.note ? ` · ${escapeHTML(filing.note)}` : ""}`;
  }
  if (form === "incorporation") {
    const directors = Array.isArray(filing.directors) ? filing.directors.map(escapeHTML).join(" and ") : "founding directors not listed";
    return `Company incorporated${filing.capital_inr ? ` with initial capital of <strong>${escapeHTML(formatINR(filing.capital_inr, false))}</strong>` : ""}. Directors: ${directors}.`;
  }
  if (form === "annual return") {
    return Number.isFinite(filing.shareholders)
      ? `${escapeHTML(formatNumber(filing.shareholders, 0))} shareholders reported.`
      : "Annual return filed.";
  }
  if (form === "share allotment") {
    const raised = Number.isFinite(filing.raised_inr) ? formatINR(filing.raised_inr, false) : "amount not stated";
    return `${Number.isFinite(filing.shares) ? `<strong>${escapeHTML(formatNumber(filing.shares, 0))} shares</strong> allotted` : "Shares allotted"}${raised !== "amount not stated" ? `; <strong>${escapeHTML(raised)}</strong> raised` : ""}.`;
  }
  if (/loan registered|loan repaid/i.test(form)) {
    const action = /repaid/i.test(form) ? "Loan repayment filed" : "Loan registration filed";
    return `${action}${filing.lender ? ` with <strong>${escapeHTML(filing.lender)}</strong>` : ""}${Number.isFinite(filing.amount_inr) ? ` for <strong>${escapeHTML(formatINR(filing.amount_inr, false))}</strong>` : ""}.`;
  }
  if (form === "director joined") return `${escapeHTML(filing.name || "A director")} joined the board.`;
  if (form === "director left") return `${escapeHTML(filing.name || "A director")} left the board.`;
  const knownFields = ["name", "lender", "shareholders"];
  const detail = knownFields.find((key) => filing[key] !== undefined);
  return detail ? `${escapeHTML(String(filing[detail]))}.` : "Company filing submitted.";
}

function renderMetrics(model) {
  const latest = model.accounts[model.accounts.length - 1];
  const previous = model.accounts[model.accounts.length - 2];
  const revenueChange = latest && previous && previous.revenueINR !== 0
    ? ((latest.revenueINR - previous.revenueINR) / Math.abs(previous.revenueINR)) * 100
    : null;
  const margin = latest && latest.revenueINR !== 0 ? latest.profitINR / latest.revenueINR * 100 : null;
  const metrics = [
    {
      label: "LATEST REVENUE",
      value: latest ? formatINR(latest.revenueINR) : "—",
      detail: latest ? `FY ${latest.year}` : "No accounts data available",
    },
    {
      label: "LATEST PROFIT",
      value: latest ? formatINR(latest.profitINR) : "—",
      detail: latest ? `${latest.profitINR < 0 ? "Loss" : "Profit"} · FY ${latest.year}` : "No accounts data available",
      tone: latest && latest.profitINR < 0 ? "negative" : "positive",
    },
    {
      label: "REVENUE, YEAR ON YEAR",
      value: revenueChange === null ? "—" : formatPercent(revenueChange),
      detail: latest && previous ? `${previous.year} → ${latest.year}` : "Need two years of accounts",
      tone: revenueChange > 0 ? "positive" : revenueChange < 0 ? "negative" : "",
    },
    {
      label: "PROFIT MARGIN",
      value: margin === null ? "—" : `${formatNumber(margin)}%`,
      detail: latest ? `Profit as a share of revenue · FY ${latest.year}` : "No accounts data available",
      tone: margin < 0 ? "negative" : "positive",
    },
  ];
  elements.metrics.innerHTML = metrics.map((metric) => `
    <article class="metric-card">
      <p class="metric-label">${escapeHTML(metric.label)}</p>
      <p class="metric-value">${escapeHTML(metric.value)}</p>
      <p class="metric-detail ${metric.tone ?? ""}">${escapeHTML(metric.detail)}</p>
    </article>
  `).join("");
}

function renderStory(model) {
  const accounts = model.accounts;
  if (accounts.length === 0) {
    elements.storyLede.textContent = "We have the filing records, but no usable accounts yet. Add accounts with a financial year, revenue, profit and unit to see how the business is changing.";
    elements.insights.innerHTML = `
      <article class="insight-card"><span class="insight-icon">↗</span><p><strong>No financial trend yet.</strong> The story will take shape once annual accounts are available.</p></article>
      <article class="insight-card"><span class="insight-icon">＋</span><p><strong>What helps:</strong> include figures in rupees, lakhs or crores, with the unit stated.</p></article>
      <article class="insight-card"><span class="insight-icon">◎</span><p><strong>Filings still matter.</strong> Non-financial company events remain visible in the timeline below.</p></article>
    `;
    return;
  }

  const first = accounts[0];
  const latest = accounts[accounts.length - 1];
  const previous = accounts[accounts.length - 2];
  const fromTo = first === latest
    ? `In FY ${first.year}, reported revenue was ${formatINR(first.revenueINR)} and ${first.profitINR < 0 ? "the company recorded a loss" : "profit was"} ${formatINR(Math.abs(first.profitINR))}.`
    : `From FY ${first.year} to FY ${latest.year}, reported revenue moved from ${formatINR(first.revenueINR)} to ${formatINR(latest.revenueINR)}. ${latest.profitINR < 0 ? `The latest year ended in a loss of ${formatINR(Math.abs(latest.profitINR))}.` : `The latest year reported ${formatINR(latest.profitINR)} in profit.`}`;
  elements.storyLede.textContent = fromTo;

  const insights = [];
  const firstProfitable = accounts.find((account) => account.profitINR > 0);
  if (first.profitINR < 0 && firstProfitable) {
    insights.push({
      icon: "↗",
      html: `<strong>Moved into profit.</strong> After a loss in FY ${escapeHTML(first.year)}, the filings first show profit in FY ${escapeHTML(firstProfitable.year)}.`,
    });
  } else if (latest.profitINR < 0) {
    insights.push({
      icon: "↘",
      html: `<strong>Latest year was loss-making.</strong> FY ${escapeHTML(latest.year)} reports a loss of ${escapeHTML(formatINR(Math.abs(latest.profitINR)))}.`,
    });
  } else {
    insights.push({
      icon: "✓",
      html: `<strong>Latest year was profitable.</strong> FY ${escapeHTML(latest.year)} reports ${escapeHTML(formatINR(latest.profitINR))} in profit.`,
    });
  }

  if (previous && previous.revenueINR !== 0) {
    const change = (latest.revenueINR - previous.revenueINR) / Math.abs(previous.revenueINR) * 100;
    insights.push({
      icon: change >= 0 ? "↗" : "↘",
      html: `<strong>Revenue ${change >= 0 ? "grew" : "fell"} ${escapeHTML(formatNumber(Math.round(Math.abs(change) * 10) / 10))}% year on year.</strong> ${escapeHTML(previous.year)} → ${escapeHTML(latest.year)}.`,
    });
  } else if (accounts.length > 1) {
    const change = first.revenueINR !== 0 ? (latest.revenueINR - first.revenueINR) / Math.abs(first.revenueINR) * 100 : null;
    insights.push({
      icon: "↗",
      html: `<strong>Over the full period, revenue ${change === null ? "changed" : `${change >= 0 ? "grew" : "fell"} ${escapeHTML(formatNumber(Math.round(Math.abs(change) * 10) / 10))}%`}.</strong> FY ${escapeHTML(first.year)} to FY ${escapeHTML(latest.year)}.`,
    });
  } else {
    insights.push({
      icon: "↔",
      html: `<strong>${accounts.length} year of accounts available.</strong> Another year will make a year-on-year comparison possible.`,
    });
  }
  insights.push({
    icon: "◎",
    html: `<strong>${model.stats.filingCount} filings in the record.</strong> ${model.stats.accountsCount} year${model.stats.accountsCount === 1 ? "" : "s"} of comparable accounts; see the timeline for people and company events.`,
  });
  elements.insights.innerHTML = insights.slice(0, 3).map((item) => `
    <article class="insight-card"><span class="insight-icon" aria-hidden="true">${item.icon}</span><p>${item.html}</p></article>
  `).join("");
}

function drawChart(model) {
  const allAccounts = model.accounts;
  const maxChartPoints = 220;
  const displayedAccounts = allAccounts.length <= maxChartPoints
    ? allAccounts
    : Array.from({ length: maxChartPoints }, (_, index) =>
        allAccounts[Math.round(index * (allAccounts.length - 1) / (maxChartPoints - 1))],
      );
  const isRevenue = activeMetric === "revenue";
  const key = isRevenue ? "revenueINR" : "profitINR";
  const metricName = isRevenue ? "Revenue" : "Profit";
  const color = allAccounts.some((account) => account[key] < 0) && !isRevenue ? COLORS.red : COLORS.green;
  elements.chartLabel.textContent = metricName;
  elements.chart.setAttribute("aria-label", `${metricName} chart by financial year`);
  let missingYearCount = 0;
  const missingYearExamples = [];
  for (let index = 1; index < allAccounts.length; index += 1) {
    const previousYear = allAccounts[index - 1].startYear;
    for (let year = previousYear + 1; year < allAccounts[index].startYear; year += 1) {
      missingYearCount += 1;
      if (missingYearExamples.length < 3) {
        missingYearExamples.push(`FY ${year}-${String((year + 1) % 100).padStart(2, "0")}`);
      }
    }
  }
  const missingYearNote = missingYearCount > 0
    ? `No accounts filed for ${missingYearExamples.join(", ")}${missingYearCount > missingYearExamples.length ? `, and ${missingYearCount - missingYearExamples.length} more` : ""}. The chart breaks at ${missingYearCount === 1 ? "this gap" : "these gaps"}. `
    : "";
  const metricFootnote = isRevenue
    ? "Revenue values are normalized to rupees."
    : "Profit values are normalized to rupees; values below zero indicate a loss.";
  elements.chartFootnote.textContent = allAccounts.length > 1
    ? `${allAccounts.length > maxChartPoints ? `Long history: ${maxChartPoints} markers shown; the trend line uses all ${allAccounts.length} years. ` : ""}${missingYearNote}${metricFootnote}`
    : "Add accounts from another financial year to see a trend.";
  if (allAccounts.length === 0) {
    elements.chartWrap.innerHTML = '<div class="chart-empty">No accounts data to chart yet.</div>';
    return;
  }
  elements.chartWrap.innerHTML = '<svg id="trend-chart" class="trend-chart" viewBox="0 0 1000 330" role="img" preserveAspectRatio="none"></svg>';
  elements.chart = document.querySelector("#trend-chart");
  elements.chart.setAttribute("aria-label", `${metricName} chart by financial year`);

  const width = 1000;
  const height = 330;
  const left = 78;
  const right = 22;
  const top = 28;
  const bottom = 54;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  let dataMinimum = Infinity;
  let dataMaximum = -Infinity;
  for (const account of allAccounts) {
    dataMinimum = Math.min(dataMinimum, account[key]);
    dataMaximum = Math.max(dataMaximum, account[key]);
  }
  let minimum = Math.min(0, dataMinimum);
  let maximum = Math.max(0, dataMaximum);
  if (minimum === maximum) {
    maximum = minimum + 1;
  }
  const padding = (maximum - minimum) * 0.12;
  minimum = isRevenue ? Math.max(0, minimum - padding) : minimum - padding;
  maximum += padding;
  const firstYear = allAccounts[0].startYear;
  const lastYear = allAccounts[allAccounts.length - 1].startYear;
  const x = (year) => firstYear === lastYear
    ? left + plotWidth / 2
    : left + (year - firstYear) * plotWidth / (lastYear - firstYear);
  const y = (value) => top + (maximum - value) / (maximum - minimum) * plotHeight;
  const grid = Array.from({ length: 5 }, (_, index) => {
    const value = maximum - (maximum - minimum) * index / 4;
    const yPosition = top + plotHeight * index / 4;
    return `
      <line class="chart-gridline" x1="${left}" y1="${yPosition}" x2="${width - right}" y2="${yPosition}"></line>
      <text class="chart-axis-label" x="${left - 10}" y="${yPosition + 4}" text-anchor="end">${escapeHTML(formatINR(value))}</text>
    `;
  }).join("");
  const zeroLine = minimum < 0 && maximum > 0
    ? `<line class="chart-zero-line" x1="${left}" y1="${y(0)}" x2="${width - right}" y2="${y(0)}"></line>`
    : "";
  const chartSegments = [];
  for (const account of allAccounts) {
    const currentSegment = chartSegments[chartSegments.length - 1];
    if (!currentSegment || account.startYear !== currentSegment[currentSegment.length - 1].startYear + 1) {
      chartSegments.push([account]);
    } else {
      currentSegment.push(account);
    }
  }
  const linePaths = chartSegments.map((segment) =>
    segment.map((account, index) => `${index === 0 ? "M" : "L"} ${x(account.startYear)} ${y(account[key])}`).join(" "),
  ).join(" ");
  const baseline = y(0);
  const areaPaths = chartSegments.filter((segment) => segment.length > 1).map((segment) => {
    const line = segment.map((account, index) => `${index === 0 ? "M" : "L"} ${x(account.startYear)} ${y(account[key])}`).join(" ");
    return `${line} L ${x(segment[segment.length - 1].startYear)} ${baseline} L ${x(segment[0].startYear)} ${baseline} Z`;
  }).join(" ");
  const labelStep = Math.max(1, Math.ceil(displayedAccounts.length / 9));
  const points = displayedAccounts.map((account, index) => {
    const pointTitle = `${account.year}: ${metricName.toLowerCase()} ${formatINR(account[key])}`;
    const showLabel = index % labelStep === 0 || index === displayedAccounts.length - 1;
    const label = showLabel
      ? `<text class="chart-year-label" x="${x(account.startYear)}" y="${height - 19}" text-anchor="middle">${escapeHTML(account.year)}</text>`
      : "";
    return `<circle class="chart-point${index === displayedAccounts.length - 1 ? " latest" : ""}" cx="${x(account.startYear)}" cy="${y(account[key])}" r="${index === displayedAccounts.length - 1 ? 6 : 4.5}"><title>${escapeHTML(pointTitle)}</title></circle>${label}`;
  }).join("");

  elements.chart.innerHTML = `
    <defs>
      <linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0%" stop-color="${color}" stop-opacity="0.16"></stop>
        <stop offset="100%" stop-color="${color}" stop-opacity="0.01"></stop>
      </linearGradient>
    </defs>
    ${grid}
    ${zeroLine}
    <path class="chart-area" d="${areaPaths}"></path>
    <path class="chart-line" d="${linePaths}" style="stroke:${color}"></path>
    ${points}
  `;
}

function renderTimeline(model) {
  const query = searchTerm.toLowerCase();
  const filtered = model.filings.filter((filing) => {
    const category = categoryFor(filing);
    if (activeFilter !== "all" && category !== activeFilter) return false;
    if (!query) return true;
    return [filing.form, filing.financial_year, filing.name, filing.lender, filing.note, filing.id]
      .some((value) => value !== undefined && String(value).toLowerCase().includes(query));
  });
  const groups = new Map();
  for (const filing of filtered) {
    const label = eventGroup(filing);
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(filing);
  }
  const firstFilingTime = (filings) => filings.reduce(
    (minimum, filing) => Math.min(minimum, filing._date?.getTime() ?? Infinity),
    Infinity,
  );
  const sortedGroups = [...groups.entries()].sort((a, b) => firstFilingTime(a[1]) - firstFilingTime(b[1]));
  let count = 0;
  let hasMore = false;
  const html = [];
  for (const [label, filings] of sortedGroups) {
    const remaining = Math.max(0, visibleCount - count);
    if (remaining === 0) {
      hasMore = true;
      break;
    }
    const shownFilings = filings.slice(0, remaining);
    count += shownFilings.length;
    if (shownFilings.length < filings.length) hasMore = true;
    html.push(`
      <section class="timeline-year">
        <div class="timeline-year-label"><strong>${escapeHTML(label.startsWith("Calendar ") ? label.slice(9) : `FY ${label}`)}</strong><span>${filings.length} filing${filings.length === 1 ? "" : "s"}</span></div>
        <div class="timeline-events">
          ${shownFilings.map((filing) => `
            <article class="filing-event">
              <div class="event-topline">
                <span class="event-title">${escapeHTML(filing.form)}</span>
                <span class="event-date">${escapeHTML(formatDate(filing.filed))}</span>
                ${filing.note ? `<span class="event-tag">${escapeHTML(filing.note)}</span>` : ""}
              </div>
              <p class="event-description">${eventDescription(filing)}</p>
            </article>
          `).join("")}
        </div>
      </section>
    `);
  }
  const emptyMessage = model.filings.length === 0
    ? "There are no filings in this JSON yet."
    : "No filings match that search. Try a different name or filter.";
  elements.timeline.innerHTML = html.length ? html.join("") : `<div class="empty-result">${emptyMessage}</div>`;
  elements.timelineCount.textContent = filtered.length
    ? `Showing ${Math.min(count, filtered.length)} of ${filtered.length} filing${filtered.length === 1 ? "" : "s"}`
    : "No filings to show";
  elements.showMore.hidden = !hasMore;
}

function renderQuality(model) {
  const issues = model.issues;
  elements.qualityCount.textContent = issues.length
    ? `${issues.length} note${issues.length === 1 ? "" : "s"}`
    : "No issues found";
  elements.qualityCount.dataset.clear = String(issues.length === 0);
  if (issues.length === 0) {
    elements.qualityList.innerHTML = `
      <article class="quality-item" data-severity="info">
        <span class="quality-icon" aria-hidden="true">✓</span>
        <div><h3>No data problems detected</h3><p>The filings passed basic checks for duplicates, units and financial-year coverage. This is not an audit of the underlying records.</p></div>
      </article>
    `;
    return;
  }
  const iconFor = (severity) => severity === "alert" ? "!" : severity === "info" ? "✓" : "i";
  elements.qualityList.innerHTML = issues.map((issue) => `
    <article class="quality-item" data-severity="${escapeHTML(issue.severity)}">
      <span class="quality-icon" aria-hidden="true">${iconFor(issue.severity)}</span>
      <div><h3>${escapeHTML(issue.title)}</h3><p>${escapeHTML(issue.text)}</p></div>
    </article>
  `).join("");
}

function render(model) {
  currentModel = model;
  elements.results.hidden = false;
  elements.companyName.textContent = model.company;
  elements.monogram.textContent = model.company.trim().charAt(0).toUpperCase() || "?";
  elements.companyMeta.textContent = `${model.stats.filingCount} filings · ${model.stats.accountsCount} years of usable accounts`;
  elements.fictionalBadge.hidden = !model.isSample;
  renderMetrics(model);
  renderStory(model);
  drawChart(model);
  renderTimeline(model);
  renderQuality(model);
}

function showStatus(message, tone = "notice") {
  elements.status.textContent = message;
  elements.status.dataset.tone = tone;
  elements.status.hidden = !message;
}

function showEmptyState(message) {
  elements.results.hidden = true;
  searchTerm = "";
  visibleCount = PAGE_SIZE;
  elements.timelineSearch.value = "";
  activeFilter = "all";
  document.querySelectorAll(".filter-chip").forEach((chip) => {
    const selected = chip.dataset.filter === "all";
    chip.classList.toggle("is-active", selected);
    chip.setAttribute("aria-pressed", String(selected));
  });
  elements.companyName.textContent = "Your company story starts here";
  elements.companyMeta.textContent = "Choose a JSON file or paste filings to begin.";
  elements.monogram.textContent = "…";
  elements.fictionalBadge.hidden = true;
  elements.metrics.innerHTML = `
    <article class="metric-card"><p class="metric-label">LATEST REVENUE</p><p class="metric-value">—</p><p class="metric-detail">Waiting for accounts</p></article>
    <article class="metric-card"><p class="metric-label">LATEST PROFIT</p><p class="metric-value">—</p><p class="metric-detail">Waiting for accounts</p></article>
    <article class="metric-card"><p class="metric-label">REVENUE, YEAR ON YEAR</p><p class="metric-value">—</p><p class="metric-detail">Need two years of accounts</p></article>
    <article class="metric-card"><p class="metric-label">PROFIT MARGIN</p><p class="metric-value">—</p><p class="metric-detail">Waiting for accounts</p></article>
  `;
  elements.storyLede.textContent = message;
  elements.insights.innerHTML = `
    <article class="insight-card"><span class="insight-icon">↑</span><p><strong>Start with a JSON file.</strong> Use the sample structure or bring a company’s filings.</p></article>
    <article class="insight-card"><span class="insight-icon">⌕</span><p><strong>We'll check it as we read.</strong> Missing or inconsistent data is called out, never hidden.</p></article>
    <article class="insight-card"><span class="insight-icon">◇</span><p><strong>Private by design.</strong> The file is processed locally in this browser.</p></article>
  `;
  elements.chartWrap.innerHTML = '<div class="chart-empty">Your revenue and profit trend will appear here.</div>';
  elements.timeline.innerHTML = '<div class="empty-result">No filing timeline yet.</div>';
  elements.timelineCount.textContent = "No filings to show";
  elements.showMore.hidden = true;
  elements.qualityCount.textContent = "Waiting for data";
  elements.qualityList.innerHTML = `
    <article class="quality-item" data-severity="info">
      <span class="quality-icon" aria-hidden="true">i</span>
      <div><h3>Nothing to check just yet</h3><p>Load filings to see any duplicates, gaps, or unusual figures we found.</p></div>
    </article>
  `;
  currentModel = null;
}

function loadRaw(raw, successMessage = "Filings analyzed. The figures are normalized for comparison; see the notes for any caveats.") {
  searchTerm = "";
  visibleCount = PAGE_SIZE;
  elements.timelineSearch.value = "";
  activeFilter = "all";
  document.querySelectorAll(".filter-chip").forEach((chip) => {
    const selected = chip.dataset.filter === "all";
    chip.classList.toggle("is-active", selected);
    chip.setAttribute("aria-pressed", String(selected));
  });
  const model = parseDataset(raw);
  render(model);
  if (model.filings.length > 0) elements.importPanel.open = false;
  showStatus(model.filings.length === 0
    ? "This JSON is valid, but it contains no readable filings yet. Add records to build the company story."
    : successMessage, model.filings.length === 0 ? "notice" : "success");
}

async function handleFile(file) {
  if (!file) return;
  if (file.size > MAX_FILE_BYTES) {
    showEmptyState("Choose a JSON file no larger than 10 MB, or paste a smaller set of filings.");
    showStatus("That file is larger than 10 MB. Choose a smaller JSON file and try again.", "error");
    return;
  }
  if (file.size === 0) {
    showEmptyState("The selected file is empty. Choose a JSON file with company and filings data.");
    showStatus("That file is empty. Choose a JSON file with company and filings data.", "error");
    return;
  }
  try {
    const text = await file.text();
    const raw = JSON.parse(text);
    loadRaw(raw, `Loaded ${file.name}. Your file was read locally in this browser.`);
    elements.jsonInput.value = "";
  } catch (error) {
    showEmptyState("The selected file could not be analyzed. Correct the JSON or choose a different file.");
    showStatus(error instanceof SyntaxError
      ? "This file isn't valid JSON. Check for a missing comma, quote or closing bracket, then try again."
      : error.message || "We couldn't read this file. Please try another JSON file.", "error");
  } finally {
    elements.fileInput.value = "";
  }
}

document.querySelector("#open-import").addEventListener("click", () => {
  elements.importPanel.open = true;
  elements.importPanel.scrollIntoView({ behavior: "smooth", block: "center" });
  elements.fileInput.focus({ preventScroll: true });
});

elements.fileInput.addEventListener("change", (event) => {
  handleFile(event.target.files?.[0]);
});

document.querySelector("#analyze-paste").addEventListener("click", () => {
  const source = elements.jsonInput.value.trim();
  if (!source) {
    showEmptyState("Paste your filings JSON in the box first, or choose a JSON file.");
    showStatus("Paste your filings JSON in the box first, or choose a JSON file.", "error");
    elements.jsonInput.focus();
    return;
  }
  if (new Blob([source]).size > MAX_FILE_BYTES) {
    showEmptyState("Use a JSON file no larger than 10 MB, or paste a smaller set of filings.");
    showStatus("That JSON is larger than 10 MB. Use a smaller file and try again.", "error");
    return;
  }
  try {
    loadRaw(JSON.parse(source), "Filings analyzed locally. Review the data notes below before relying on the comparison.");
  } catch (error) {
    showEmptyState("The pasted content could not be analyzed. Correct the JSON and try again.");
    showStatus(error instanceof SyntaxError
      ? "That text isn't valid JSON. Check its brackets, commas and quotation marks."
      : error.message || "We couldn't analyze that JSON.", "error");
  }
});

document.querySelectorAll(".segment").forEach((button) => {
  button.addEventListener("click", () => {
    activeMetric = button.dataset.metric;
    document.querySelectorAll(".segment").forEach((segment) => {
      const selected = segment === button;
      segment.classList.toggle("is-active", selected);
      segment.setAttribute("aria-pressed", String(selected));
    });
    if (currentModel) drawChart(currentModel);
  });
});

document.querySelectorAll(".filter-chip").forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    visibleCount = PAGE_SIZE;
    document.querySelectorAll(".filter-chip").forEach((chip) => {
      const selected = chip === button;
      chip.classList.toggle("is-active", selected);
      chip.setAttribute("aria-pressed", String(selected));
    });
    if (currentModel) renderTimeline(currentModel);
  });
});

elements.timelineSearch.addEventListener("input", (event) => {
  searchTerm = event.target.value.trim();
  visibleCount = PAGE_SIZE;
  if (currentModel) renderTimeline(currentModel);
});

elements.showMore.addEventListener("click", () => {
  visibleCount += PAGE_SIZE;
  if (currentModel) renderTimeline(currentModel);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && elements.importPanel.open) {
    elements.importPanel.open = false;
  }
});

showEmptyState("Choose a JSON file or paste your filings, then analyze them to see the company story.");
