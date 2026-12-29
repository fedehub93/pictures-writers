-- Add the page templates permission keys (spec: Page templates and dynamic
-- values; ADR-0057). A separate area from `pages` and from the email
-- templates' `templates`: publishing a template changes the public rendering
-- of an entire page type, a larger blast radius than editing one page.
INSERT INTO "Permission" ("id", "key", "area", "action", "updatedAt")
VALUES
  ('permission:page_templates.read', 'page_templates.read', 'page_templates', 'read', CURRENT_TIMESTAMP),
  ('permission:page_templates.create', 'page_templates.create', 'page_templates', 'create', CURRENT_TIMESTAMP),
  ('permission:page_templates.update', 'page_templates.update', 'page_templates', 'update', CURRENT_TIMESTAMP),
  ('permission:page_templates.delete', 'page_templates.delete', 'page_templates', 'delete', CURRENT_TIMESTAMP),
  ('permission:page_templates.publish', 'page_templates.publish', 'page_templates', 'publish', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

-- ADMIN receives every action; EDITOR receives the full surface in the initial
-- seed (restrictable per Installation later), as for site_layout (ADR-0037).
INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT role.id, permission.id
FROM "Role" role
CROSS JOIN "Permission" permission
WHERE role.key IN ('ADMIN', 'EDITOR')
  AND permission.key IN (
    'page_templates.read',
    'page_templates.create',
    'page_templates.update',
    'page_templates.delete',
    'page_templates.publish'
  )
ON CONFLICT DO NOTHING;
