import { useEffect, useCallback, useState, useMemo } from "react";
import { Link, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useAdminLogout, useAdminGetMe, getAdminGetMeQueryKey, useAdminGetNotificationCounts, getAdminGetNotificationCountsQueryKey } from "@workspace/api-client-react";
import {
  checkAdminSession,
  clearAdminSession,
  touchAdminActivity,
} from "@/lib/adminSession";
import { AdminTopBar, type AdminNavSearchItem } from "@/components/admin/AdminTopBar";
import {
  LayoutDashboard,
  Calendar,
  BedDouble,
  Package,
  Layers,
  Megaphone,
  Star,
  MessageSquare,
  Tag,
  LogOut,
  ImageIcon,
  BookOpen,
  Plane,
  Users,
  HelpCircle,
  TrendingDown,
  ExternalLink,
  Settings,
  Activity,
} from "lucide-react";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    title: "Operations",
    items: [
      { href: "/ow-admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/ow-admin/visitors", label: "Visitors", icon: Activity },
      { href: "/ow-admin/bookings", label: "Bookings", icon: Calendar },
      { href: "/ow-admin/guests", label: "Guest Details", icon: Users },
    ],
  },
  {
    title: "Sanctuary & Pricing",
    items: [
      { href: "/ow-admin/rooms", label: "Rooms", icon: BedDouble },
      { href: "/ow-admin/packages", label: "Packages", icon: Package },
      { href: "/ow-admin/matrix-pricing", label: "Matrix Pricing", icon: Layers },
      { href: "/ow-admin/addons", label: "Experiences", icon: Tag },
      { href: "/ow-admin/rate-adjustments", label: "Rate Adjustment", icon: TrendingDown },
    ],
  },
  {
    title: "Guest Relations",
    items: [
      { href: "/ow-admin/reviews", label: "Reviews", icon: Star },
      { href: "/ow-admin/messages", label: "Messages", icon: MessageSquare },
      { href: "/ow-admin/offer-ads", label: "Offer Ads", icon: Megaphone },
    ],
  },
  {
    title: "Content & Logistics",
    items: [
      { href: "/ow-admin/gallery", label: "Gallery", icon: ImageIcon },
      { href: "/ow-admin/blogs", label: "Blogs", icon: BookOpen },
      { href: "/ow-admin/airport", label: "Airport", icon: Plane },
      { href: "/ow-admin/faq", label: "FAQ", icon: HelpCircle },
    ],
  },
  {
    title: "System & Config",
    items: [
      { href: "/ow-admin/settings", label: "Settings", icon: Settings },
    ],
  },
];

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const adminLogout = useAdminLogout();
  const [sessionValid, setSessionValid] = useState<boolean>(() => checkAdminSession().valid);

  const expireAndRedirect = useCallback(
    (reason?: "expired" | "idle") => {
      clearAdminSession();
      setSessionValid(false);
      queryClient.clear();
      setLocation(reason ? `/ow-admin?reason=${reason}` : "/ow-admin");
    },
    [queryClient, setLocation],
  );

  const { data: adminUser, isError, error, refetch: refetchMe } = useAdminGetMe({
    query: {
      queryKey: getAdminGetMeQueryKey(),
      enabled: sessionValid,
      retry: false,
      staleTime: 0,
      refetchOnWindowFocus: true,
    },
  });

  const flatNavItems: AdminNavSearchItem[] = useMemo(
    () =>
      NAV_SECTIONS.flatMap((sec) =>
        sec.items.map((item) => ({
          href: item.href,
          label: item.label,
          section: sec.title,
          icon: item.icon,
        })),
      ),
    [],
  );

  const { data: notifications } = useAdminGetNotificationCounts({
    query: {
      queryKey: getAdminGetNotificationCountsQueryKey(),
      enabled: sessionValid,
      refetchInterval: 30000,
    },
  });

  // Enforce server 401/403 rejection immediately
  useEffect(() => {
    const status = checkAdminSession();
    if (!status.valid) {
      expireAndRedirect(status.reason === "missing" ? undefined : status.reason);
      return;
    }
    const errStatus = (error as any)?.status;
    if (isError && (errStatus === 401 || errStatus === 403)) {
      expireAndRedirect("expired");
    }
  }, [isError, error, expireAndRedirect]);

  // Track active admin interaction + enforce idle/JWT expiry on interval and tab wake-up
  useEffect(() => {
    const verifyNow = (revalidateServer = false) => {
      const status = checkAdminSession();
      if (!status.valid) {
        expireAndRedirect(status.reason === "missing" ? undefined : status.reason);
        return;
      }
      if (revalidateServer) {
        refetchMe();
      }
    };

    const handleActivity = () => touchAdminActivity();
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        verifyNow(true);
      }
    };
    const handleFocus = () => verifyNow(true);

    const activityEvents: Array<keyof WindowEventMap> = [
      "pointerdown",
      "keydown",
      "scroll",
      "touchstart",
    ];
    for (const evt of activityEvents) {
      window.addEventListener(evt, handleActivity, { passive: true });
    }
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", handleFocus);

    const intervalId = window.setInterval(() => verifyNow(false), 30_000);

    return () => {
      for (const evt of activityEvents) {
        window.removeEventListener(evt, handleActivity);
      }
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleFocus);
      window.clearInterval(intervalId);
    };
  }, [expireAndRedirect, refetchMe]);

  function handleLogout() {
    adminLogout.mutate(undefined, {
      onSettled: () => {
        clearAdminSession();
        setSessionValid(false);
        queryClient.clear();
        setLocation("/ow-admin");
      },
    });
  }

  // Never render protected admin UI if no active valid session exists
  if (!sessionValid) {
    return null;
  }

  return (
    <div className="min-h-screen flex bg-[#0d1b2a] relative">
      {/* Executive Sidebar (#0d1b2a) */}
      <aside className="w-64 bg-[#0d1b2a] text-white flex flex-col fixed left-0 top-0 h-full z-40">
        {/* Subtle top golden accent hairline */}
        <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-[#FBBF24]/70 to-transparent pointer-events-none" />

        {/* Sidebar Header: Brand Medallion & Live Indicator */}
        <div className="h-16 px-5 border-b border-white/[0.06] relative overflow-hidden shrink-0 flex items-center">
          <div className="flex items-center gap-3 relative z-10 w-full">
            {/* Circular Medallion */}
            <div className="relative shrink-0">
              <div className="w-10 h-10 rounded-full p-0.5 bg-gradient-to-b from-[#FBBF24] via-[#F59E0B]/70 to-[#FBBF24]/30 shadow-[0_4px_14px_rgba(0,0,0,0.35)]">
                <div className="w-full h-full rounded-full bg-[#FAF9F6] p-0.5 flex items-center justify-center overflow-hidden">
                  <img 
                    src="/images/logo.jpg" 
                    alt="Ocean Air Sanctuary" 
                    className="w-full h-full object-contain rounded-full" 
                  />
                </div>
              </div>
            </div>

            {/* Brand Title & Live Status */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1.5">
                <p className="font-serif font-black text-white text-[13px] tracking-[0.16em] uppercase truncate">
                  OCEAN AIR
                </p>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider text-emerald-300 bg-emerald-500/15 border border-emerald-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live
                </span>
              </div>
              <p className="text-[10px] text-[#FBBF24] uppercase tracking-[0.20em] font-extrabold mt-0.5">
                Management Panel
              </p>
            </div>
          </div>
        </div>

        {/* Navigation Sections */}
        <nav className="flex-1 p-3.5 space-y-4 overflow-y-auto hide-scrollbar">
          {NAV_SECTIONS.map((section, secIdx) => (
            <div key={secIdx} className="space-y-1">
              {/* Category Section Header */}
              <div className="px-3 pt-1 pb-1 flex items-center justify-between">
                <span className="text-[9px] font-black uppercase tracking-[0.22em] text-slate-400/80">
                  {section.title}
                </span>
                <span className="w-8 h-px bg-white/[0.06]" />
              </div>

              {/* Category Links */}
              {section.items.map((item) => {
                const active = location === item.href || location.startsWith(item.href + "/");
                let badgeCount = 0;
                if (notifications) {
                  if (item.label === "Bookings") badgeCount = notifications.bookings || 0;
                  if (item.label === "Reviews") badgeCount = notifications.reviews || 0;
                  if (item.label === "Messages") badgeCount = notifications.messages || 0;
                  if (item.label === "Gallery") badgeCount = notifications.gallery || 0;
                }

                return (
                  <Link key={item.href} href={item.href}>
                    <div
                      className={`group relative flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer border-l-[3px] ${
                        active
                          ? "bg-white/[0.10] text-white border-[#FBBF24] shadow-[0_4px_14px_rgba(0,0,0,0.22)] font-extrabold"
                          : "border-transparent text-slate-300/80 hover:bg-white/[0.06] hover:text-white hover:border-[#FBBF24]/40 hover:translate-x-0.5"
                      }`}
                      data-testid={`nav-admin-${item.label.toLowerCase()}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <item.icon 
                          className={`w-4 h-4 flex-shrink-0 transition-all duration-200 ${
                            active 
                              ? "text-[#FBBF24] drop-shadow-[0_0_8px_rgba(251,191,36,0.65)] scale-105" 
                              : "text-slate-400 group-hover:text-[#FBBF24] group-hover:scale-105"
                          }`} 
                        />
                        <span className="truncate">{item.label}</span>
                      </div>

                      {/* Notification Count Badge - Warm Gold Brand Pill */}
                      {badgeCount > 0 && (
                        <span className="bg-gradient-to-r from-[#FBBF24] to-[#F59E0B] text-[#0d1b2a] text-[10px] font-black px-2 py-0.5 rounded-full min-w-[20px] text-center shadow-[0_2px_8px_rgba(251,191,36,0.45)] shrink-0">
                          {badgeCount}
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Footer: View Site Shortcut & Sign Out */}
        <div className="p-3 border-t border-white/[0.06] bg-black/15 shrink-0 space-y-1">
          {/* Quick link to view public site */}
          <Link href="/" target="_blank">
            <div className="flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-bold text-slate-300/80 hover:text-[#FBBF24] hover:bg-white/[0.06] transition-all duration-200 cursor-pointer group border border-transparent hover:border-[#FBBF24]/20">
              <div className="flex items-center gap-2">
                <ExternalLink className="w-3.5 h-3.5 text-[#FBBF24] group-hover:scale-110 transition-transform" />
                <span>Live Website</span>
              </div>
              <span className="text-[10px] text-slate-400 group-hover:text-[#FBBF24] font-medium">Guest View ↗</span>
            </div>
          </Link>

          {/* Sign Out Button */}
          <button
            onClick={handleLogout}
            className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-extrabold text-slate-300/80 hover:text-rose-300 hover:bg-rose-500/15 border border-transparent hover:border-rose-500/25 transition-all duration-200 w-full cursor-pointer group"
            data-testid="button-admin-logout"
          >
            <LogOut className="w-3.5 h-3.5 text-slate-400 group-hover:text-rose-300 transition-colors" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Right Shell Column: Unified #0d1b2a Top Navbar + Rounded Details Space */}
      <div className="flex-1 ml-64 min-h-screen flex flex-col bg-[#0d1b2a] pr-3 pb-3 sm:pr-4 sm:pb-4 min-w-0">
        <AdminTopBar
          navItems={flatNavItems}
          adminUser={adminUser as any}
          fallbackCounts={notifications as any}
          sessionValid={sessionValid}
          onLogout={handleLogout}
        />

        {/* Rounded Main Admin Details Canvas with Clipped Transparent Sunset Backdrop */}
        <main className="flex-1 relative isolate rounded-[1.75rem] sm:rounded-[2rem] overflow-hidden bg-[#FAFBFD] shadow-[0_20px_55px_rgba(0,0,0,0.42)] ring-1 ring-white/10 min-h-[calc(100vh-5rem)]">
          {/* Transparent Coastal Sunset Background Layer clipped strictly inside rounded corners */}
          <div
            aria-hidden="true"
            className="absolute inset-0 z-0 pointer-events-none select-none opacity-[0.30]"
            style={{
              backgroundImage: "url('/images/admin-sunset-bg.jpg')",
              backgroundSize: "cover",
              backgroundPosition: "center",
              backgroundAttachment: "fixed",
            }}
          />
          {/* Calibrated readability veil: preserves sunset warmth while keeping all headings, tables & charts razor-sharp */}
          <div
            aria-hidden="true"
            className="absolute inset-0 z-0 pointer-events-none bg-gradient-to-b from-white/65 via-white/42 to-[#FFF9F2]/52 dark:from-slate-950/85 dark:via-slate-950/78 dark:to-slate-900/82"
          />

          {/* Foreground Admin Pages */}
          <div className="relative z-10 min-h-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}