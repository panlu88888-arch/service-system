"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { DashboardTableScrollbar } from '@/components/ui/dashboard-table-scrollbar';
import { useRouter, usePathname } from "next/navigation";
import Link, { useLinkStatus } from "next/link";
import { Loader2, LogOut, User, ChevronDown, ChevronRight, X } from "lucide-react";
import { UserWithRole } from "@/types";
import { Toaster } from "@/components/ui/sonner";
import { InstallKefuButton } from '@/components/install-kefu-app';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

interface NavItem {
  href: string;
  label: string;
  icon: string;
  children?: {
    href: string;
    label: string;
    icon: string;
  }[];
}

// 导航菜单
const navItems: NavItem[] = [
  { href: "/", label: "工作台", icon: "🏠" },
  { href: "/after-sales", label: "售后订单", icon: "📋" },
  { href: "/return", label: "退货订单", icon: "📦" },
  { href: "/replace", label: "补发订单", icon: "🔄" },
  { href: "/sales-stats", label: "销售订单", icon: "📈" },
  { href: "/wangdiantong-orders", label: "发货订单", icon: "📦", children: [
    { href: "/wangdiantong-orders", label: "旺店通订单", icon: "📦" },
    { href: "/wangdiantong-orders/daily-shipping", label: "发货报表", icon: "📊" },
    { href: "/wangdiantong-orders/returns", label: "退换管理", icon: "🔄" },
  ] },
  { href: "/cashback", label: "返现订单", icon: "💰" },
  { href: "/invoice", label: "发票订单", icon: "🧾" },
  { href: "/knowledge-base", label: "知识库", icon: "📚" },
  { 
    href: "/reports", 
    label: "报表数据", 
    icon: "📊",
    children: [
      { href: "/reports/quality", label: "质量报告", icon: "✅" },
      { href: "/reports/return", label: "退货报告", icon: "📉" },
    ]
  },
  { 
    href: "/database", 
    label: "数据库", 
    icon: "🗄️",
    children: [
      { href: "/exchange-codes", label: "兑换码", icon: "🎫" },
      { href: "/product-params", label: "产品参数", icon: "📐" },
      { href: "/staff-schedule", label: "客服排班", icon: "📅" },
      { href: "/customer-accounts", label: "客服账号", icon: "👤" },
      { href: "/offline-stores", label: "线下门店", icon: "🏪" },
      { href: "/settings/erp-codes", label: "ERP编码", icon: "🔢" },
    ]
  },
];

function NavigationPending() {
  const { pending } = useLinkStatus();
  return pending ? <Loader2 role="status" aria-label="正在切换页面" className="ml-auto h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none" /> : null;
}

function WorkspaceTabs({ menus, userId }: { menus: NavItem[]; userId: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const links = menus.flatMap(item => item.children?.length ? item.children : [item]);
  const labels = new Map(links.map(item => [item.href, item.label]));
  const activePath = links.filter(item => pathname === item.href || (item.href !== '/' && pathname.startsWith(`${item.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? '/';
  const storageKey = `kefu:workspace-tabs:${userId}`;
  const [openPaths, setOpenPaths] = useState<string[]>(() => {
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem(storageKey) || '[]');
      if (Array.isArray(saved)) return [...new Set(['/', ...saved.filter((path): path is string => typeof path === 'string' && labels.has(path))])];
    } catch { /* Browser storage can be unavailable. */ }
    return ['/'];
  });
  const activeRef = useRef<HTMLDivElement>(null);
  const visiblePaths = [...new Set([...openPaths, activePath])].filter(path => labels.has(path));

  useEffect(() => {
    setOpenPaths(previous => previous.includes(activePath) ? previous : [...previous, activePath]);
  }, [activePath]);

  useEffect(() => {
    try { sessionStorage.setItem(storageKey, JSON.stringify(openPaths)); } catch { /* Keep navigation available without storage. */ }
  }, [storageKey, openPaths]);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activePath]);

  function closeTab(path: string) {
    if (path === '/') return;
    const remaining = visiblePaths.filter(value => value !== path);
    if (path === activePath) {
      const index = visiblePaths.indexOf(path);
      router.replace(remaining[Math.max(0, index - 1)] ?? '/');
    }
    setOpenPaths(remaining);
  }

  return (
    <nav aria-label="已打开的板块" className="flex h-11 shrink-0 items-end gap-1 overflow-x-auto overflow-y-hidden border-b border-gray-200 bg-gray-100 px-2 pt-1">
      {visiblePaths.map(path => {
        const active = path === activePath;
        const label = labels.get(path);
        return (
          <div key={path} ref={active ? activeRef : null} className={`flex h-9 shrink-0 items-center gap-1 rounded-t-md border-t-2 px-2 ${active ? 'border-blue-600 bg-white text-blue-700' : 'border-transparent text-gray-600 hover:bg-gray-200'}`}>
            <Link href={path} prefetch={false} aria-current={active ? 'page' : undefined} className={`flex items-center gap-1 whitespace-nowrap px-2 text-sm ${active ? 'font-semibold' : 'font-medium'}`}>
              {label}<NavigationPending />
            </Link>
            {path !== '/' && <button type="button" aria-label={`关闭${label}`} title={`关闭${label}`} onClick={() => closeTab(path)} className="rounded p-1 text-gray-400 hover:bg-gray-200 hover:text-gray-800"><X className="h-3.5 w-3.5" /></button>}
          </div>
        );
      })}
    </nav>
  );
}
const scrollPositions = new Map<string, number>();

function PageScroll({ pageKey, children }: { pageKey: string; children: React.ReactNode }) {
  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const restoring = useRef(false);
  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element || !content.current) return;
    const target = scrollPositions.get(pageKey) ?? 0;
    restoring.current = target > 0;
    const restore = () => {
      if (!restoring.current) return;
      element.scrollTop = target;
      if (element.scrollTop >= target - 1) restoring.current = false;
    };
    const stop = () => {
      restoring.current = false;
      scrollPositions.set(pageKey, element.scrollTop);
    };
    // The list may be short while its API request is still loading.
    const observer = new ResizeObserver(restore);
    observer.observe(content.current);
    observer.observe(element);
    element.addEventListener('wheel', stop, { passive: true });
    element.addEventListener('touchstart', stop, { passive: true });
    element.addEventListener('pointerdown', stop);
    element.addEventListener('keydown', stop);
    restore();
    return () => {
      observer.disconnect();
      element.removeEventListener('wheel', stop);
      element.removeEventListener('touchstart', stop);
      element.removeEventListener('pointerdown', stop);
      element.removeEventListener('keydown', stop);
    };
  }, [pageKey]);
  return (
    <div ref={viewport} className="flex-1 overflow-auto" style={{ minHeight: 0 }} onScroll={event => {
      if (!restoring.current) scrollPositions.set(pageKey, event.currentTarget.scrollTop);
    }}>
      <div ref={content} className="min-h-full flow-root pb-4">{children}</div>
      <DashboardTableScrollbar viewport={viewport} />
    </div>
  );
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<UserWithRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [returnNotices, setReturnNotices] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [expandedMenus, setExpandedMenus] = useState<Set<string>>(new Set());

  const toggleMenu = (href: string) => {
    setExpandedMenus(prev => {
      const newSet = new Set(prev);
      if (newSet.has(href)) {
        newSet.delete(href);
      } else {
        newSet.add(href);
      }
      return newSet;
    });
  };

  useEffect(() => {
    setMounted(true);
    let current = true;
    fetch('/api/auth/session', { cache: 'no-store', signal: AbortSignal.timeout(15_000) })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || '登录状态检查失败');
        if (current) {
          setAuthError("");
          setUser(result.success ? result.data : null);
        }
      })
      .catch(error => {
        if (current) {
          setUser(null);
          setAuthError(error?.name === 'TimeoutError' || error?.name === 'AbortError'
            ? '连接客服系统超时，请检查网络后重试'
            : '登录状态加载失败，请重试');
        }
      })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, []);

  useEffect(() => {
    if (!mounted) return;
    
    // 客户端挂载后，如果仍然没有用户，重定向到登录页
    if (!loading && !user && !authError) {
      router.push("/login");
    }
  }, [mounted, loading, user, authError, router]);

  // 定时检查自动备份（每5分钟检查一次）
  useEffect(() => {
    if (!user) return;
    
    // 首次加载时检查一次
    fetch("/api/backup/schedule").catch(() => {});
    
    // 设置定时器，每5分钟检查一次
    const interval = setInterval(() => {
      fetch("/api/backup/schedule").catch(() => {});
    }, 5 * 60 * 1000); // 5分钟
    
    return () => clearInterval(interval);
  }, [user]);

  useEffect(() => {
    if(!user) return;
    let active=true;
    const check=()=>{if(document.hidden)return; fetch('/api/wangdiantong-returns/notices',{cache:'no-store'}).then(r=>r.json()).then(r=>{if(active&&r.success)setReturnNotices(r.data.unread);}).catch(()=>{});};
    check(); const timer=setInterval(check,60000);
    window.addEventListener('wdt-returns-changed',check); document.addEventListener('visibilitychange',check);
    return ()=>{active=false;clearInterval(timer);window.removeEventListener('wdt-returns-changed',check);document.removeEventListener('visibilitychange',check);};
  },[user]);

  const handleLogout = async () => {
    localStorage.removeItem("user");
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.push("/login");
  };

  // 客户端挂载前显示加载状态
  if (!mounted || loading) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600 mx-auto mb-3" />
          <p className="text-gray-500">正在连接客服系统...</p>
        </div>
      </div>
    );
  }

  if (authError) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-gray-50 p-4">
        <div className="text-center">
          <p className="text-red-600 mb-3">{authError}</p>
          <button
            type="button"
            className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
            onClick={() => window.location.reload()}
          >
            重试
          </button>
        </div>
      </div>
    );
  }

  // 如果没有用户，显示一个简单的提示而不是 null
  if (!user) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600 mx-auto mb-4" />
          <p className="text-gray-500">正在跳转登录页...</p>
        </div>
      </div>
    );
  }

  // 系统设置菜单（管理员和经理可见）
  const systemMenu: NavItem[] = (user?.role?.name === "admin" || user?.role?.name === "manager") ? [
    { 
      href: "/settings", 
      label: "系统设置", 
      icon: "⚙️",
      children: [
        { href: "/settings", label: "基础配置", icon: "📝" },
        { href: "/settings/backup", label: "备份设置", icon: "💾" },
        { href: "/settings/reasons", label: "售后原因", icon: "📋" },
        { href: "/settings/models", label: "产品型号", icon: "📱" },
        { href: "/settings/users", label: "账号", icon: "👤" },
        { href: "/roles", label: "角色", icon: "👥" },
      ]
    },
  ] : [];

  // 检查是否在子菜单激活
  const isInSubMenu = (item: NavItem) => {
    if (!item.children) return pathname === item.href;
    return item.children.some(child => pathname === child.href);
  };

  return (
    <div className="fixed inset-0 flex bg-gray-50">
      {/* Sidebar */}
      <aside 
        className={`${sidebarOpen ? "w-[184px]" : "w-14"} h-full bg-white border-r border-gray-200 transition-all duration-200 flex flex-col flex-shrink-0 overflow-hidden`}
        style={{ height: '100vh' }}
      >
        {/* Logo */}
        <div className="h-12 flex items-center justify-center border-b border-gray-200 flex-shrink-0 px-2">
          <div className={`flex items-center ${sidebarOpen ? "gap-1.5" : "justify-center"}`}>
            <div className="w-7 h-7 rounded bg-blue-600 flex items-center justify-center">
              <span className="text-white font-bold text-xs">视</span>
            </div>
            {sidebarOpen && (
              <span className="font-semibold text-gray-800 text-sm">视感科技</span>
            )}
          </div>
        </div>

        {/* Navigation */}
        <nav 
          className="flex-1 py-2 overflow-y-auto overflow-x-hidden"
          style={{ minHeight: 0 }}
        >
          {[...navItems, ...systemMenu].map((item) => {
            const isActive = pathname === item.href;
            const hasChildren = item.children && item.children.length > 0;
            const isSubActive = hasChildren && isInSubMenu(item);

            if (hasChildren && sidebarOpen) {
              const isExpanded = expandedMenus.has(item.href);
              return (
                <div key={item.href}>
                  <button
                    onClick={() => toggleMenu(item.href)}
                    className={`w-[calc(100%_-_8px)] flex items-center mx-1 my-0.5 px-2 py-2 gap-1 rounded-lg transition-colors ${
                      isSubActive
                        ? "bg-blue-50 text-blue-600 font-medium"
                        : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                    }`}
                  >
                    <span className="text-base">{item.icon}</span>
                    <span className="ml-1 text-sm whitespace-nowrap flex-1 min-w-0 text-left">{item.label}</span>
                    <ChevronRight className={`h-3 w-3 shrink-0 transition-transform ${isExpanded ? "rotate-90" : ""}`} />
                  </button>
                  {/* 子菜单 - 仅在展开时显示 */}
                  {isExpanded && (
                    <div className="ml-3">
                      {item.children!.map((child) => (
                        <Link
                          key={child.href}
                          href={child.href}
                          className={`flex items-center mx-1 my-0.5 px-2 py-1.5 rounded-lg transition-colors text-xs ${
                            pathname === child.href
                              ? "bg-blue-50 text-blue-600 font-medium"
                              : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"
                          }`}
                        >
                          <span className="text-sm mr-1.5 shrink-0">{child.icon}</span>
                          <span className="text-sm whitespace-nowrap flex-1 min-w-0">{child.label}</span>
                          <NavigationPending />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center mx-1 my-0.5 px-2 py-2 rounded-lg transition-colors ${
                  isActive
                    ? "bg-blue-50 text-blue-600 font-medium"
                    : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                }`}
              >
                <span className="text-base">{item.icon}</span>
                {sidebarOpen && <span className="ml-2 text-sm whitespace-nowrap">{item.label}</span>}
                <NavigationPending />
              </Link>
            );
          })}
        </nav>

        <div className="shrink-0 px-1.5 pb-1">
          <InstallKefuButton compact={!sidebarOpen} className="w-full" />
        </div>

        {/* User Profile */}
        <div className="border-t border-gray-200 p-1.5 flex-shrink-0">
          <div className={`flex items-center ${sidebarOpen ? "" : "justify-center"}`}>
            <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
              <User className="h-3.5 w-3.5 text-blue-600" />
            </div>
            {sidebarOpen && (
              <div className="ml-2 flex-1 min-w-0">
                <p className="text-xs font-medium text-gray-800 truncate">{user.displayName}</p>
                <p className="text-xs text-gray-500">{user.role?.name === "admin" ? "管理员" : user.role?.name}</p>
              </div>
            )}
            {sidebarOpen && (
              <button
                onClick={handleLogout}
                className="p-1 text-gray-400 hover:text-red-500 transition-colors flex-shrink-0"
                title="退出"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Toggle Button */}
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-2 border-t border-gray-200 text-gray-400 hover:text-gray-600 transition-colors flex-shrink-0"
        >
          <ChevronDown className={`h-4 w-4 mx-auto transition-transform ${sidebarOpen ? "" : "rotate-180"}`} />
        </button>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <WorkspaceTabs key={user.id} userId={user.id} menus={[...navItems, ...systemMenu]} />
        {returnNotices>0 && <Link href="/wangdiantong-orders/returns" className="shrink-0 bg-amber-50 border-b border-amber-200 px-4 py-2 text-sm text-amber-800 flex items-center justify-between"><span>🔔 旺店通有 {returnNotices} 条新的退货、换货或维修申请</span><span className="font-medium">查看退换管理 →</span></Link>}
        {/* Page Content */}
        <PageScroll key={user.id + pathname} pageKey={user.id + pathname}>
          {children}
        </PageScroll>
      </main>

      {/* Toast notifications */}
      <Toaster />
    </div>
  );
}
