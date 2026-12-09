/**
 * Next.js instrumentation hook.
 *
 * Starts the in-process scheduler pump so scheduled publication and automations
 * run inside the container, with no external cron to configure. It is on by
 * default and can be turned off with `SCHEDULER_PUMP=off`; the protected
 * `/api/scheduler/run/` and `/api/automations/run/` endpoints keep working for a
 * manual trigger either way.
 *
 * Only the Node.js runtime has the database client and the timers the pump
 * needs. Next.js skips `register` during `next build`, so the pump never runs
 * against the disposable build database.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  const { isPumpEnabled, startSchedulerPump } = await import(
    "./modules/scheduler/server/pump"
  );

  if (!isPumpEnabled()) {
    return;
  }

  startSchedulerPump();
}
