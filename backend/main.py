from pathlib import Path
from backend.rag import ask as rag_ask
from datetime import datetime
import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os
print("Starting Stock Pulse Lite API...")
# ---------------------------------------------------------------
# Paths — resolved relative to this file, so the server works
# no matter which directory you run uvicorn from.
# ---------------------------------------------------------------
BASE_DIR = Path(__file__).resolve().parent.parent
MODEL_PATH = BASE_DIR / "models" / "stockpulse_revenue_model.pkl"

# Last month present in the training data (Dec 2011).
# The Time feature is an integer index that continues from here.
LAST_TRAINING_MONTH = pd.Timestamp("2011-12-01")
LAST_TIME_INDEX = 24  # Time index of Dec 2011 (0-based, 25 months total)
FEATURES = ["Time", "Month_Sin", "Month_Cos"]

app = FastAPI(
    title="Stock Pulse Lite API",
    description="Monthly revenue forecasting for the Online Retail II dataset",
    version="1.0.0",
)

# Allow the React dev server to call the API during development.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    os.environ.get("FRONTEND_URL", ""),
],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load model once at startup
model = joblib.load(MODEL_PATH)


def build_future_features(months_ahead: int) -> tuple[pd.DataFrame, list[pd.Timestamp]]:
    """Build Time / Month_Sin / Month_Cos features for the next N months."""
    future_dates = pd.date_range(
        start=LAST_TRAINING_MONTH + pd.offsets.MonthBegin(1),
        periods=months_ahead,
        freq="MS",
    )
    future_time = np.arange(LAST_TIME_INDEX + 1, LAST_TIME_INDEX + 1 + months_ahead)
    future_month = future_dates.month

    df = pd.DataFrame({
        "Time": future_time,
        "Month_Sin": np.sin(2 * np.pi * future_month / 12),
        "Month_Cos": np.cos(2 * np.pi * future_month / 12),
    })
    return df, list(future_dates)


@app.get("/health")
def health():
    return {"status": "ok", "model_loaded": model is not None}

@app.get("/history")
def history():
    """Return historical monthly revenue from dataset/sales_data.csv."""
    sales_path = BASE_DIR / "dataset" / "sales_data.csv"
    df = pd.read_csv(sales_path, usecols=["InvoiceDate", "Revenue"])
    df["InvoiceDate"] = pd.to_datetime(df["InvoiceDate"])
    monthly = (
        df.groupby(df["InvoiceDate"].dt.to_period("M"))["Revenue"]
        .sum()
        .reset_index()
    )
    monthly.columns = ["Month", "Revenue"]
    monthly["Month"] = monthly["Month"].dt.to_timestamp()
    monthly = monthly.sort_values("Month")
    return {
        "history": [
            {"month": m.strftime("%Y-%m"), "revenue": round(float(r), 2)}
            for m, r in zip(monthly["Month"], monthly["Revenue"])
        ]
    }
    
@app.get("/forecast")
def forecast(months: int = 3):
    if not (1 <= months <= 12):
        months = 3

    future_df, future_dates = build_future_features(months)
    preds = model.predict(future_df[FEATURES])

    return {
        "model": "seasonal_linear_regression",
        "features": FEATURES,
        "forecast": [
            {
                "month": d.strftime("%Y-%m"),
                "predicted_revenue": round(float(p), 2),
            }
            for d, p in zip(future_dates, preds)
        ],
    }
@app.get("/top-products")
def top_products(limit: int = 10):
    sales_path = BASE_DIR / "dataset" / "sales_data.csv"
    df = pd.read_csv(sales_path, usecols=["StockCode", "Description", "Revenue"])
    top = (
        df.groupby(["StockCode", "Description"])["Revenue"]
        .sum()
        .reset_index()
        .sort_values("Revenue", ascending=False)
        .head(limit)
    )
    return {
        "products": [
            {
                "stock_code": str(r.StockCode),
                "description": str(r.Description),
                "revenue": round(float(r.Revenue), 2),
            }
            for r in top.itertuples()
        ]
    }


@app.get("/top-countries")
def top_countries(limit: int = 10):
    sales_path = BASE_DIR / "dataset" / "sales_data.csv"
    df = pd.read_csv(sales_path, usecols=["Country", "Revenue"])
    top = (
        df.groupby("Country")["Revenue"]
        .sum()
        .reset_index()
        .sort_values("Revenue", ascending=False)
        .head(limit)
    )
    return {
        "countries": [
            {"country": str(r.Country), "revenue": round(float(r.Revenue), 2)}
            for r in top.itertuples()
        ]
    }


@app.get("/summary")
def summary():
    sales_path = BASE_DIR / "dataset" / "sales_data.csv"
    df = pd.read_csv(sales_path, usecols=["Invoice", "Customer ID", "Quantity", "Revenue"])
    return {
        "total_revenue": round(float(df["Revenue"].sum()), 2),
        "total_orders": int(df["Invoice"].nunique()),
        "total_units": int(df["Quantity"].sum()),
        "active_customers": int(df["Customer ID"].dropna().nunique()),
        "avg_order_value": round(
            float(df.groupby("Invoice")["Revenue"].sum().mean()), 2
        ),
    }
@app.get("/transactions")
def transactions(limit: int = 50, search: str = ""):
    sales_path = BASE_DIR / "dataset" / "sales_data.csv"
    df = pd.read_csv(
        sales_path,
        usecols=["Invoice", "StockCode", "Description", "Quantity", "Price", "Revenue", "Country", "InvoiceDate"],
    )
    if search:
        mask = (
            df["StockCode"].astype(str).str.contains(search, case=False, na=False)
            | df["Description"].astype(str).str.contains(search, case=False, na=False)
            | df["Country"].astype(str).str.contains(search, case=False, na=False)
        )
        df = df[mask]
    df = df.sort_values("Revenue", ascending=False).head(limit)
    return {
        "transactions": [
            {
                "invoice": str(r.Invoice),
                "stock_code": str(r.StockCode),
                "description": str(r.Description),
                "quantity": int(r.Quantity),
                "price": round(float(r.Price), 2),
                "revenue": round(float(r.Revenue), 2),
                "country": str(r.Country),
                "date": str(r.InvoiceDate)[:10],
            }
            for r in df.itertuples()
        ]
    }
@app.get("/ask")
def ask(question: str):
    return rag_ask(question)

@app.get("/insights")
def insights():
    sales_path = BASE_DIR / "dataset" / "sales_data.csv"
    df = pd.read_csv(
        sales_path,
        usecols=["Invoice", "StockCode", "Description", "Quantity", "Revenue", "Customer ID", "Country", "InvoiceDate"],
    )
    df["InvoiceDate"] = pd.to_datetime(df["InvoiceDate"])

    monthly = (
        df.groupby(df["InvoiceDate"].dt.to_period("M"))["Revenue"]
        .sum()
        .reset_index()
    )
    monthly.columns = ["Month", "Revenue"]
    monthly["Month"] = monthly["Month"].dt.to_timestamp()

    peak_month = monthly.loc[monthly["Revenue"].idxmax()]
    low_month = monthly.loc[monthly["Revenue"].idxmin()]

    top_product = (
        df.groupby(["StockCode", "Description"])["Revenue"]
        .sum()
        .reset_index()
        .sort_values("Revenue", ascending=False)
        .iloc[0]
    )
    top_country = (
        df.groupby("Country")["Revenue"]
        .sum()
        .reset_index()
        .sort_values("Revenue", ascending=False)
        .iloc[0]
    )
    top_customer = (
        df.dropna(subset=["Customer ID"])
        .groupby("Customer ID")["Revenue"]
        .sum()
        .reset_index()
        .sort_values("Revenue", ascending=False)
        .iloc[0]
    )

    return {
        "monthly_min": round(float(monthly["Revenue"].min()), 2),
        "monthly_max": round(float(monthly["Revenue"].max()), 2),
        "monthly_avg": round(float(monthly["Revenue"].mean()), 2),
        "peak_month": {"month": peak_month["Month"].strftime("%Y-%m"), "revenue": round(float(peak_month["Revenue"]), 2)},
        "low_month": {"month": low_month["Month"].strftime("%Y-%m"), "revenue": round(float(low_month["Revenue"]), 2)},
        "best_product": {
            "stock_code": str(top_product["StockCode"]),
            "description": str(top_product["Description"]),
            "revenue": round(float(top_product["Revenue"]), 2),
        },
        "best_country": {
            "country": str(top_country["Country"]),
            "revenue": round(float(top_country["Revenue"]), 2),
        },
        "best_customer": {
            "customer_id": str(int(top_customer["Customer ID"])),
            "revenue": round(float(top_customer["Revenue"]), 2),
        },
        "total_customers": int(df["Customer ID"].dropna().nunique()),
        "avg_unit_price": round(float(df["Price"].mean()), 2),
    }