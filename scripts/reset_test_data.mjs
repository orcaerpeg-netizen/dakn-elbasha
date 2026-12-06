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

  const pool = new Pool({ connectionString: url });
  const client = await pool.connect();

  try {
    console.log("Cleaning demo/transactional records and warehouse inventory...");
    await client.query("BEGIN");

    const wipeTables = [
      "ApprovalRequest",
      "DiscountRequest",
      "BuffetOrder",
      "OwnerLedgerEntry",
      "TreasuryExpense",
      "CashShift",
      "AttendanceRecord",
      "SpecialistLedger",
      "Ticket",
      "Booking",
      "Customer",
      "ChatMessage",
      "JobApplication",
      "MaterialConsumptionLog",
      "StockTransfer",
      "StockPurchase",
      "Product",
    ];

    for (const tbl of wipeTables) {
      const res = await client.query(`DELETE FROM "${tbl}"`);
      console.log(` - Cleared ${tbl}: ${res.rowCount ?? 0} rows removed`);
    }

    await client.query(`UPDATE "Specialist" SET "status" = 'AVAILABLE', "statusReason" = NULL`);
    await client.query("COMMIT");
    console.log("Database demo data & test inventory cleared cleanly.");

    // Export structural master tables for clean Hostinger VPS initialization
    const masterTables = [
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
    ];

    const seedSnapshot = {};
    for (const tbl of masterTables) {
      const r = await client.query(`SELECT * FROM "${tbl}"`);
      seedSnapshot[tbl] = r.rows;
      console.log(` + Exported ${tbl}: ${r.rows.length} rows`);
    }

    const outPath = path.join(process.cwd(), "prisma", "production-seed.json");
    fs.writeFileSync(outPath, JSON.stringify(seedSnapshot, null, 2), "utf8");
    console.log(`Saved clean production master seed to: ${outPath}`);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Cleanup failed:", err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

main();
