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
    <div className="min-h-screen flex bg-gray-50">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? "w-64" : "w-20"} bg-white border-r border-gray-200 transition-all duration-300 flex flex-col`}>
        {/* Logo */}
        <div className="h-16 flex items-center justify-center border-b border-gray-200">
          <h1 className={`font-bold text-[#1E3A5F] ${sidebarOpen ? "text-xl" : "text-2xl"}`}>
            {sidebarOpen ? "视感科技" : "视"}
          </h1>
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-4">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center px-6 py-3 text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition-colors ${
                pathname === item.href ? "bg-blue-50 text-blue-600 border-r-4 border-blue-600" : ""
              }`}
            >
              <span className="text-xl mr-3">{item.icon}</span>
              {sidebarOpen && <span className="font-medium">{item.label}</span>}
            </Link>
          ))}
        </nav>

        {/* User Profile */}
        <div className="border-t border-gray-200 p-4">
          <div className={`flex items-center ${sidebarOpen ? "" : "justify-center"}`}>
            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
              <User className="h-5 w-5 text-blue-600" />
            </div>
            {sidebarOpen && (
              <div className="ml-3 flex-1">
                <p className="text-sm font-medium text-gray-900">{user.displayName}</p>
                <p className="text-xs text-gray-500">{user.role?.name === "admin" ? "管理员" : user.role?.name}</p>
              </div>
            )}
            {sidebarOpen && (
              <button
                onClick={handleLogout}
                className="p-2 text-gray-400 hover:text-red-500 transition-colors"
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
          className="p-4 border-t border-gray-200 text-gray-400 hover:text-gray-600 transition-colors"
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
