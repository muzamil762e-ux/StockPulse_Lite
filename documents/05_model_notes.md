# Stock Pulse Lite — Model Notes

## Chosen model
**Seasonal Linear Regression** on monthly revenue.

### Features
- **Time** — integer month index (0 for Dec 2009, 24 for Dec 2011)
- **Month_Sin** — sin(2π · month / 12)
- **Month_Cos** — cos(2π · month / 12)

### Split
Chronological 80/20 split: 20 training months, 5 test months
(Aug 2011 – Dec 2011). No shuffling.

### Results on the test set
- MAE = 216,201.95
- RMSE = 263,875.80
- R² = 0.2076

### Comparison
The original time-only linear regression gave MAE 297,757.18,
RMSE 373,936.81, R² = −0.5913 (worse than a mean baseline). The
seasonal version improved MAE by ~27% and RMSE by ~29%, moving R²
into positive territory.

### Limitations
- Only 25 monthly periods total; the test set has 5 months, so metric
  variance is large.
- Residuals on the test months are not random: the model under-predicted
  August and over-predicted November (+455k) before under-predicting
  December.
- Sine/cosine seasonal encoding is smooth and cannot capture a sharp
  November peak perfectly.
- Results should be treated as an indicative prototype, not a reliable
  production forecast.