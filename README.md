# ST0525 DBS CA1 – Online Shopping (Reviews & Comments)

## Prerequisites
- Node.js, PostgreSQL, pgAdmin

## Setup
1. `cd ecommerce`
2. `npm install`
3. In pgAdmin, create a database named `ecommerce`, then run these files in order:
   1. `CreateDbTable.sql`
   2. `SeedData.sql`
   3. `sql/review_functions_procedures.sql`
   4. `sql/comment_functions_procedures.sql`
   5. `sql/dashboard_functions.sql`
4. Update `.env` if your PostgreSQL password isn't the default
5. `npm start`, then open http://localhost:3000