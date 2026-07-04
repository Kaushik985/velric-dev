// scripts/run-migration.js
// Applies a migration file as ONE statement batch, unlike apply-migration.js which
// splits on ';' and corrupts plpgsql function bodies / DO $$ blocks.
//
// Usage:
//   node scripts/run-migration.js migrations/missions_job_linkage.sql
//   node scripts/run-migration.js migrations/candidate_status_workflow.sql
//   node scripts/run-migration.js migrations/candidate_pdf_and_summaries.sql
//
// Requires .env.local with either:
//   DATABASE_URL / SUPABASE_DB_URL  (direct Postgres connection — preferred), or
//   NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (falls back to the
//   exec_sql RPC, sending the whole file in a single call).

const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: ".env.local" });

async function main() {
  const fileArg = process.argv[2];
  if (!fileArg) {
    console.error("Usage: node scripts/run-migration.js <path-to-sql-file>");
    process.exit(1);
  }
  const sqlPath = path.resolve(process.cwd(), fileArg);
  const sql = fs.readFileSync(sqlPath, "utf8");
  console.log(`Applying ${fileArg} (${sql.length} bytes) as a single batch...`);

  const dbUrl = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL;
  if (dbUrl) {
    // Direct Postgres path — handles any SQL including functions and DO blocks.
    let Client;
    try {
      ({ Client } = require("pg"));
    } catch {
      console.error(
        "The 'pg' package is not installed. Run: npm install --save-dev pg --legacy-peer-deps"
      );
      process.exit(1);
    }
    const client = new Client({ connectionString: dbUrl });
    await client.connect();
    try {
      await client.query(sql);
      console.log("✅ Migration applied via direct Postgres connection.");
    } finally {
      await client.end();
    }
    return;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    console.error(
      "Set DATABASE_URL (preferred) or NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in .env.local"
    );
    process.exit(1);
  }
  const { createClient } = require("@supabase/supabase-js");
  const supabase = createClient(supabaseUrl, serviceKey);
  const { error } = await supabase.rpc("exec_sql", { sql });
  if (error) {
    console.error("❌ exec_sql failed:", error.message);
    console.error(
      "If exec_sql rejects multi-statement batches, paste the file into the Supabase SQL editor instead."
    );
    process.exit(1);
  }
  console.log("✅ Migration applied via exec_sql RPC.");
}

main().catch((err) => {
  console.error("❌ Migration failed:", err.message);
  process.exit(1);
});
