# Online Retail II — Data Dictionary

## Columns
- **Invoice** — invoice number. A leading 'C' indicates a cancellation.
- **StockCode** — product code (5–6 characters).
- **Description** — product name (may be missing for a few lines).
- **Quantity** — units on the line. Negative values indicate returns.
- **InvoiceDate** — date and time of the transaction.
- **Price** — unit price in GBP.
- **Customer ID** — numeric customer identifier. Missing for guest
  checkouts.
- **Country** — customer country.

## Cleaning rules used in Stock Pulse Lite
1. Exact duplicate rows removed.
2. Invoice and StockCode converted to stripped strings.
3. InvoiceDate parsed as datetime; Quantity and Price numeric.
4. Missing Description filled from the most common description for the
   same StockCode where possible (never invented).
5. Cancellations flagged where Invoice starts with 'C'.
6. `Revenue = Quantity × Price` (revenue, not profit).
7. **sales_data.csv** — non-cancelled, positive quantity, positive price.
8. **returns_data.csv** — negative quantity lines.
9. Missing Customer IDs kept in sales data but excluded from
   customer-level analysis.
10. Time features added: Year, Month, Day, Hour, YearMonth, MonthStart.

## What this dataset does NOT contain
- No unit cost or profit margin
- No stock-on-hand or inventory levels
- No supplier or lead-time data
- No marketing campaign attributes

Currency is assumed GBP (UK retailer).