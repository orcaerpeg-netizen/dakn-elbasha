import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const { Pool } = pg;

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("ERROR: DATABASE_URL is missing in .env");
    process.exit(1);
  }

  const seedPath = path.join(process.cwd(), "prisma", "production-seed.json");
  if (!fs.existsSync(seedPath)) {
    console.error("ERROR: prisma/production-seed.json not found.");
    process.exit(1);
  }

  const snapshot = JSON.parse(fs.readFileSync(seedPath, "utf8"));
  const pool = new Pool({ connectionString: url });
  const client = await pool.connect();

  const orderedTables = [
    "Branch",
    "User",
    "Specialist",
    "Service",
    "BuffetItem",
    "Offer",
    "SecurityCamera",
    "StaffDossier",
    "SystemSettings",
    "UploadedImage",
    "Product",
    "StockPurchase",
    "StockTransfer",
  ];

  try {
    await client.query("BEGIN");
    for (const tbl of orderedTables) {
      const rows = snapshot[tbl] || [];
      if (!rows.length) {
        console.log(` - ${tbl}: 0 rows (skipped)`);
        continue;
      }

      let inserted = 0;
      for (const row of rows) {
        const cols = Object.keys(row);
        const colList = cols.map((c) => `"${c}"`).join(", ");
        const placeholders = cols.map((_, i) => `$${i + 1}`).join(", ");
        const values = cols.map((c) => row[c]);

        const sql = `INSERT INTO "${tbl}" (${colList}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`;
        const res = await client.query(sql, values);
        inserted += res.rowCount ?? 0;
      }
      console.log(` + ${tbl}: inserted ${inserted}/${rows.length} master rows`);
    }
    await client.query("COMMIT");
    console.log("Production VPS seed completed cleanly!");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Seed failed:", err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

main();
