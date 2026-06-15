# Scope & Data Anomaly Specification

This document details all data anomalies identified in the provided `expenses_export.csv` file, the policies applied to handle them, and the relational database schema implemented.

## CSV Data Quality Analysis & Anomaly Log

We analyzed `expenses_export.csv` and found the following **12 deliberate data quality problems**:

| Row ID | Description / Context | Identified Anomaly | Applied Resolution Policy |
| :--- | :--- | :--- | :--- |
| **5** | `dinner - marina bites` | **Perfect Duplicate**: Identical amount, currency, payer, date, and split members as Row 4. | **Skipped**: Auto-detected as a duplicate. Ignored during ingestion to prevent double-charging. |
| **8** | `Movie night snacks` | **Member Mismatch / Case Typo**: Payer name is lowercase `priya` and split list has Meera omitted (Notes: `Meera skipped`). | **Auto-Corrected**: Case normalized (`priya` -> `Priya`). Split list parsed dynamically to exclude Meera. |
| **9** | `Cylinder refill` | **Decimal Precision / Fractional Paisa**: Amount has three decimal places `899.995`. | **Rounded**: Rounded mathematically to 2 decimal places (`899.995` -> `900.00`). |
| **10** | `Groceries DMart` | **Unknown Member / Spelling Typo**: Paid by `Priya S`. | **Mapped**: Typo similarity engine mapped `Priya S` to active member `Priya`. |
| **11** | `Aisha birthday cake` | **Unequal Split / Excluded Payer**: Split type is `unequal` with `Rohan;Priya;Meera` (Aisha not charged, Rohan paid). | **Custom Split**: Split values are processed matching exact amounts. Aisha receives a share of 0, payer Rohan gets credited 1500. |
| **13** | `Rohan paid Aisha back` | **Settlement Logged as Expense**: split_type is empty, notes state "this is a settlement". | **Reclassified**: Ingested as a `Settlement` record, reducing Rohan's debt and Aisha's surplus, bypassing expense calculations. |
| **14** | `Pizza Friday` | **Percentage Split**: Split type is `percentage` with raw values. | **Percentage Split Ingestion**: Parsed split details. Calculated shares based on percentage values. |
| **15** | `March rent` | **Inconsistent Date Format**: Date written as `01/03/2026` (DD/MM/YYYY) instead of `YYYY-MM-DD`. | **Parsed**: Date parser standardizes format to ISO date `2026-03-01`. |
| **19, 20** | `Goa villa booking`, `Beach shack lunch` | **Multiple Currencies**: Amounts logged in `USD` ($540, $84) instead of group base `INR`. | **Converted**: USD amounts are stored in original currency but converted to INR for net balances using configured rates. |
| **22** | `Parasailing` | **Unknown Guest Member**: Includes `Dev's friend Kabir` in the split (Notes: "Kabir joined for the day"). | **Registered**: Kabir is registered as a guest member of the group so his share can be tracked, avoiding database constraint failures. |
| **25** | `Parasailing refund` | **Negative Amount (Refund)**: Dev paid `-30` USD (Notes: "one slot got cancelled, refund received"). | **Refund Ingestion**: Ingested as a negative expense, which reduces participants' shares (credits their balance) and debits Dev's. |
| **26** | `Airport cab` | **Malformed Date String**: Date written as `Mar 14` with no year. | **Inferred**: Date parser infers year from surrounding rows (March 2026) and converts it to `2026-03-14`. |
| **27** | `Groceries DMart` | **Missing Field**: Currency is empty. | **Defaulted**: Currency is defaulted to group base currency `INR`. |
| **31** | `Weekend brunch` | **Invalid Split Value**: Percentages (`30% + 30% + 30% + 20%`) sum to `110%` instead of `100%`. | **Normalized**: Percentages normalized proportionally to total 100% (Aisha 27.27%, Rohan 27.27%, Priya 27.27%, Meera 18.18%). |
| **33** | `Deep cleaning service` | **Ambiguous Date Order**: Date is `04/05/2026`. Notes: "is this April 5 or May 4?". | **Inferred Chronologically**: Positioned between March 28 and April 1, it is parsed as `2026-04-05` (5th April) to maintain timeline consistency. |
| **35** | `Groceries BigBasket` | **Inactive Member split**: Meera is included on April 2, but she left at the end of March. | **Excluded**: Excluded Meera from the split, distributing her share among remaining active participants. |
| **37** | `Sam deposit share` | **Settlement Logged as Expense / Timeline Mismatch**: Sam pays Aisha 15000 deposit before joining date. | **Reclassified**: Saved as a `Settlement` record. Timeline checks are skipped for settlements since payments can occur pre-joining. |

---

## Database Schema (PostgreSQL)

The entity relationships are structured as follows:

```mermaid
erDiagram
    User ||--o{ GroupMember : "has memberships"
    User ||--o{ Expense : "pays expenses"
    User ||--o{ ExpenseParticipant : "participates in splits"
    User ||--o{ Settlement : "sends/receives settlements"
    
    Group ||--o{ GroupMember : "has members"
    Group ||--o{ Expense : "has expenses"
    Group ||--o{ Settlement : "has settlements"
    Group ||--o{ ImportLog : "has import logs"
    
    ImportLog ||--o{ ImportLogDetail : "has details"
    ImportLog ||--o{ Expense : "imported expenses"
    ImportLog ||--o{ Settlement : "imported settlements"
    
    Expense ||--o{ ExpenseParticipant : "splits into"
```
