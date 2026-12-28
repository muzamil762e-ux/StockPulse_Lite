# Inventory Management — Domain Guide

## Key concepts
- **Stock on hand** — units currently available in the warehouse.
- **Reorder point (ROP)** — the stock level at which a new purchase
  order should be placed. A common formula is:
  ROP = (Average daily demand × Lead time in days) + Safety stock.
- **Safety stock** — buffer inventory held to absorb demand variability
  and supplier delays.
- **Lead time** — days between placing a purchase order and receiving
  the goods.
- **Stockout** — demand that cannot be fulfilled because stock is zero.
  Stockouts lose revenue and can damage customer trust.
- **Overstock** — inventory held beyond what demand justifies. Ties up
  cash and risks obsolescence.

## How forecasting connects to inventory
Revenue forecasts (like the one in Stock Pulse Lite) help estimate
expected demand in future months. Planners use these forecasts to set
reorder points and safety stock levels. Forecasts are uncertain, so
safety stock should grow when forecast error (MAE/RMSE) is larger.

## Important note about this dataset
The Online Retail II dataset contains sales transactions only. It has
**no stock-on-hand figures, no supplier lead times, and no unit costs**.
Therefore Stock Pulse Lite cannot compute reorder points or profit
directly; it provides demand/revenue signals that a planner would
combine with inventory records kept elsewhere.