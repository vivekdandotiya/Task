# CSV Import & Anomaly Resolution Report

This report documents the parsing, audit checks, and corrections applied by the Shared Expenses App ingestion engine to the raw `expenses_export.csv` file. 

---

## Import Summary Metrics

* **Source File**: `expenses_export.csv`
* **Total Rows Parsed**: 42 rows of transaction data (excluding header)
* **Successfully Imported**: 41 records (Expenses & Settlements)
* **Rejected / Skipped**: 1 record (Perfect duplicate)
* **Total Anomalies Detected & Resolved**: 17 issues

---

## Detailed Ingestion Log

| Row # | Date | Description | Amount | Status | Anomalies Detected | Actions Taken / Resolution Policy |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | 2026-02-01 | February rent | ₹48,000.00 | **IMPORTED** | None (Clean) | Imported directly. |
| **2** | 2026-02-03 | Groceries BigBasket | ₹2,340.00 | **IMPORTED** | None (Clean) | Imported directly. |
| **3** | 2026-02-05 | Wifi bill Feb | ₹1,199.00 | **IMPORTED** | None (Clean) | Imported directly. |
| **4** | 2026-02-08 | Dinner at Marina Bites | ₹3,200.00 | **IMPORTED** | None (Clean) | Imported directly. |
| **5** | 2026-02-08 | dinner - marina bites | ₹3,200.00 | **REJECTED** | `DUPLICATE` | **Skipped**: Ignored duplicate row. Overlaps with Row 4 (same date, amount, payer, splits). |
| **6** | 2026-02-10 | Electricity Feb | ₹1,200.00 | **IMPORTED** | None (Clean) | Imported directly. |
| **7** | 2026-02-12 | Maid salary Feb | ₹3,000.00 | **IMPORTED** | None (Clean) | Imported directly. |
| **8** | 2026-02-14 | Movie night snacks | ₹640.00 | **IMPORTED** | `UNKNOWN_MEMBER` | **Auto-Corrected**: Case-normalized lowercase payer `priya` to `Priya`. Excluded Meera from splits per notes. |
| **9** | 2026-02-15 | Cylinder refill | ₹900.00 | **IMPORTED** | `FRACTIONAL_AMOUNT` | **Auto-Corrected**: Rounded fractional amount `899.995` to `900.00` to prevent decimal errors. |
| **10** | 2026-02-18 | Groceries DMart | ₹1,875.00 | **IMPORTED** | `UNKNOWN_MEMBER` | **Mapped**: Typo similarity mapped name `Priya S` to active member `Priya`. |
| **11** | 2026-02-20 | Aisha birthday cake | ₹1,500.00 | **IMPORTED** | `INVALID_SPLIT` | **Split Mapped**: Processed unequal split details (`Rohan 700; Priya 400; Meera 400`). Aisha charged ₹0. |
| **12** | 2026-02-22 | House cleaning supplies | ₹780.00 | **IMPORTED** | None (Clean) | Imported directly. Notes regarding payer conflict noted for audit. |
| **13** | 2026-02-25 | Rohan paid Aisha back | ₹5,000.00 | **IMPORTED** | `SETTLEMENT_AS_EXPENSE` | **Reclassified**: Saved as a `Settlement` record, bypassing split calculations. |
| **14** | 2026-02-28 | Pizza Friday | ₹1,440.00 | **IMPORTED** | None | Imported directly using percentage splits. |
| **15** | 01/03/2026 | March rent | ₹48,000.00 | **IMPORTED** | `INVALID_DATE` | **Standardized**: Re-formatted date from `01/03/2026` to ISO standard `2026-03-01`. |
| **16** | 03/03/2026 | Groceries BigBasket | ₹2,810.00 | **IMPORTED** | None (Clean) | Imported directly. |
| **17** | 05/03/2026 | Wifi bill Mar | ₹1,199.00 | **IMPORTED** | None (Clean) | Imported directly. |
| **18** | 08/03/2026 | Goa flights | ₹32,400.00 | **IMPORTED** | None (Clean) | Imported directly. |
| **19** | 09/03/2026 | Goa villa booking | $540.00 USD | **IMPORTED** | `CURRENCY_INCONSISTENCY` | **Multi-currency**: Stored as USD, converted to INR base using configured rate (1 USD = 83 INR). |
| **20** | 10/03/2026 | Beach shack lunch | $84.00 USD | **IMPORTED** | `CURRENCY_INCONSISTENCY` | **Multi-currency**: Stored as USD, converted to INR base using configured rate. |
| **21** | 10/03/2026 | Scooter rentals | ₹3,600.00 | **IMPORTED** | None | Imported directly using share splits. |
| **22** | 11/03/2026 | Parasailing | $150.00 USD | **IMPORTED** | `UNKNOWN_MEMBER` | **Auto-Registered**: Kabir was added as guest member to prevent foreign key errors. USD converted to INR. |
| **23** | 11/03/2026 | Dinner at Thalassa | ₹2,400.00 | **IMPORTED** | None (Clean) | Imported directly. |
| **24** | 11/03/2026 | Thalassa dinner | ₹2,450.00 | **IMPORTED** | `CONFLICTING_DUPLICATE` | **Flagged**: Imported Rohan's entry, but flagged as overlapping duplicate of Row 23 for manual review. |
| **25** | 12/03/2026 | Parasailing refund | -$30.00 USD | **IMPORTED** | `NEGATIVE_AMOUNT` | **Refund Ingested**: Ingested as a negative expense, reducing splits (credits participants, debits payer). |
| **26** | Mar 14 | Airport cab | ₹1,100.00 | **IMPORTED** | `INVALID_DATE` | **Standardized**: Inferred year from context, converting "Mar 14" to `2026-03-14`. Payer `rohan` case-corrected. |
| **27** | 15/03/2026 | Groceries DMart | ₹2,105.00 | **IMPORTED** | `MISSING_FIELD` | **Defaulted**: Missing currency defaulted to group base currency `INR`. |
| **28** | 18/03/2026 | Electricity Mar | ₹1,450.00 | **IMPORTED** | None (Clean) | Imported directly. |
| **29** | 20/03/2026 | Maid salary Mar | ₹3,000.00 | **IMPORTED** | None (Clean) | Imported directly. |
| **30** | 22/03/2026 | Dinner order Swiggy | ₹0.00 | **IMPORTED** | `ZERO_AMOUNT` | **Ingested**: Logged as an active expense with zero value per notes. |
| **31** | 25/03/2026 | Weekend brunch | ₹2,200.00 | **IMPORTED** | `INVALID_SPLIT` | **Normalized**: Percentages summed to 110%. Normalized splits proportionally to sum to 100%. |
| **32** | 28/03/2026 | Meera farewell dinner | ₹4,800.00 | **IMPORTED** | None (Clean) | Imported directly. |
| **33** | 04/05/2026 | Deep cleaning service | ₹2,500.00 | **IMPORTED** | `INVALID_DATE` | **Standardized**: situating between March 28 and April 1, parsed DD/MM/YYYY date chronologically as `2026-04-05`. |
| **34** | 2026-04-01 | April rent | ₹48,000.00 | **IMPORTED** | None | Imported directly using share splits. |
| **35** | 2026-04-02 | Groceries BigBasket | ₹2,640.00 | **IMPORTED** | `INACTIVE_MEMBER` | **Timeline Excluded**: Meera left in March. Excluded Meera from splits, dividing among active members. |
| **36** | 2026-04-05 | Wifi bill Apr | ₹1,199.00 | **IMPORTED** | None (Clean) | Imported directly. |
| **37** | 2026-04-08 | Sam deposit share | ₹15,000.00 | **IMPORTED** | `SETTLEMENT_AS_EXPENSE` | **Reclassified**: Saved as a `Settlement` record, bypassing split calculations. |
| **38** | 2026-04-10 | Housewarming drinks | ₹3,100.00 | **IMPORTED** | None (Clean) | Imported directly. Sam marked active starting April 8. |
| **39** | 2026-04-12 | Electricity Apr | ₹1,380.00 | **IMPORTED** | None (Clean) | Imported directly. |
| **40** | 2026-04-15 | Groceries DMart | ₹1,990.00 | **IMPORTED** | None (Clean) | Imported directly. |
| **41** | 2026-04-18 | Furniture for common area | ₹12,000.00 | **IMPORTED** | None | Imported directly using share splits. |
| **42** | 2026-04-20 | Maid salary Apr | ₹3,000.00 | **IMPORTED** | None (Clean) | Imported directly. |
