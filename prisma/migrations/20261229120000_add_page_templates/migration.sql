-- Page templates (ADR-0057): a TemplateRoot/TemplateVersion pair on the
-- Site-region precedent, plus the scoped TemplateAssignment rule table.
-- Nothing reads these tables yet: this migration is the storage foundation.

-- CreateEnum
CREATE TYPE "TemplatePageType" AS ENUM ('POST_DETAIL', 'PRODUCT_DETAIL', 'POST_CATEGORY_ARCHIVE', 'PRODUCT_CATEGORY_ARCHIVE');

-- CreateEnum
CREATE TYPE "TemplateAssignmentScope" AS ENUM ('TYPE_DEFAULT', 'CATEGORY', 'ENTITY');

-- CreateTable
CREATE TABLE "TemplateRoot" (
    "id" TEXT NOT NULL,
    "pageType" "TemplatePageType" NOT NULL,
    "name" TEXT NOT NULL,
    "firstPublishedAt" TIMESTAMP(3),
    "currentVersionId" TEXT,
    "liveVersionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TemplateRoot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TemplateVersion" (
    "id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "puckData" JSONB,
    "rootId" TEXT NOT NULL,
    "userId" TEXT,
    "publishedAt" TIMESTAMP(3),
    "scheduledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TemplateVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TemplateAssignment" (
    "id" TEXT NOT NULL,
    "pageType" "TemplatePageType" NOT NULL,
    "scope" "TemplateAssignmentScope" NOT NULL,
    "templateRootId" TEXT NOT NULL,
    "postCategoryId" TEXT,
    "productCategoryId" TEXT,
    "postRootId" TEXT,
    "productRootId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TemplateAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TemplateRoot_currentVersionId_key" ON "TemplateRoot"("currentVersionId");

-- CreateIndex
CREATE UNIQUE INDEX "TemplateRoot_liveVersionId_key" ON "TemplateRoot"("liveVersionId");

-- CreateIndex
CREATE INDEX "TemplateVersion_rootId_idx" ON "TemplateVersion"("rootId");

-- CreateIndex
CREATE INDEX "TemplateVersion_status_scheduledAt_idx" ON "TemplateVersion"("status", "scheduledAt");

-- CreateIndex
CREATE UNIQUE INDEX "TemplateVersion_rootId_version_key" ON "TemplateVersion"("rootId", "version");

-- CreateIndex
CREATE INDEX "TemplateAssignment_pageType_scope_idx" ON "TemplateAssignment"("pageType", "scope");

-- CreateIndex
CREATE INDEX "TemplateAssignment_templateRootId_idx" ON "TemplateAssignment"("templateRootId");

-- CreateIndex
CREATE INDEX "TemplateAssignment_postCategoryId_idx" ON "TemplateAssignment"("postCategoryId");

-- CreateIndex
CREATE INDEX "TemplateAssignment_productCategoryId_idx" ON "TemplateAssignment"("productCategoryId");

-- CreateIndex
CREATE INDEX "TemplateAssignment_postRootId_idx" ON "TemplateAssignment"("postRootId");

-- CreateIndex
CREATE INDEX "TemplateAssignment_productRootId_idx" ON "TemplateAssignment"("productRootId");

-- AddForeignKey
ALTER TABLE "TemplateRoot" ADD CONSTRAINT "TemplateRoot_currentVersionId_fkey" FOREIGN KEY ("currentVersionId") REFERENCES "TemplateVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemplateRoot" ADD CONSTRAINT "TemplateRoot_liveVersionId_fkey" FOREIGN KEY ("liveVersionId") REFERENCES "TemplateVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemplateVersion" ADD CONSTRAINT "TemplateVersion_rootId_fkey" FOREIGN KEY ("rootId") REFERENCES "TemplateRoot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemplateVersion" ADD CONSTRAINT "TemplateVersion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemplateAssignment" ADD CONSTRAINT "TemplateAssignment_templateRootId_fkey" FOREIGN KEY ("templateRootId") REFERENCES "TemplateRoot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemplateAssignment" ADD CONSTRAINT "TemplateAssignment_postCategoryId_fkey" FOREIGN KEY ("postCategoryId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemplateAssignment" ADD CONSTRAINT "TemplateAssignment_productCategoryId_fkey" FOREIGN KEY ("productCategoryId") REFERENCES "ProductCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemplateAssignment" ADD CONSTRAINT "TemplateAssignment_postRootId_fkey" FOREIGN KEY ("postRootId") REFERENCES "PostRoot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemplateAssignment" ADD CONSTRAINT "TemplateAssignment_productRootId_fkey" FOREIGN KEY ("productRootId") REFERENCES "ProductRoot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- One rule per scope level, written by hand because Prisma cannot express
-- partial unique indexes (ADR-0057): one TYPE_DEFAULT per page type, one rule
-- per (page type, category) and one per (page type, entity). The column
-- indexes carry no scope filter: for a given page type exactly one scope
-- writes each column (the target check below refuses every other shape), so
-- they enforce both levels at once and double as the resolution lookups
-- (page type + target, both constant).
CREATE UNIQUE INDEX "TemplateAssignment_type_default_uidx"
  ON "TemplateAssignment"("pageType")
  WHERE "scope" = 'TYPE_DEFAULT';

CREATE UNIQUE INDEX "TemplateAssignment_post_category_uidx"
  ON "TemplateAssignment"("pageType", "postCategoryId")
  WHERE "postCategoryId" IS NOT NULL;

CREATE UNIQUE INDEX "TemplateAssignment_product_category_uidx"
  ON "TemplateAssignment"("pageType", "productCategoryId")
  WHERE "productCategoryId" IS NOT NULL;

CREATE UNIQUE INDEX "TemplateAssignment_post_root_uidx"
  ON "TemplateAssignment"("pageType", "postRootId")
  WHERE "postRootId" IS NOT NULL;

CREATE UNIQUE INDEX "TemplateAssignment_product_root_uidx"
  ON "TemplateAssignment"("pageType", "productRootId")
  WHERE "productRootId" IS NOT NULL;

-- Which target column a (page type, scope) pair may write: the registry's
-- admitted-scope table (src/modules/templates/registry.ts), pinned here so a
-- mis-scoped rule is refused by the database rather than by application
-- code. A page type added later adds its arm in the migration that carries
-- it; a missing arm fails closed, because no rule for that type can be
-- written until the database learns it.
ALTER TABLE "TemplateAssignment" ADD CONSTRAINT "TemplateAssignment_target_check" CHECK (
  ("pageType" = 'POST_DETAIL' AND "scope" = 'TYPE_DEFAULT' AND num_nonnulls("postCategoryId", "productCategoryId", "postRootId", "productRootId") = 0)
  OR ("pageType" = 'POST_DETAIL' AND "scope" = 'CATEGORY' AND "postCategoryId" IS NOT NULL AND num_nonnulls("postCategoryId", "productCategoryId", "postRootId", "productRootId") = 1)
  OR ("pageType" = 'POST_DETAIL' AND "scope" = 'ENTITY' AND "postRootId" IS NOT NULL AND num_nonnulls("postCategoryId", "productCategoryId", "postRootId", "productRootId") = 1)
  OR ("pageType" = 'PRODUCT_DETAIL' AND "scope" = 'TYPE_DEFAULT' AND num_nonnulls("postCategoryId", "productCategoryId", "postRootId", "productRootId") = 0)
  OR ("pageType" = 'PRODUCT_DETAIL' AND "scope" = 'CATEGORY' AND "productCategoryId" IS NOT NULL AND num_nonnulls("postCategoryId", "productCategoryId", "postRootId", "productRootId") = 1)
  OR ("pageType" = 'PRODUCT_DETAIL' AND "scope" = 'ENTITY' AND "productRootId" IS NOT NULL AND num_nonnulls("postCategoryId", "productCategoryId", "postRootId", "productRootId") = 1)
  OR ("pageType" = 'POST_CATEGORY_ARCHIVE' AND "scope" = 'TYPE_DEFAULT' AND num_nonnulls("postCategoryId", "productCategoryId", "postRootId", "productRootId") = 0)
  OR ("pageType" = 'POST_CATEGORY_ARCHIVE' AND "scope" = 'ENTITY' AND "postCategoryId" IS NOT NULL AND num_nonnulls("postCategoryId", "productCategoryId", "postRootId", "productRootId") = 1)
  OR ("pageType" = 'PRODUCT_CATEGORY_ARCHIVE' AND "scope" = 'TYPE_DEFAULT' AND num_nonnulls("postCategoryId", "productCategoryId", "postRootId", "productRootId") = 0)
  OR ("pageType" = 'PRODUCT_CATEGORY_ARCHIVE' AND "scope" = 'ENTITY' AND "productCategoryId" IS NOT NULL AND num_nonnulls("postCategoryId", "productCategoryId", "postRootId", "productRootId") = 1)
);

-- A rule's page type must agree with its template's: the composite FK refuses
-- to assign a product template to a post page type. The (id, pageType) index
-- exists to be the FK's target; the id alone is still the template's
-- identity, and the single-column FK above still carries the relation Prisma
-- knows.
CREATE UNIQUE INDEX "TemplateRoot_id_pageType_key" ON "TemplateRoot"("id", "pageType");

ALTER TABLE "TemplateAssignment"
  ADD CONSTRAINT "TemplateAssignment_template_pageType_fkey"
  FOREIGN KEY ("templateRootId", "pageType") REFERENCES "TemplateRoot"("id", "pageType")
  ON DELETE CASCADE ON UPDATE CASCADE;
