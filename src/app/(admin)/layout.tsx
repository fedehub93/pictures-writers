import type { Metadata } from "next";
import { Figtree, Inter } from "next/font/google";
import HolyLoader from "holy-loader";
import { NuqsAdapter } from "nuqs/adapters/next";
import { TRPCReactProvider } from "@/trpc/client";

import "./admin.css";
import "@/puck/styles/puck-base.css";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";

import { cn } from "@/shared/lib/utils";
import { Toaster } from "@/shared/ui/sonner";
import { SidebarInset, SidebarProvider } from "@/shared/ui/sidebar";

import { ThemeProvider } from "@/shared/providers/theme-provider";
import { ToastProvider } from "@/shared/providers/toast-provider";
import { AuthorizationProvider } from "@/shared/providers/authorization-provider";
import { requireAdminAuth } from "@/shared/lib/auth-utils";
import { getAuthorizedUser } from "@/shared/lib/authorization";

import { getSettings } from "@/data/settings";
import { absoluteMediaUrl } from "@/modules/media/server/media-url";

import { Container } from "./_components/container";
import { ModalProvider } from "./_components/providers/modal-provider";
import { SheetProvider } from "./_components/providers/sheet-provider";
import { ProgressLoader } from "./_components/progress-loader";
import { AppSidebar } from "./_components/sidebar/app-sidebar";
import { Header } from "./_components/header";

const inter = Inter({ subsets: ["latin"] });

/**
 * The public site renders with Figtree. The canvas is an iframe that mirrors
 * the admin styles, so exposing the same family as a variable lets the preview
 * root opt into it without changing the admin chrome.
 */
const figtree = Figtree({ subsets: ["latin"], variable: "--font-canvas" });

export async function generateMetadata(): Promise<Metadata | null> {
  const settings = await getSettings();

  return settings.seo;
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
    const user = await requireAdminAuth();
  const authorizedUser = await getAuthorizedUser(user.id);
  const { siteName, logoUrl, siteUrl } = await getSettings();
  const sidebarLogoUrl = logoUrl
    ? absoluteMediaUrl(logoUrl, siteUrl)
    : null;

  return (
    <html lang="en" suppressHydrationWarning>
      <HolyLoader color="var(--primary)" />
      <body className={cn(inter.className, figtree.variable)}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          disableTransitionOnChange
        >
          <ToastProvider />
          <NuqsAdapter>
            <TRPCReactProvider>
              <AuthorizationProvider permissionKeys={authorizedUser?.permissionKeys ?? []}>
                <SidebarProvider className="h-screen overflow-hidden">
                  <AppSidebar
                    permissionKeys={authorizedUser?.permissionKeys ?? []}
                    siteName={siteName}
                    logoUrl={sidebarLogoUrl}
                  />
                  {/* `min-w-0` is load-bearing: a flex item's automatic minimum is
                      its content's intrinsic width, so a page with wide content
                      would widen the inset past the viewport and push the header
                      actions off screen instead of shrinking. */}
                  <SidebarInset className="min-h-0 min-w-0">
                    <Header user={user} />
                    <Container>{children}</Container>
                  </SidebarInset>
                  <ModalProvider />
                  <SheetProvider />
                  <ProgressLoader />
                </SidebarProvider>
              </AuthorizationProvider>
            </TRPCReactProvider>
          </NuqsAdapter>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
