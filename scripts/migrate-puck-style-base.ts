import "dotenv/config";

import { migrateStyleBaseDocuments } from "@/puck/migrations/migrate-style-base-documents";

/**
 * One-off developer utility: convert stored Puck documents from top-level
 * responsive style props to the state-first `styles.base` shape.
 *
 * Usage:
 *   npm run puck:migrate-style-base:dry-run
 *   npm run puck:migrate-style-base
 *
 * Run the applying command only after deploying the code that reads
 * `styles.base` (and before deploying the change that removes the legacy read
 * fallback). Direct database writes do not call `revalidatePath`, so restart
 * the application container after migrating to clear cached Puck output. See
 * docs/self-hosting/08-operations-runbook.md §2.6.
 *
 * Both commands read whichever `DATABASE_URL` the loaded environment provides.
 * The dry run writes nothing and prints the report; it lives in its own npm
 * script because npm consumes a `--dry-run` argument passed after `--` itself.
 */
async function main() {
  const dryRun =
    process.argv.includes("--dry-run") ||
    process.env.PUCK_STYLE_BASE_DRY_RUN === "1";
  const report = await migrateStyleBaseDocuments({
    dryRun,
    onProgress: (line) => console.log(line),
  });

  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
