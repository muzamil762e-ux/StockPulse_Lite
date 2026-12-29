# Stock Pulse Lite — Project Report

**Individual Project | Online Retail II Sales Intelligence**

## 1. Data Cleaning Problems

### Raw data issues found
- Missing `Description`: 4,382 rows
- Missing `Customer ID`: 243,007 rows (guest/unattributed checkouts)
- Exact duplicate rows: 34,335
- Cancellations mixed with normal sales (`Invoice` starting with `C`)
- Negative quantities (returns) mixed into transactions
- Mixed data types (dates as strings, IDs/prices inconsistently typed)

### Cleaning rules applied
1. Standardised column names.
2. Removed exact duplicates.
3. Converted types (`Invoice`/`StockCode` stripped strings; `InvoiceDate` datetime; `Quantity`/`Price` numeric; `Customer ID` nullable `Int64`).
4. Filled missing `Description` using most common description for the same `StockCode`; remaining missing values left unfilled (never invented).
5. Flagged cancellations (`Invoice` starts with `C`).
6. Created `Revenue = Quantity × Price` (**revenue, not profit**).
7. Kept returns/negative quantities in `returns_data.csv`.
8. Created `sales_data.csv` from non-cancelled positive quantity and positive price rows.
9. Kept missing `Customer ID` rows in general sales but excluded from customer-level analysis.
10. Added time features: `Year`, `Month`, `Day`, `Hour`, `YearMonth`, `MonthStart`.

Output files: `cleaned_transactions.csv`, `sales_data.csv`, `returns_data.csv`.

## 2. EDA and Visualization

### Planned/created EDA plots
- Monthly Revenue Trend
- Top 10 Products by Revenue
- Top 10 Countries by Revenue
- Hourly Order Distribution (unique invoices)
- Customer Revenue Distribution (missing Customer ID excluded)
- Sales Quantity Distribution and Revenue per Transaction Line (histograms)

### Key evidence-backed findings
- Total revenue (sales only): **£19,642,692.15**
- Total unique invoices: **39,516**
- Total units sold: **11,187,774**
- Active customers (with Customer ID): **5,852**
- Average order value: **£497.08**
- Peak month: **2011-11 (£1,452,112.69)**
- Lowest month: **2011-02 (£507,783.42)**
- Top product: **22423 — REGENCY CAKESTAND 3 TIER (£330,590.32)**
- Top country: **United Kingdom (£16,799,849.90)**
- Top customer: **Customer ID 18102 (£580,987.04)**

### Visual observations
- Strong November peak in both years; February tends to be weakest.
- UK dominates country revenue.
- Customer revenue distribution is highly skewed (a few customers drive a large share).
- Distributions near zero were compressed; a 99th-percentile visualization view was used where helpful without deleting legitimate high-value rows from the dataset.

## 3. Machine Learning Debugging

### Models trained
1. Original Linear Regression (Time feature only).
2. Seasonal Linear Regression (Time + `Month_Sin` + `Month_Cos`).

### Chronological split
- 80/20 split, no shuffle: 20 training months, 5 test months (Aug–Dec 2011).

### Test results

| Metric | Original LR | Seasonal LR |
|---|---:|---:|
| MAE | 297,757.18 | 216,201.95 |
| RMSE | 373,936.81 | 263,875.80 |
| R² | -0.5913 | 0.2076 |

### Debugging & verification checks
- Confirmed chronological split (no shuffle).
- Checked no leakage (only date-derived features).
- Verified `Revenue = Quantity × Price` units are consistent.
- Checked saved model (`models/stockpulse_revenue_model.pkl`) has 3 coefficients + intercept, matching the seasonal model.
- Compared with a naive baseline (repeating last training month's revenue) in the notebook.
- Computed residuals for the 5 test months:

| Month | Residual (GBP) |
|---|---:|
| 2011-08 | -179,813.38 |
| 2011-09 | +44,887.47 |
| 2011-10 | +86,334.49 |
| 2011-11 | +455,416.27 |
| 2011-12 | -314,558.13 |

### Interpretation
- Seasonal model improved MAE by ~27.4% and RMSE by ~29.4%, moving R² positive.
- R² = 0.2076 is modest; 5-month test set is small.
- Residuals are not random: November is heavily under-predicted (+£455k), showing smooth sine/cosine encoding cannot fully capture the sharp November peak.
- Treat as an indicative prototype, not production-grade.
- Forecast output: Jan 2012 **£846,791.20** · Feb 2012 **£738,391.13** · Mar 2012 **£656,879.74**.

## 4. FastAPI and React

### Backend (FastAPI)
Endpoints implemented: `/health`, `/history`, `/forecast`, `/summary`, `/top-products`, `/top-countries`, `/transactions`, `/insights`, `/ask`.

Details:
- Loads `models/stockpulse_revenue_model.pkl` at startup.
- Reads `dataset/sales_data.csv` for analytics.
- CORS configured for `http://localhost:5173`.

### Frontend (React + Vite + Recharts)
- Dark, minimal theme with subtle animations (light sweeps, ambient blobs, hover lifts, staggered entrance).
- KPI cards: Total revenue, Total orders, Units sold, Active customers, Avg order value.
- Tabs: Overview, Products, Countries, Transactions, Assistant.
- Overview: historical + forecast line chart with month filters.
- Products / Countries: top-10 tables.
- Transactions: debounced search + scrollable table.
- Floating side widgets: Live Pulse sparkline + Estimator calculator (wide screens).
- Assistant tab: chat UI calling `/ask` with source chips.

### Issues fixed
- Folder typos (`backened` → `backend`, `frontened` → `frontend`, `readme.md` → `README.md`).
- `.gitignore` mismatch (`.git.ignore`) fixed; ignores `.venv/`, `__pycache__/`, `dataset/*.csv`, `notebooks/tt.txt`, keeps `models/*.pkl`.
- Global Python vs `.venv` conflict when running Uvicorn → fixed by running `.venv\Scripts\python.exe -m uvicorn backend.main:app --reload`.
- Sidebar layout was tried and reverted to top tabs for cleaner UX.

## 5. RAG Assistant

### Goal
Domain assistant for retail KPIs, inventory concepts, pricing/promotions, data dictionary, and model notes — grounded in project documents, with citations and no fabricated facts.

### Documents (`documents/`)
- `01_retail_kpis.md`
- `02_inventory_management.md`
- `03_pricing_and_promotions.md`
- `04_data_dictionary.md`
- `05_model_notes.md`

### Pipeline
- `DirectoryLoader` + `TextLoader` load markdown docs.
- `RecursiveCharacterTextSplitter` (~600 chars, 80 overlap).
- `HuggingFaceEmbeddings` (`sentence-transformers/all-MiniLM-L6-v2`).
- **FAISS** vector store.
- Top 4 chunk retrieval.
- Local **Ollama (`llama3.2:3b`)** via `ChatOllama`.
- Prompt enforces: use context only, cite `[filename.md]`, refuse if not covered, never claim profit calculation.
- Caching: `@lru_cache` for vectorstore/chain + dict cache for exact repeated questions.

### Verified responses
- “What is AOV?” → correct definition citing `[01_retail_kpis.md]`.
- “Can we calculate profit from this dataset?” → explicit refusal citing missing cost/margin fields (`[01_retail_kpis.md]`).
- “What is a reorder point?” → formula citing `[02_inventory_management.md]`.
- “hi” → brief greeting.

### Limitations
- Runs locally via Ollama on CPU; first load slower (model warm-up + embeddings + FAISS), and per-answer generation is slower than hosted APIs.
- Document-grounded only; does not query live transaction records.
- Explicitly notes that profit cannot be calculated because cost/stock fields are absent.

## 6. Reflection & Limitations Summary

- **Can do:** clean data, compute KPIs, show trends/tables, forecast monthly revenue, explain domain concepts via RAG.
- **Cannot do:** calculate profit (no cost/stock fields), guarantee currency beyond assumed GBP, or provide production-grade forecast accuracy (R² 0.2076 on 5-month test set).
- **Evidence CSV:** `reports/findings_summary.csv` contains all 18 evidence-backed findings.

## 7. How to Run

**Backend:**
`.venv\Scripts\python.exe -m uvicorn backend.main:app --reload`  
Swagger: `http://127.0.0.1:8000/docs`

**Frontend:**
`cd frontend` → `npm install` → `npm run dev`  
Dashboard: `http://localhost:5173/`

**RAG requirement:**
Ollama installed + `ollama pull llama3.2:3b`

## 8. Conclusion

Stock Pulse Lite demonstrates an end-to-end sales intelligence workflow: cleaning raw retail data, exploring insights, building an honest explainable forecast model, serving results through FastAPI and React, and adding a local RAG assistant grounded in project docs. The model is intentionally simple with modest accuracy; the focus is transparency, correct handling of data limitations, and clear business communication.