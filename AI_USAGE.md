# AI Usage Log

This document details the usage of AI tools during the development of the Shared Expenses App, listing important prompts and three concrete cases where the AI made errors, along with the fixes applied.

## AI Tools Used
* **Model**: Google Gemini 3.5 Flash (High) via Antigravity coding assistant.

---

## Important Prompts
1. **Initial Planning Prompt**:
   *"Build a full-stack Shared Expenses App exactly according to the Spreetail assignment... Before generating any code, first analyze the provided expenses_export.csv file and identify all anomalies..."*
2. **Prisma Generation Prompt**:
   *"I will generate the Prisma Client code so that we can write TypeScript code with autocomplete and compilation safety."*
3. **Dashboard Prompt**:
   *"I will create the frontend Dashboard.tsx page to display aggregate statistics (total expenses, members, recent transactions, import logs, and current balances across groups)."*

---

## Error Logs & Corrections

Here are three concrete cases where the AI output was corrected:

### Case 1: Prisma v7 Schema Deprecations
* **What the AI did**: The AI defined the connection URL in the `schema.prisma` file:
  ```prisma
  datasource db {
    provider = "postgresql"
    url      = env("DATABASE_URL")
  }
  ```
* **Why it was wrong**: Prisma v7 does not support `url` inside `schema.prisma`. Running `npx prisma generate` threw validation error `P1012`.
* **Fix applied**: The database connection URL was removed from `schema.prisma` and configured in the new `prisma.config.ts` loader file:
  ```typescript
  export default defineConfig({
    schema: "prisma/schema.prisma",
    datasource: {
      url: process.env["DATABASE_URL"],
    },
  });
  ```

### Case 2: `write_to_file` Tool Validation Error
* **What the AI did**: When writing `tailwind.config.js`, the AI passed the `ArtifactMetadata` property.
* **Why it was wrong**: The system limits `ArtifactMetadata` to files inside the `<appDataDir>\brain\<conversation-id>/` artifacts directory. Using it for project files in `c:\Users\HP\OneDrive\Desktop\Company` threw a path validation error.
* **Fix applied**: Re-called the `write_to_file` tool without the `ArtifactMetadata` argument for project source code files, restricting metadata to actual reports/task logs.

### Case 3: Initial File Path Search Failures
* **What the AI did**: The AI attempted to locate the CSV file using recursive PowerShell searches on `C:\Users\HP`.
* **Why it was wrong**: PowerShell's `Get-ChildItem` skipped the `OneDrive\Desktop` junction points and symlinks under standard recursion, reporting that no CSV files existed.
* **Fix applied**: Manually expanded the search scope to target `C:\Users\HP\OneDrive\Desktop` directly, allowing the AI to trace the project location and reconstruct the CSV accurately from screenshots.
