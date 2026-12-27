from pathlib import Path
from datetime import datetime
import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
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
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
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