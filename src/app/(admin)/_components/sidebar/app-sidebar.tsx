"use client";

import * as React from "react";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SquarePen } from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/shared/ui/sidebar";
import { hasPermission, PERMISSIONS } from "@/shared/lib/permissions";
import { useMailboxCounts } from "@/modules/mails/conversations/hooks/use-mailbox-counts";

import { NavMain } from "./nav-main";
import { filterNavData, getActiveNavUrl, navData } from "./nav-data";
import { getNavBadges } from "./nav-badges";

export function AppSidebar({
  permissionKeys,
  siteName,
  logoUrl,
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  permissionKeys: readonly string[];
  /** The Installation's name, resolved on the server from settings. */
  siteName: string | null;
  /** The Installation's logo as an absolute address, or null when unset. */
  logoUrl: string | null;
}) {
  const pathname = usePathname();
  const visibleData = filterNavData(navData, permissionKeys);
  const activeUrl = getActiveNavUrl(visibleData, pathname);

  const canReadMail = hasPermission(permissionKeys, PERMISSIONS.MAIL_READ);
  const { data: counts } = useMailboxCounts(canReadMail);

  const badges = getNavBadges(permissionKeys, counts?.totalUnread);

  return (
    <Sidebar {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/admin">
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-secondary text-sidebar-primary-foreground">
                  {logoUrl ? (
                    // The logo comes from Installation settings with unknown
                    // dimensions, so next/image cannot infer width/height.
                    // eslint-disable-next-line @next/next/no-img-element -- arbitrary settings URL
                    <img
                      src={logoUrl}
                      alt={siteName ?? "Logo"}
                      width={32}
                      height={32}
                      loading="eager"
                      decoding="async"
                      className="h-8 w-auto object-contain"
                    />
                  ) : (
                    <SquarePen className="size-4" aria-hidden="true" />
                  )}
                </div>
                <div className="flex flex-col gap-0.5 leading-none">
                  <span className="font-semibold">{siteName ?? "Admin"}</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {visibleData.map((section) => (
          <NavMain
            key={section.label ?? section.items[0]?.title}
            label={section.label}
            items={section.items}
            activeUrl={activeUrl}
            badges={badges}
          />
        ))}
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
