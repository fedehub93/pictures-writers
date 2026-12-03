# 06: Scheduling without an external cron

**What to build:** Scheduled publication and automations run inside the container. A pump starts
with the application, has an immediate tick, an unref'd timer, a single global handle and
per-tick error isolation, and can be switched off with one environment variable. A cron
automation fires at most once per scheduled interval even when two ticks overlap. Terminal
scheduler and automation history is pruned after a retention window held in settings.

**Blocked by:** 03 (The compose contract).

**Status:** ready-for-agent

**Production:** The external cron jobs stay configured until the pump is verified in production
and are then removed; the existing leases make the overlap safe. Retention deletes only terminal
rows older than the window.

- [ ] A scheduled post publishes within the pump interval with no external job configured.
- [ ] An automation with a wait resumes and completes across ticks.
- [ ] Two concurrent ticks enqueue one cron run, not two.
- [ ] A failing tick is logged and the next tick still runs.
- [ ] The pump can be turned off by environment, and the protected endpoints keep working for a manual trigger.
- [ ] Terminal history older than the retention window is deleted in bounded batches, and the window is editable in settings.
- [ ] Documentation that instructs the operator to configure an external cron is rewritten.
