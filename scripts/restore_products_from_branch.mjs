import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const { Pool } = pg;

async function main() {
  const sourceUrl = process.env.RESTORE_DATABASE_URL || process.argv[2];
  const targetUrl = process.env.DATABASE_URL;

  if (!sourceUrl || !targetUrl) {
    console.error(
      "Usage: RESTORE_DATABASE_URL='postgresql://...' node scripts/restore_products_from_branch.mjs"
    );
    process.exit(1);
  }

  const srcPool = new Pool({ connectionString: sourceUrl, ssl: { rejectUnauthorized: false } });
  const dstPool = new Pool({
    connectionString: targetUrl,
    ...(targetUrl.includes("localhost") || targetUrl.includes("127.0.0.1")
      ? {}
      : { ssl: { rejectUnauthorized: false } }),
  });

  const src = await srcPool.connect();
  const dst = await dstPool.connect();

  try {
    const tables = ["Product", "StockPurchase", "StockTransfer"];
    const restored = {};

    await dst.query("BEGIN");
    for (const tbl of tables) {
      const r = await src.query(`SELECT * FROM "${tbl}"`);
      restored[tbl] = r.rows;
      let count = 0;
      for (const row of r.rows) {
        const cols = Object.keys(row);
        const colList = cols.map((c) => `"${c}"`).join(", ");
        const placeholders = cols.map((_, i) => `$${i + 1}`).join(", ");
        const values = cols.map((c) => row[c]);
        const sql = `INSERT INTO "${tbl}" (${colList}) VALUES (${placeholders}) ON CONFLICT ("id") DO UPDATE SET ${cols
          .filter((c) => c !== "id")
          .map((c) => `"${c}" = EXCLUDED."${c}"`)
          .join(", ")}`;
        const ins = await dst.query(sql, values);
        count += ins.rowCount ?? 0;
      }
      console.log(` + Restored ${tbl}: ${count} rows`);
    }
    await dst.query("COMMIT");

    const seedPath = path.join(process.cwd(), "prisma", "production-seed.json");
    if (fs.existsSync(seedPath)) {
      const existing = JSON.parse(fs.readFileSync(seedPath, "utf8"));
      existing.Product = restored.Product;
      existing.StockPurchase = restored.StockPurchase;
      existing.StockTransfer = restored.StockTransfer;
      fs.writeFileSync(seedPath, JSON.stringify(existing, null, 2), "utf8");
      console.log(`Updated ${seedPath} with restored inventory!`);
    }
  } catch (err) {
    await dst.query("ROLLBACK").catch(() => {});
    console.error("Restore failed:", err);
    process.exit(1);
  } finally {
    src.release();
    dst.release();
    await srcPool.end();
    await dstPool.end();
  }
}

main();
