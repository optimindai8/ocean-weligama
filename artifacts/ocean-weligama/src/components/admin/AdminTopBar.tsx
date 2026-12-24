import { useState, useRef, useEffect, useMemo } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  Bell,
  Calendar,
  MessageSquare,
  Star,
  ImageIcon,
  ChevronDown,
  Settings,
  ExternalLink,
  LogOut,
  X,
  RefreshCw,
  CheckCircle2,
  ArrowRight,
  Clock,
  ShieldCheck,
} from "lucide-react";
import { getAdminToken } from "@/lib/adminSession";
import { normalizeAssetUrl } from "@/lib/assetUrl";
import { AdminOrbitLoader } from "@/components/admin/AdminOrbitLoader";

export interface AdminNavSearchItem {
  href: string;
  label: string;
  section: string;
  icon: React.ComponentType<{ className?: string }>;
}

export interface AdminProfileInfo {
  fullName?: string | null;
  email?: string | null;
  role?: string | null;
}

interface NotificationFeedItem {
  id: string;
  recordId: string;
  type: "booking" | "message" | "review" | "gallery";
  title: string;
  subtitle: string;
  meta?: string;
  thumbnailUrl?: string | null;
  href: string;
  createdAt: string;
}

interface NotificationFeedResponse {
  counts: {
    bookings: number;
    messages: number;
    reviews: number;
    gallery: number;
    total: number;
  };
  items: NotificationFeedItem[];
}

interface AdminTopBarProps {
  navItems: AdminNavSearchItem[];
  adminUser?: AdminProfileInfo | null;
  fallbackCounts?: {
    bookings?: number;
    messages?: number;
    reviews?: number;
    gallery?: number;
  };
  sessionValid: boolean;
  onLogout: () => void;
}

async function fetchNotificationFeed(): Promise<NotificationFeedResponse> {
  const token = getAdminToken();
  const res = await fetch("/api/v1/admin/notifications/feed", {
    headers: {
      Authorization: `Bearer ${token || ""}`,
    },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch notifications (${res.status})`);
  }
  return res.json();
}

function formatRelativeTime(iso: string): string {
  try {
    const d = new Date(iso);
    const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
    if (diffSec < 60) return "Just now";
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 7) return `${diffDay}d ago`;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

function getTypeStyle(type: NotificationFeedItem["type"]) {
  switch (type) {
    case "booking":
      return {
        label: "Booking",
        Icon: Calendar,
        badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
        iconWrapClass: "bg-amber-500/15 text-amber-600 border-amber-500/25",
      };
    case "message":
      return {
        label: "Message",
        Icon: MessageSquare,
        badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
        iconWrapClass: "bg-sky-500/15 text-sky-600 border-sky-500/25",
      };
    case "review":
      return {
        label: "Review",
        Icon: Star,
        badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
        iconWrapClass: "bg-emerald-500/15 text-emerald-600 border-emerald-500/25",
      };
    case "gallery":
      return {
        label: "Gallery",
        Icon: ImageIcon,
        badgeClass: "bg-purple-50 text-purple-800 border-purple-200",
        iconWrapClass: "bg-purple-500/15 text-purple-600 border-purple-500/25",
      };
  }
}

export function AdminTopBar({
  navItems,
  adminUser,
  fallbackCounts,
  sessionValid,
  onLogout,
}: AdminTopBarProps) {
  const [, setLocation] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifFilter, setNotifFilter] = useState<"all" | "booking" | "message" | "review" | "gallery">("all");
  const [profileOpen, setProfileOpen] = useState(false);

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const {
    data: feedData,
    isLoading: feedLoading,
    isFetching: feedFetching,
    refetch: refetchFeed,
  } = useQuery({
    queryKey: ["admin-notifications-feed"],
    queryFn: fetchNotificationFeed,
    enabled: sessionValid,
    refetchInterval: 20_000,
    staleTime: 5_000,
  });

  // Keyboard shortcut Cmd/Ctrl + K for instant search, Escape to close popovers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchFocused(true);
        setNotifOpen(false);
        setProfileOpen(false);
      } else if (e.key === "Escape") {
        setSearchFocused(false);
        setNotifOpen(false);
        setProfileOpen(false);
        searchInputRef.current?.blur();
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchContainerRef.current && !searchContainerRef.current.contains(target)) {
        setSearchFocused(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const counts = feedData?.counts || {
    bookings: fallbackCounts?.bookings || 0,
    messages: fallbackCounts?.messages || 0,
    reviews: fallbackCounts?.reviews || 0,
    gallery: fallbackCounts?.gallery || 0,
    total:
      (fallbackCounts?.bookings || 0) +
      (fallbackCounts?.messages || 0) +
      (fallbackCounts?.reviews || 0) +
      (fallbackCounts?.gallery || 0),
  };

  const allItems = feedData?.items || [];

  const filteredNotifs = useMemo(() => {
    if (notifFilter === "all") return allItems;
    return allItems.filter((item) => item.type === notifFilter);
  }, [allItems, notifFilter]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matchedPages = q
      ? navItems.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            item.section.toLowerCase().includes(q) ||
            item.href.toLowerCase().includes(q),
        )
      : navItems.slice(0, 6);

    const matchedAlerts = q
      ? allItems
          .filter(
            (item) =>
              item.title.toLowerCase().includes(q) ||
              item.subtitle.toLowerCase().includes(q) ||
              (item.meta || "").toLowerCase().includes(q) ||
              item.type.toLowerCase().includes(q),
          )
          .slice(0, 5)
      : [];

    return { matchedPages, matchedAlerts };
  }, [searchQuery, navItems, allItems]);

  const displayName = adminUser?.fullName?.trim() || "Ocean Air Admin";
  const displayRole =
    adminUser?.role === "super_admin"
      ? "Super Admin"
      : adminUser?.role
        ? adminUser.role.charAt(0).toUpperCase() + adminUser.role.slice(1)
        : "Administrator";

  const handleNavigate = (href: string) => {
    setSearchFocused(false);
    setNotifOpen(false);
    setProfileOpen(false);
    setSearchQuery("");
    setLocation(href);
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-[#0d1b2a] px-2 sm:px-3 flex items-center justify-between gap-4 shrink-0">
      {/* LEFT: Global Admin Search Bar */}
      <div ref={searchContainerRef} className="relative flex-1 max-w-md">
        <div
          className={`flex items-center gap-2.5 h-10 px-3.5 rounded-xl border transition-all duration-200 ${
            searchFocused
              ? "bg-white/[0.11] border-[#FBBF24]/60 shadow-[0_0_0_3px_rgba(251,191,36,0.12)]"
              : "bg-white/[0.06] border-white/[0.09] hover:border-white/20 hover:bg-white/[0.08]"
          }`}
        >
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onFocus={() => {
              setSearchFocused(true);
              setNotifOpen(false);
              setProfileOpen(false);
            }}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                if (searchResults.matchedAlerts.length > 0) {
                  handleNavigate(searchResults.matchedAlerts[0].href);
                } else if (searchResults.matchedPages.length > 0) {
                  handleNavigate(searchResults.matchedPages[0].href);
                }
              }
            }}
            placeholder="Search pages, bookings, messages, reviews..."
            className="w-full bg-transparent text-xs sm:text-[13px] text-white placeholder:text-slate-400 focus:outline-none font-medium"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="text-slate-400 hover:text-white p-0.5 rounded cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md bg-white/[0.07] border border-white/10 text-[10px] font-mono font-semibold text-slate-400 shrink-0">
              ⌘K
            </kbd>
          )}
        </div>

        {/* Search Results Dropdown */}
        <AnimatePresence>
          {searchFocused && (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
              className="absolute left-0 right-0 top-[calc(100%+8px)] rounded-2xl bg-white border border-slate-200/90 shadow-[0_24px_60px_rgba(13,27,42,0.35)] overflow-hidden z-50"
            >
              <div className="max-h-80 overflow-y-auto p-2 space-y-2">
                {searchResults.matchedAlerts.length > 0 && (
                  <div>
                    <p className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      Matching Pending Notifications
                    </p>
                    <div className="space-y-0.5">
                      {searchResults.matchedAlerts.map((item) => {
                        const style = getTypeStyle(item.type);
                        const Icon = style.Icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleNavigate(item.href)}
                            className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl hover:bg-slate-50 text-left transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${style.iconWrapClass}`}>
                                <Icon className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#0d1b2a] truncate">{item.title}</p>
                                <p className="text-[11px] text-slate-500 truncate">{item.subtitle}</p>
                              </div>
                            </div>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${style.badgeClass}`}>
                              {style.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <p className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    {searchQuery.trim() ? "Admin Sections" : "Quick Navigation"}
                  </p>
                  {searchResults.matchedPages.length === 0 ? (
                    <p className="px-2.5 py-4 text-center text-xs text-slate-400">
                      No matching pages or records found.
                    </p>
                  ) : (
                    <div className="space-y-0.5">
                      {searchResults.matchedPages.map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.href}
                            type="button"
                            onClick={() => handleNavigate(item.href)}
                            className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl hover:bg-slate-50 text-left transition-colors cursor-pointer group"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-7 h-7 rounded-lg bg-[#0d1b2a]/5 text-[#0d1b2a] flex items-center justify-center shrink-0 group-hover:bg-[#0d1b2a] group-hover:text-[#FBBF24] transition-colors">
                                <Icon className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#0d1b2a] truncate">{item.label}</p>
                                <p className="text-[10px] font-medium text-slate-400">{item.section}</p>
                              </div>
                            </div>
                            <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#0d1b2a] transition-colors shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* RIGHT: Real-Data Notification Bell + Admin Profile with Logo */}
      <div className="flex items-center gap-2.5 shrink-0">
        {/* Notification Bell & Popover */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              const next = !notifOpen;
              setNotifOpen(next);
              setProfileOpen(false);
              setSearchFocused(false);
              if (next) refetchFeed();
            }}
            aria-label="Open notifications"
            aria-expanded={notifOpen}
            className={`relative w-10 h-10 rounded-xl border flex items-center justify-center transition-all duration-200 cursor-pointer ${
              notifOpen
                ? "bg-white/[0.14] border-[#FBBF24]/60 text-[#FBBF24]"
                : "bg-white/[0.06] hover:bg-white/[0.11] border-white/[0.09] text-slate-200 hover:text-white"
            }`}
          >
            <Bell className="w-4 h-4" />
            {counts.total > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-gradient-to-r from-[#FBBF24] to-[#F59E0B] text-[#0d1b2a] text-[10px] font-black flex items-center justify-center shadow-[0_2px_10px_rgba(251,191,36,0.55)] ring-2 ring-[#0d1b2a] tabular-nums">
                {counts.total > 99 ? "99+" : counts.total}
              </span>
            )}
          </button>

          <AnimatePresence>
            {notifOpen && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.97 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="absolute right-0 top-[calc(100%+10px)] w-[350px] sm:w-[410px] rounded-2xl bg-white border border-slate-200/90 shadow-[0_24px_65px_rgba(13,27,42,0.40)] overflow-hidden z-50"
              >
                {/* Popover Header */}
                <div className="bg-[#0d1b2a] px-4 py-3.5 text-white flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#FBBF24]" />
                    <span className="text-sm font-extrabold tracking-tight">Notifications</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#FBBF24]/20 border border-[#FBBF24]/40 text-[#FBBF24] text-[10px] font-black tabular-nums">
                      {counts.total} pending
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => refetchFeed()}
                    title="Refresh notifications"
                    className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${feedFetching ? "animate-spin text-[#FBBF24]" : ""}`} />
                  </button>
                </div>

                {/* Category Filter Tabs */}
                <div className="px-3 py-2.5 bg-slate-50 border-b border-slate-200/80 flex items-center gap-1 overflow-x-auto hide-scrollbar">
                  {(
                    [
                      { id: "all", label: "All", count: counts.total },
                      { id: "booking", label: "Bookings", count: counts.bookings },
                      { id: "message", label: "Messages", count: counts.messages },
                      { id: "review", label: "Reviews", count: counts.reviews },
                      { id: "gallery", label: "Gallery", count: counts.gallery },
                    ] as const
                  ).map((tab) => {
                    const active = notifFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setNotifFilter(tab.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                          active
                            ? "bg-[#0d1b2a] text-white shadow-2xs"
                            : "text-slate-600 hover:bg-slate-200/60"
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span
                          className={`text-[10px] font-mono font-black px-1.5 py-0.2 rounded-full tabular-nums ${
                            active
                              ? "bg-[#FBBF24] text-[#0d1b2a]"
                              : "bg-slate-200/80 text-slate-600"
                          }`}
                        >
                          {tab.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Real Notification Items List */}
                <div className="max-h-[340px] overflow-y-auto divide-y divide-slate-100">
                  {feedLoading && !feedData ? (
                    <div className="p-4">
                      <AdminOrbitLoader
                        variant="inline"
                        size="sm"
                        label="loading"
                        subtitle="Loading notifications..."
                        className="min-h-[190px] py-5"
                      />
                    </div>
                  ) : filteredNotifs.length === 0 ? (
                    <div className="py-10 px-6 text-center">
                      <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200/70 text-emerald-600 flex items-center justify-center mx-auto mb-2.5">
                        <CheckCircle2 className="w-5 h-5" />
                      </div>
                      <p className="text-sm font-bold text-[#0d1b2a]">All caught up</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        No pending {notifFilter === "all" ? "notifications" : `${notifFilter} alerts`} right now.
                      </p>
                    </div>
                  ) : (
                    filteredNotifs.map((item) => {
                      const style = getTypeStyle(item.type);
                      const Icon = style.Icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleNavigate(item.href)}
                          className="w-full px-4 py-3 hover:bg-slate-50/90 text-left flex items-start gap-3 transition-colors cursor-pointer group"
                        >
                          {item.type === "gallery" && item.thumbnailUrl ? (
                            <img
                              src={normalizeAssetUrl(item.thumbnailUrl)}
                              alt={item.title}
                              className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div
                              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${style.iconWrapClass}`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                          )}

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-extrabold text-[#0d1b2a] truncate group-hover:text-[#1A6B8A] transition-colors">
                                {item.title}
                              </p>
                              <span
                                className={`text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded-md border shrink-0 ${style.badgeClass}`}
                              >
                                {style.label}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 truncate mt-0.5">
                              {item.subtitle}
                            </p>
                            <div className="flex items-center justify-between gap-2 mt-1.5 text-[10px]">
                              <span className="font-bold text-[#0B3D5E] truncate">
                                {item.meta}
                              </span>
                              <span className="inline-flex items-center gap-1 text-slate-400 font-medium shrink-0">
                                <Clock className="w-2.5 h-2.5" />
                                {formatRelativeTime(item.createdAt)}
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Quick Footer Links */}
                <div className="px-3.5 py-2.5 bg-slate-50 border-t border-slate-200/80 grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleNavigate("/ow-admin/bookings")}
                    className="py-1.5 rounded-lg text-[11px] font-bold text-[#0d1b2a] hover:bg-white hover:shadow-2xs transition-all cursor-pointer"
                  >
                    Bookings
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigate("/ow-admin/messages")}
                    className="py-1.5 rounded-lg text-[11px] font-bold text-[#0d1b2a] hover:bg-white hover:shadow-2xs transition-all cursor-pointer"
                  >
                    Messages
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigate("/ow-admin/reviews")}
                    className="py-1.5 rounded-lg text-[11px] font-bold text-[#0d1b2a] hover:bg-white hover:shadow-2xs transition-all cursor-pointer"
                  >
                    Reviews
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigate("/ow-admin/gallery")}
                    className="py-1.5 rounded-lg text-[11px] font-bold text-[#0d1b2a] hover:bg-white hover:shadow-2xs transition-all cursor-pointer"
                  >
                    Gallery
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Vertical Hairline Divider */}
        <div className="h-7 w-px bg-white/10 hidden sm:block" />

        {/* Admin Profile Details with Ocean Air Logo */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((prev) => !prev);
              setNotifOpen(false);
              setSearchFocused(false);
            }}
            aria-expanded={profileOpen}
            className={`flex items-center gap-2.5 pl-1.5 pr-2.5 py-1.5 rounded-xl border transition-all duration-200 cursor-pointer ${
              profileOpen
                ? "bg-white/[0.12] border-[#FBBF24]/50"
                : "bg-white/[0.05] hover:bg-white/[0.10] border-white/[0.09]"
            }`}
          >
            {/* Ocean Air Circular Logo Avatar */}
            <div className="w-8 h-8 rounded-full p-[1.5px] bg-gradient-to-b from-[#FBBF24] to-[#F59E0B]/60 shrink-0 shadow-sm">
              <div className="w-full h-full rounded-full bg-[#FAF9F6] p-0.5 flex items-center justify-center overflow-hidden">
                <img
                  src="/images/logo.jpg"
                  alt="Ocean Air Weligama"
                  className="w-full h-full object-contain rounded-full"
                />
              </div>
            </div>

            {/* Admin Name & Role */}
            <div className="hidden sm:flex flex-col items-start leading-tight max-w-[150px]">
              <span className="text-xs font-extrabold text-white truncate max-w-full">
                {displayName}
              </span>
              <span className="text-[10px] font-semibold text-slate-400 truncate max-w-full">
                {displayRole}
              </span>
            </div>

            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 hidden sm:block ${
                profileOpen ? "rotate-180 text-[#FBBF24]" : ""
              }`}
            />
          </button>

          {/* Admin Profile Dropdown */}
          <AnimatePresence>
            {profileOpen && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.97 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="absolute right-0 top-[calc(100%+10px)] w-64 rounded-2xl bg-white border border-slate-200/90 shadow-[0_24px_60px_rgba(13,27,42,0.36)] overflow-hidden z-50"
              >
                <div className="p-4 bg-[#0d1b2a] text-white">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full p-[1.5px] bg-gradient-to-b from-[#FBBF24] to-[#F59E0B]/60 shrink-0">
                      <div className="w-full h-full rounded-full bg-[#FAF9F6] p-0.5 overflow-hidden">
                        <img
                          src="/images/logo.jpg"
                          alt="Ocean Air Weligama"
                          className="w-full h-full object-contain rounded-full"
                        />
                      </div>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-white truncate">
                        {displayName}
                      </p>
                      <p className="text-[11px] text-slate-300 truncate mt-0.5">
                        {adminUser?.email || "admin@oceanweligama.com"}
                      </p>
                      <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-[#FBBF24]/15 border border-[#FBBF24]/35 text-[#FBBF24] text-[9px] font-extrabold uppercase tracking-wider">
                        <ShieldCheck className="w-2.5 h-2.5" />
                        {displayRole}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-1.5 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => handleNavigate("/ow-admin/settings")}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 hover:text-[#0d1b2a] transition-colors cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-slate-500" />
                    <span>System Settings</span>
                  </button>
                  <a
                    href="/"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setProfileOpen(false)}
                    className="w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 hover:text-[#0d1b2a] transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <ExternalLink className="w-4 h-4 text-slate-500" />
                      <span>Open Live Website</span>
                    </span>
                  </a>
                  <div className="h-px bg-slate-100 my-1" />
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onLogout();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
