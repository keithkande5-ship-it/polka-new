import { EatDriver } from "@/components/polka/EatPanels";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DesktopSidebar } from "@/components/polka/DesktopSidebar";

import {
  Outlet,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { StoreProvider } from "../lib/store";
import { Header, BottomNav } from "../components/polka/Header";
import { WhatsAppSlideup } from "../components/polka/WhatsAppSlideup";
import { StatusBanner } from "../components/polka/StatusBanner";
import { TradeSheet, ProfileDrawer, Cashier, Onboarding } from "../components/polka/Overlays";
import { AuthDock, AuthDrawer, PublicTraderModal } from "../components/polka/AccountUI";
import { Footer } from "../components/polka/Footer";
import { NotFoundView } from "../components/polka/NotFound";
import { Toaster } from "../components/ui/sonner";
import { track } from "../lib/analytics";
import { initPwa } from "../lib/pwa";
import { AlertsPrompt } from "../components/polka/AlertsPrompt";


function NotFoundComponent() {
  return <NotFoundView />;
}

/** Records page views locally for the operator console's traffic workspace. */
function PageViewTracker() {
  const router = useRouter();
  useEffect(() => {
     if (!window.location.pathname.startsWith("/dude") && !window.location.pathname.startsWith("/admin")) track("view", window.location.pathname);
    return router.subscribe("onResolved", ({ toLocation }) => {
      if (!toLocation.pathname.startsWith("/dude") && !toLocation.pathname.startsWith("/admin")) track("view", toLocation.pathname);
    });
  }, [router]);
  return null;
}
function OpsShortcut() {
  return null;
}
function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
       meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Polka . Kenya's Largest Prediction Market | trade on Politics, Football & Current Events" },
      {
        name: "description",
        content:
          "Polka is Kenya's premier prediction market. Put your knowledge to work on elections, politics, football, and current events. Win and cash out instantly to M-Pesa.",
      },
      { name: "theme-color", content: "#0B0E14" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "Polka" },

      { name: "geo.region", content: "KE" },
      { name: "geo.placename", content: "Nairobi" },
         { name: "content-language", content: "en-KE" },
      {
        name: "keywords",
        content:
          "polka, polka trading platform, polka prediction market, best prediction market in kenya, trade on elections in kenya, kalshi kenya, how polymarket in kenya works. polka Kenyan prediction market, polymarket alternatives in Kenya, kenya polymarket, even markets, 5050 markets, jua markets, polka trading, trading in Kenya, events contracts, kalshi Kenya, opinions in Kenya, Kenya election polls, polka trade, trade on polymarket Kenya, how to deposit with mpesa in polymarket, how to join polymarket in Kenya, M-Pesa prediction market, bet on Kenya politics, Kenya election odds 2027, FKF predictions, Mashemeji Derby odds, KES dollar forecast",
      },
      { property: "og:site_name", content: "Polka Kenya" },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://polka.co.ke/" },
      { property: "og:title", content: "Polka — Kenya's Largest Prediction Market | Bet on Politics, Football & Current Events" },
      { property: "og:description", content: "Kenya's largest prediction market. Bet on elections, politics, football and current events with instant M-Pesa deposits and payouts." },
      { property: "og:image", content: "https://polka.co.ke/logo-white.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Polka — Kenya's Largest Prediction Market" },
      { name: "twitter:description", content: "Predict outcomes in Kenya and win real money with instant M-Pesa cashouts." },
      { name: "twitter:image", content: "https://polka.co.ke/logo-dark.png" },
    ],
       scripts: [
      {
        async: true,
        src: "https://www.googletagmanager.com/gtm.js?id=G-1YFF6BL8S5",
      },
      {
        children:
          "window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date());",
      },
      {
        children:
          "window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__bip=e;});",
      },

      {
        type: "application/ld+json",

        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Organization",
          "name": "Polka",
          "url": "https://polka.co.ke",
          "logo": "https://polka.co.ke/logo-dark.png",
          "sameAs": ["https://x.com/polkakenya"]
        }),
      },
    ],

        links: [
      { rel: "manifest", href: "/manifest.webmanifest" },
      {
        rel: "stylesheet",
        href: appCss,
      },

      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500;600;700&display=swap",
      },
            {
  rel: "icon",
  type: "image/png",
  href: "/favicon-light.png?v=3",
},
{
  rel: "icon",
  type: "image/x-icon",
  href: "/favicon.ico?v=3",
},

{
  rel: "apple-touch-icon",
  sizes: "256x256",
  href: "/favicon-light.png?v=3",
},


    ],

  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
    const { queryClient } = Route.useRouteContext();
    useEffect(() => {
    initPwa();
  }, []);
  const operator = useRouterState({
    select: (s) =>
      s.location.pathname.startsWith("/dude") ||
      s.location.pathname.startsWith("/admin") ||
      s.location.pathname.startsWith("/ops"),
  });


  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <StoreProvider>
  <StatusBanner />
  {!operator && <DesktopSidebar />}
  {!operator && <Header />}
  <main className={operator ? "" : "pb-20 md:pb-10 md:pl-56 transition-all duration-300"}>
    <Outlet />
    <EatDriver />
    {!operator && <Footer />}
  </main>
        {!operator && <BottomNav />}
        <TradeSheet />
        <ProfileDrawer />
        <Cashier />
        <Onboarding />
        <AuthDock />
        <AuthDrawer />
        <PublicTraderModal />
        <OpsShortcut />
        {!operator && <WhatsAppSlideup />}
        <PageViewTracker />
        {!operator && <AlertsPrompt />}
        <Toaster position="top-center" />
      </StoreProvider>
    </QueryClientProvider>
  );
}
