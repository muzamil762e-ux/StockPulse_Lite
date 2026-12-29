# Stock Pulse Lite — Project Report

**Individual Project | Online Retail II Sales Intelligence**

---

## 1. Project Overview

Stock Pulse Lite is a small-business sales intelligence system built on the Online Retail II transaction dataset. The goal is to turn raw retail transactions into clear business insights and a simple monthly revenue forecast, served through an API and an interactive dashboard, with a grounded RAG assistant for domain explanations.

The project covers:
- Data cleaning and preparation
- Exploratory Data Analysis (EDA)
- Monthly revenue forecasting with a Seasonal Linear Regression model
- FastAPI backend exposing analytics and forecast endpoints
- React dashboard with KPIs, charts, tables, and an assistant chat
- Local RAG domain assistant using LangChain + FAISS + Ollama
- Evidence-backed findings and honest limitations

---

## 2. Dataset and Cleaning Rules

**Dataset:** Online Retail II (8 columns: Invoice, StockCode, Description, Quantity, InvoiceDate, Price, Customer ID, Country).  
**Period:** Dec 2009 – Dec 2011 (25 monthly periods).  


### Cleaning steps
1. Standardised column names.
2. Removed exact duplicate rows (raw file had 34,335 duplicates).
3. Converted types:
   - `Invoice`, `StockCode` → stripped strings
   - `Description`, `Country` → pandas string
   - `InvoiceDate` → datetime
   - `Quantity`, `Price` → numeric
   - `Customer ID` → nullable integer (`Int64`)
4. Filled missing `Description` values using the most common description for the same `StockCode` where possible. Remaining missing descriptions were left unfilled — never invented.
5. Flagged cancellations where `Invoice` starts with `C`.
6. Created `Revenue = Quantity × Price` — this is **revenue, not profit**.
7. Preserved returns and negative quantities in the full cleaned transaction dataset.
8. Created `sales_data.csv` from non-cancelled transactions with positive quantity and positive price.
9. Created `returns_data.csv` from negative-quantity transactions.
10. Retained missing `Customer ID` in general sales data, but excluded them from customer-level analysis.
11. Added time features: `Year`, `Month`, `Day`, `Hour`, `YearMonth`, `MonthStart`.

### Raw data quality
- 4,382 missing `Description` values
- 243,007 missing `Customer ID` valuesScreenshots
- No missing values in the other five columns

Outputs: `cleaned_transactions.csv`, `sales_data.csv`, `returns_data.csv`.

---

## 3. Exploratory Data Analysis (EDA)

EDA was performed on the cleaned sales dataset and visualised in the project notebook.

Key findings (also captured in `reports/findings_summary.csv`):

| Finding | Value | Source |
|---|---|---|
| Total revenue (sales only, GBP) | £19,642,692.15 | sales_data.csv |
| Total unique invoices | 39,516 | sales_data.csv |
| Total units sold (positive qty) | 11,187,774 | sales_data.csv |
| Active customers (with Customer ID) | 5,852 | sales_data.csv |
| Average order value | £497.08 | computed |
| Peak month revenue | £1,452,112.69 (2011-11) | monthly aggregation |
| Lowest month revenue | £507,783.42 (2011-02) | monthly aggregation |
| Top product | 22423 — REGENCY CAKESTAND 3 TIER — £330,590.32 | product aggregation |
| Top country | United Kingdom — £16,799,849.90 | country aggregation |
| Top customer | Customer ID 18102 — £580,987.04 | customer aggregation |

### Observations
- Revenue shows a clear **seasonal pattern**: November is the strongest month in both years, followed by October and September; February is typically the weakest.
- The **United Kingdom dominates** country revenue, as expected for a UK retailer.
- Revenue distribution across customers is **highly skewed** — a small number of customers account for a large share of revenue.
- A few products drive a disproportionate share of revenue (e.g. REGENCY CAKESTAND 3 TIER).

### Important limitation
The dataset contains **no cost, stock-on-hand, or profit fields**. Therefore **profit cannot be calculated**; all monetary figures are revenue, not profit. Currency is assumed GBP.

## 4. Machine Learning — Monthly Revenue Forecasting

### Approach
The monthly revenue series (25 monthly periods, Dec 2009 – Dec 2011) was modelled using **Linear Regression**.

Two versions were trained and compared:
1. **Original Linear Regression** — using only a `Time` trend feature.
2. **Seasonal Linear Regression** — adding cyclical seasonal features:
   - `Month_Sin = sin(2π × month / 12)`
   - `Month_Cos = cos(2π × month / 12)`

### Train/test split
- **Chronological 80/20 split** — no shuffling of monthly time-series data.
- 20 training months; **5 test months** (Aug 2011 – Dec 2011).

### Evaluation results

| Metric | Original Linear Regression | Seasonal Linear Regression |
|---|---:|---:|
| MAE | 297,757.1813 | **216,201.9474** |
| RMSE | 373,936.8067 | **263,875.7952** |
| R² | -0.5913 | **0.2076** |

### Interpretation
- The seasonal model improved MAE by ~27.4% and RMSE by ~29.4%.
- R² moved from negative (-0.5913, worse than a mean baseline) to positive (0.2076).
- **R² = 0.2076 is modest** — the model captures some signal but is not a strong forecaster.
- A **naive baseline** (repeating the last training month's revenue) was also computed in the notebook for comparison.
- Forecast output for the next three months:
  - Jan 2012: **£846,791.20**
  - Feb 2012: **£738,391.13**
  - Mar 2012: **£656,879.74**

### Residual analysis
Residuals on the 5 test months (Actual − Predicted):

| Month | Residual (GBP) |
|---|---:|
| 2011-08 | -179,813.38 |
| 2011-09 | +44,887.47 |
| 2011-10 | +86,334.49 |
| 2011-11 | +455,416.27 |
| 2011-12 | -314,558.13 |

The residuals are **not randomly scattered** — they rise then fall, with a very large positive residual in November. This indicates the smooth sine/cosine seasonal encoding does not fully capture the sharp November peak in this short series. Combined with the small 5-month test set, the model should be treated as an **indicative prototype**, not a production-grade forecast.

### Saved model
The final seasonal model was trained on the full 25-month series and saved to:
`models/stockpulse_revenue_model.pkl`  
Features used by the backend: `['Time', 'Month_Sin', 'Month_Cos']`.

---

## 5. RAG-Based Domain Assistant

### Goal
Provide a domain assistant that explains retail KPIs, inventory management concepts, pricing/promotion ideas, data dictionary terms, and the project's model notes — using **grounded document retrieval**, not fabricated facts.

### Pipeline
- **Documents:** 5 markdown files in `documents/`:
  - `01_retail_kpis.md`
  - `02_inventory_management.md`
  - `03_pricing_and_promotions.md`
  - `04_data_dictionary.md`
  - `05_model_notes.md`
- **Chunking:** `RecursiveCharacterTextSplitter` (~600 chars, 80 overlap)
- **Embeddings:** `sentence-transformers/all-MiniLM-L6-v2`
- **Vector store:** **FAISS**
- **Retriever:** top 4 chunks
- **LLM:** local **Ollama `llama3.2:3b`** via `ChatOllama`
- **Output:** answer + source filenames cited in `[filename.md]`

### Caching and performance
- Vector store and chain are cached in memory (`@lru_cache`).
- Answers for exact repeated questions are cached in a dict, so repeat questions are instant.
- Local CPU inference is slower than hosted APIs; the first request also warms up the embedding model and FAISS index.

### Safety / boundary behaviour
The assistant explicitly refuses to invent data not present in the project documents. Example verified responses:

**Question:** “Can we calculate profit from this dataset?”  
**Answer:** “No, we cannot calculate profit from this dataset. The dataset does not contain unit cost or profit margin fields... [01_retail_kpis.md]”

**Question:** “What is AOV?”  
**Answer:** “Average Order Value (AOV) is the total revenue divided by the number of unique invoices... [01_retail_kpis.md]”

**Question:** “What is a reorder point?”  
**Answer:** “A reorder point (ROP) is the stock level at which a new purchase order should be placed... ROP = (Average daily demand × Lead time in days) + Safety stock. [02_inventory_management.md]”

The assistant does **not** run live transactional queries; it answers from the project's documentation.

## 6. System Architecture
*Raw CSV*
- *Cleaning notebook* → sales_data.csv / returns_data.csv / cleaned_transactions.csv
- *EDA notebook*
- *ML notebook* → stockpulse_revenue_model.pkl

**Then**:
FastAPI backend (backend/main.py + backend/rag.py)
*Endpoints*: /health, /history, /forecast, /summary, /top-products, /top-countries, /transactions, /insights, /ask

**Then**:
React dashboard (Vite + React + Recharts)
*Sections*: Overview | Products | Countries | Transactions | Assistant



### Backend
- **FastAPI + Uvicorn**
- CORS configured for the local React dev server (`localhost:5173`)
- Loads the model from `models/stockpulse_revenue_model.pkl` at startup
- Uses `dataset/sales_data.csv` for analytics endpoints
- `/ask` calls the RAG module

### Frontend
- **Vite + React**
- **Recharts** line chart with historical revenue + forecast
- Month range filters, tabbed sections, searchable transactions table
- Assistant chat tab calling `/ask`
- Dark minimal theme with entrance/hover animations and optional floating widgets
- Assumes GBP for display

### Images 

  ![Over view](reports/screenshots/overview.png)
---
![Products](reports/screenshots/products.png)
---
 ![Assistant](reports/screenshots/assistant.png)



## 7. Reflection and Limitations (Section E)

### What the project can do
- Clean and prepare a noisy retail transaction dataset.
- Summarise revenue, orders, units, active customers, and average order value.
- Show top products, countries, and transactions with search.
- Forecast monthly revenue with a transparent seasonal linear model.
- Explain retail and inventory concepts through a grounded RAG assistant with citations.

### Evidence-backed findings
The complete findings table is saved at `reports/findings_summary.csv`. Key evidence:
- Total sales revenue: **£19,642,692.15**
- Peak month: **2011-11** at **£1,452,112.69**
- Top product: **22423 — REGENCY CAKESTAND 3 TIER** at **£330,590.32**
- Top country: **United Kingdom** at **£16,799,849.90**
- Seasonal model: **MAE £216,201.95**, **RMSE £263,875.80**, **R² 0.2076**

### Limitations
1. **No profit calculation possible.** The dataset does not include cost, stock-on-hand, or profit margin fields. All revenue figures are sales revenue, not profit.
2. **Currency assumed GBP.** The dataset does not record currency explicitly; the UK retailer context suggests GBP.
3. **Small time series.** Only 25 monthly periods; the test set has 5 months, so evaluation metrics are sensitive to individual months.
4. **Residual patterns.** Residuals are not random; November is heavily under-predicted by the linear seasonal model.
5. **Prototype-level forecast accuracy.** R² = 0.2076 is modest. The forecast should be treated as indicative only.
6. **Missing Customer IDs.** Many transactions have no Customer ID; they remain in sales totals but are excluded from customer-level analysis.
7. **RAG is local and document-grounded.** The assistant runs locally via Ollama and does not query live transactional databases; it explains concepts and project documentation only.

---

## 8. Technology Stack

- **Data science:** Python, Pandas, NumPy, Matplotlib, Seaborn
- **ML:** scikit-learn (Linear Regression, chronological split, MAE/RMSE/R²)
- **Backend:** FastAPI, Uvicorn, joblib
- **Frontend:** React (Vite), Axios, Recharts
- **RAG:** LangChain, langchain-community, langchain-ollama, sentence-transformers, FAISS, Ollama (`llama3.2:3b`)
- **Version control:** Git / GitHub

---

## 9. How to Run

### Backend
```bash
.venv\Scripts\python.exe -m uvicorn backend.main:app --reload
```
**Swagger UI**: *`http://127.0.0.1:8000/docs`*

### Frontend

- From frontend/ folder:
```bash
npm install
npm run dev
```
**Dashboard**: *`http://localhost:5173/`*

### RAG requirement
- Ollama installed and *`llama3.2:3b`* pulled:
- ollama pull *`llama3.2:3b`*

## 10. Conclusion
**Stock Pulse** Lite demonstrates a complete *end-to-end* small-business sales intelligence workflow: cleaning and exploring real retail data, building an honest and explainable monthly revenue model, exposing results through a FastAPI backend and React dashboard, and adding a local RAG assistant grounded in project documentation. The model is intentionally simple and its accuracy is modest; the project focuses on transparency, correct data handling, and clear communication of what the dataset can and cannot support.