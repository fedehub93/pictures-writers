export const PERMISSIONS = {
  DASHBOARD_READ: "dashboard.read",
  ROLES_READ: "roles.read",
  ROLES_MANAGE: "roles.manage",
  USERS_READ: "users.read",
  USERS_CREATE: "users.create",
  USERS_UPDATE: "users.update",
  USERS_DELETE: "users.delete",
  USERS_MANAGE: "users.manage",
  POSTS_READ: "posts.read",
  POSTS_CREATE: "posts.create",
  POSTS_UPDATE: "posts.update",
  POSTS_DELETE: "posts.delete",
  POSTS_PUBLISH: "posts.publish",
  CATEGORIES_READ: "categories.read",
  CATEGORIES_CREATE: "categories.create",
  CATEGORIES_UPDATE: "categories.update",
  CATEGORIES_DELETE: "categories.delete",
  CATEGORIES_PUBLISH: "categories.publish",
  TAGS_READ: "tags.read",
  TAGS_CREATE: "tags.create",
  TAGS_UPDATE: "tags.update",
  TAGS_DELETE: "tags.delete",
  TAGS_PUBLISH: "tags.publish",
  PAGES_READ: "pages.read",
  PAGES_CREATE: "pages.create",
  PAGES_UPDATE: "pages.update",
  PAGES_DELETE: "pages.delete",
  PAGES_PUBLISH: "pages.publish",
  SITE_LAYOUT_READ: "site_layout.read",
  SITE_LAYOUT_UPDATE: "site_layout.update",
  SITE_LAYOUT_PUBLISH: "site_layout.publish",
  PAGE_TEMPLATES_READ: "page_templates.read",
  PAGE_TEMPLATES_CREATE: "page_templates.create",
  PAGE_TEMPLATES_UPDATE: "page_templates.update",
  PAGE_TEMPLATES_DELETE: "page_templates.delete",
  PAGE_TEMPLATES_PUBLISH: "page_templates.publish",
  PRODUCTS_READ: "products.read",
  PRODUCTS_CREATE: "products.create",
  PRODUCTS_UPDATE: "products.update",
  PRODUCTS_DELETE: "products.delete",
  PRODUCTS_PUBLISH: "products.publish",
  MEDIA_READ: "media.read",
  MEDIA_CREATE: "media.create",
  MEDIA_UPDATE: "media.update",
  MEDIA_DELETE: "media.delete",
  AUTHORS_READ: "authors.read",
  REVIEWS_READ: "reviews.read",
  REVIEWS_MANAGE: "reviews.manage",
  PRODUCT_CATEGORIES_READ: "product-categories.read",
  PRODUCT_CATEGORIES_CREATE: "product-categories.create",
  PRODUCT_CATEGORIES_UPDATE: "product-categories.update",
  PRODUCT_CATEGORIES_DELETE: "product-categories.delete",
  CUSTOMERS_READ: "customers.read",
  CUSTOMERS_CREATE: "customers.create",
  CUSTOMERS_UPDATE: "customers.update",
  CUSTOMERS_DELETE: "customers.delete",
  ORDERS_READ: "orders.read",
  ORDERS_CREATE: "orders.create",
  ORDERS_UPDATE: "orders.update",
  ORDERS_DELETE: "orders.delete",
  ORDERS_MANAGE: "orders.manage",
  SUBMISSIONS_READ: "submissions.read",
  SUBMISSIONS_CREATE: "submissions.create",
  SUBMISSIONS_UPDATE: "submissions.update",
  SUBMISSIONS_DELETE: "submissions.delete",
  AUDIENCES_READ: "audiences.read",
  AUDIENCES_MANAGE: "audiences.manage",
  CONTACTS_READ: "contacts.read",
  CONTACTS_MANAGE: "contacts.manage",
  TEMPLATES_READ: "templates.read",
  TEMPLATES_MANAGE: "templates.manage",
  SINGLE_SENDS_READ: "single-sends.read",
  SINGLE_SENDS_MANAGE: "single-sends.manage",
  EMAIL_SETTINGS_READ: "email-settings.read",
  EMAIL_SETTINGS_MANAGE: "email-settings.manage",
  EMAIL_ACCOUNTS_READ: "email-accounts.read",
  EMAIL_ACCOUNTS_MANAGE: "email-accounts.manage",
  SETTINGS_READ: "settings.read",
  SETTINGS_UPDATE: "settings.update",
  WIDGETS_READ: "widgets.read",
  WIDGETS_MANAGE: "widgets.manage",
  ADS_READ: "ads.read",
  ADS_MANAGE: "ads.manage",
  CAMPAIGNS_READ: "campaigns.read",
  CAMPAIGNS_MANAGE: "campaigns.manage",
  AD_CAMPAIGNS_READ: "ad-campaigns.read",
  AD_CAMPAIGNS_MANAGE: "ad-campaigns.manage",
  AD_BLOCKS_MANAGE: "ad-blocks.manage",
  AD_ITEMS_MANAGE: "ad-items.manage",
  LANGUAGES_READ: "languages.read",
  LANGUAGES_MANAGE: "languages.manage",
  FORMS_READ: "forms.read",
  FORMS_MANAGE: "forms.manage",
  AUTOMATIONS_READ: "automations.read",
  AUTOMATIONS_WRITE: "automations.write",
  MAIL_READ: "mail.read",
  MAIL_MANAGE: "mail.manage",
  INTEGRATIONS_READ: "integrations.read",
  INTEGRATIONS_MANAGE: "integrations.manage",
} as const;

export type PermissionKey = string;

export const hasPermission = (
  permissionKeys: readonly string[],
  requiredPermission: string,
) => permissionKeys.includes(requiredPermission);

const AREA_ALIASES: Record<string, string> = {
  mailSettings: "email-settings",
  emailAccounts: "email-accounts",
  submissions: "submissions",
  singleSends: "single-sends",
  productCategories: "product-categories",
  scheduler: "posts",
  siteRegions: "site_layout",
  pageTemplates: "page_templates",
};

const READ_OPERATIONS = new Set([
  "get",
  "getMany",
  "getOne",
  "getLastByRootId",
  "getPublishedByIds",
  "getPaginated",
  "getCalendarEvents",
  "getCatalog",
  "getFilteredContactCount",
  "getContactCount",
  "getContactsGrowth",
]);

export const getProcedurePermission = (path: string): string => {
  const [rawArea, operation = ""] = path.split(".");
  const area = AREA_ALIASES[rawArea] ?? rawArea;

  // The dashboard area is read-only: `dashboard.read` gates viewing it and
  // saving one's own layout. There is no dashboard.manage.
  if (area === "dashboard") {
    return `${area}.read`;
  }

  // Site layout has no create action: a region root is created on demand when
  // the admin opens its editor, so creating is part of the update surface.
  if (area === "site_layout" && operation === "create") {
    return `${area}.update`;
  }

  if (READ_OPERATIONS.has(operation) || operation.startsWith("get")) {
    return `${area}.read`;
  }
  if (
    ["publish", "unpublish"].includes(operation) ||
    (area === "posts" &&
      ["schedule", "reschedule", "cancelSchedule"].includes(operation))
  ) {
    return `${area}.publish`;
  }
  if (operation.startsWith("create")) {
    return `${area}.create`;
  }
  if (operation.startsWith("update")) {
    return `${area}.update`;
  }
  if (operation.startsWith("remove") || operation.startsWith("delete")) {
    return `${area}.delete`;
  }

  return `${area}.manage`;
};

export const getProcedurePermissions = (path: string) => {
  const required = getProcedurePermission(path);
  return getPermissionAlternatives(required);
};

export const getPermissionAlternatives = (permission: PermissionKey) => {
  const [area, action] = permission.split(".");
  return action === "read" || action === "publish"
    ? [permission]
    : [...new Set([permission, `${area}.manage`])];
};
