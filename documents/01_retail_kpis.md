# Retail KPIs — Definitions

## Revenue
Revenue = Quantity × Price for each transaction line.
Important: this is **revenue, not profit**. The Online Retail II dataset
contains no unit cost, stock-on-hand, or margin fields, so profit cannot
be calculated from this dataset.

## Average Order Value (AOV)
AOV = Total Revenue ÷ Number of Unique Invoices.
A higher AOV means each order is worth more; it can rise from selling
more units per order or from higher-priced items.

## Active Customers
Number of unique Customer IDs with at least one valid (non-cancelled)
purchase in the period. Missing Customer IDs are excluded from this
metric because they cannot be attributed to a known customer.

## Units Sold
Sum of positive Quantity across sales lines. Cancellations and returns
(negative quantities) are excluded from the sales dataset.

## Forecasting metrics
- **MAE (Mean Absolute Error)** — average absolute difference between
  actual and predicted revenue. Lower is better. Same units as revenue.
- **RMSE (Root Mean Squared Error)** — like MAE but penalises large
  errors more strongly. Lower is better.
- **R² (Coefficient of Determination)** — fraction of variance in the
  test-period revenue explained by the model. 1.0 is perfect; 0 means
  the model is no better than predicting the mean; negative means worse
  than the mean baseline.