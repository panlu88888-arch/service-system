"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { Loader2, LogOut, User, ChevronDown } from "lucide-react";
import { UserWithRole } from "@/types";

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<UserWithRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    
    // 从 localStorage 读取用户信息
    const cachedUser = localStorage.getItem("user");
    if (cachedUser) {
      try {
        const parsed = JSON.parse(cachedUser);
        if (parsed && parsed.id) {
          setUser(parsed);
          setLoading(false);
          return;
        }
      } catch {
        localStorage.removeItem("user");
      }
    }
    
    // 如果没有缓存用户，跳转到登录页
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    
    // 客户端挂载后，如果仍然没有用户，重定向到登录页
    if (!loading && !user) {
      router.push("/login");
    }
  }, [mounted, loading, user, router]);

  const handleLogout = async () => {
    localStorage.removeItem("user");
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.push("/login");
  };

  // 客户端挂载前显示加载状态
  if (!mounted || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  // 如果没有用户，显示一个简单的提示而不是 null
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600 mx-auto mb-4" />
          <p className="text-gray-500">正在跳转登录页...</p>
        </div>
      </div>
    );
  }

  const navItems = [
    { href: "/", label: "工作台", icon: "🏠" },
    { href: "/after-sales", label: "售后订单管理", icon: "📋" },
    { href: "/return", label: "退货订单管理", icon: "📦" },
    { href: "/replace", label: "补寄换货管理", icon: "🔄" },
    ...(user?.role?.name === "admin" ? [
      { href: "/settings", label: "系统设置", icon: "⚙️" },
      { href: "/roles", label: "角色管理", icon: "👥" },
    ] : []),
  ];

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-purple-50 via-pink-50 to-orange-50">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? "w-64" : "w-20"} bg-gradient-to-b from-[#1a1a2e] via-[#2d1b4e] to-[#1a1a2e] shadow-2xl transition-all duration-300 flex flex-col`}>
        {/* Logo */}
        <div className="h-16 flex items-center justify-center border-b border-white/10">
          <div className={`flex items-center gap-2 ${sidebarOpen ? "" : "justify-center"}`}>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-400 via-pink-500 to-purple-600 flex items-center justify-center shadow-lg">
              <span className="text-white font-bold text-lg">视</span>
            </div>
            {sidebarOpen && (
              <div>
                <h1 className="font-bold text-xl bg-gradient-to-r from-pink-400 via-purple-400 to-orange-400 bg-clip-text text-transparent">
                  视感科技
                </h1>
              </div>
            )}
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-4">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center px-6 py-3 mx-2 rounded-xl transition-all ${
                  isActive 
                    ? "bg-gradient-to-r from-pink-500/30 to-purple-500/30 text-white border border-pink-500/30 shadow-lg shadow-pink-500/10" 
                    : "text-white/70 hover:bg-white/5 hover:text-white"
                }`}
              >
                <span className="text-xl mr-3">{item.icon}</span>
                {sidebarOpen && <span className="font-medium">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* User Profile */}
        <div className="border-t border-white/10 p-4">
          <div className={`flex items-center ${sidebarOpen ? "" : "justify-center"}`}>
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-pink-400 to-purple-500 flex items-center justify-center shadow-lg">
              <User className="h-5 w-5 text-white" />
            </div>
            {sidebarOpen && (
              <div className="ml-3 flex-1">
                <p className="text-sm font-medium text-white">{user.displayName}</p>
                <p className="text-xs text-white/60">{user.role?.name === "admin" ? "管理员" : user.role?.name}</p>
              </div>
            )}
            {sidebarOpen && (
              <button
                onClick={handleLogout}
                className="p-2 text-white/40 hover:text-red-400 transition-colors"
                title="退出登录"
              >
                <LogOut className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>

        {/* Toggle Button */}
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-4 border-t border-white/10 text-white/40 hover:text-white/80 transition-colors"
        >
          <ChevronDown className={`h-5 w-5 mx-auto transition-transform ${sidebarOpen ? "" : "rotate-180"}`} />
        </button>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Page Header */}
        <header className="h-16 bg-white border-b border-gray-200 flex items-center px-6">
          <h2 className="text-lg font-semibold text-gray-800">
            {navItems.find((item) => pathname === item.href)?.label || "数据管理"}
          </h2>
        </header>

        {/* Page Content */}
        <div className="flex-1 overflow-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
