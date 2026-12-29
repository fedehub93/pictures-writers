import { createTRPCRouter } from "../init";

import { audiencesRouter } from "@/modules/mails/audiences/server/procedures";
import { automationsRouter } from "@/modules/automations/server/procedures";
import { credentialsRouter } from "@/modules/automations/credentials/server/procedures";
import { categoriesRouter } from "@/modules/blog/categories/server/procedures";
import { customersRouter } from "@/modules/shop/customers/server/procedures";
import { dashboardRouter } from "@/modules/dashboard/server/procedures";
import { emailAccountsRouter } from "@/modules/mails/accounts/server/procedures";
import { integrationsRouter } from "@/modules/integrations/server/procedures";
import { contactsRouter } from "@/modules/mails/contacts/server/procedures";
import { conversationsRouter } from "@/modules/mails/conversations/server/procedures";
import { formsRouter } from "@/modules/forms/server/procedures";
import { formSubmissionsRouter } from "@/modules/forms/submissions/server/procedures";
import { mediaRouter } from "@/modules/media/server/procedures";
import { ordersRouter } from "@/modules/shop/orders/server/procedures";
import { pageTemplatesRouter } from "@/modules/templates/server/procedures";
import { productCategoriesRouter } from "@/modules/shop/product-categories/server/procedures";
import { productsRouter } from "@/modules/shop/products/server/procedures";
import { pagesRouter } from "@/modules/pages/server/procedures";
import { siteRegionsRouter } from "@/modules/site-regions/server/procedures";
import { postsRouter } from "@/modules/blog/posts/server/procedures";
import { reviewsRouter } from "@/modules/reviews/server/procedures";
import { schedulerRouter } from "@/modules/scheduler/server/procedures";
import { settingsRouter } from "@/modules/mails/settings/server/procedures";
import { singleSendsRouter } from "@/modules/mails/single-sends/server/procedures";
import { tagsRouter } from "@/modules/blog/tags/server/procedures";
import { templatesRouter } from "@/modules/mails/templates/server/procedures";
import { rolesRouter } from "@/modules/roles/server/procedures";
import { usersRouter } from "@/modules/users/server/procedures";

export const appRouter = createTRPCRouter({
  audiences: audiencesRouter,
  automations: automationsRouter,
  credentials: credentialsRouter,
  categories: categoriesRouter,
  contacts: contactsRouter,
  conversations: conversationsRouter,
  customers: customersRouter,
  dashboard: dashboardRouter,
  emailAccounts: emailAccountsRouter,
  forms: formsRouter,
  integrations: integrationsRouter,
  mailSettings: settingsRouter,
  media: mediaRouter,
  orders: ordersRouter,
  pageTemplates: pageTemplatesRouter,
  pages: pagesRouter,
  posts: postsRouter,
  productCategories: productCategoriesRouter,
  products: productsRouter,
  reviews: reviewsRouter,
  roles: rolesRouter,
  users: usersRouter,
  scheduler: schedulerRouter,
  singleSends: singleSendsRouter,
  siteRegions: siteRegionsRouter,
  submissions: formSubmissionsRouter,
  tags: tagsRouter,
  templates: templatesRouter,
});

// export type definition of API
export type AppRouter = typeof appRouter;
