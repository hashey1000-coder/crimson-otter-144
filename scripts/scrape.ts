import { runAllScrapers } from "../src/lib/scrapers";
import { PLAUSIBLE_MAX_MINUTES } from "../src/lib/scrapers/record-reading";
import { getDb } from "../src/lib/db";

async function main() {
  console.log(`[${new Date().toISOString()}] Starting scrape…`);
  const db = getDb();

  const results = await runAllScrapers();

  let totalUpdated = 0;
  let totalErrors = 0;
  for (const r of results) {
    console.log(`  ${r.success ? "✓" : "✗"} ${r.source}: ${r.hospitalsUpdated} with a live figure`);
    for (const e of r.errors) console.error(`    Error: ${e}`);
    totalUpdated += r.hospitalsUpdated;
    totalErrors += r.errors.length;
  }

  // Keep 7 days of history.
  const pruned = db.prepare("DELETE FROM wait_readings WHERE scraped_at < datetime('now', '-7 days')").run();
  console.log(`  Pruned ${pruned.changes} old readings`);
  const bad = db.prepare("DELETE FROM wait_readings WHERE wait_minutes > ?").run(PLAUSIBLE_MAX_MINUTES);
  if (bad.changes > 0) console.log(`  Purged ${bad.changes} implausible readings`);

  const counts = db
    .prepare(
      `SELECT h.region, COUNT(*) AS total,
              SUM(CASE WHEN EXISTS (SELECT 1 FROM wait_readings r WHERE r.hospital_id = h.id AND r.wait_minutes IS NOT NULL AND r.scraped_at > datetime('now','-2 hours')) THEN 1 ELSE 0 END) AS live
       FROM hospitals h GROUP BY h.region ORDER BY h.region`
    )
    .all() as { region: string; total: number; live: number }[];
  for (const c of counts) console.log(`  ${c.region}: ${c.live}/${c.total} with a live figure`);

  console.log(`[${new Date().toISOString()}] Done — ${totalUpdated} live figures, ${totalErrors} errors`);
  db.pragma("wal_checkpoint(TRUNCATE)");
  db.close();
  process.exit(results.every((r) => !r.success) ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
