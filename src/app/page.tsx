"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogOut, User, ChevronDown } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { UserWithRole } from "@/types";

interface Stats {
  afterSalesTotal: number;
  returnTotal: number;
  exchangeTotal: number;
  repairTotal: number;
  todayExchange: number;
  todayRepair: number;
}

export default function HomePage() {
  const router = useRouter();
  const [user, setUser] = useState<UserWithRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [stats, setStats] = useState<Stats>({
    afterSalesTotal: 0,
    returnTotal: 0,
    exchangeTotal: 0,
    repairTotal: 0,
    todayExchange: 0,
    todayRepair: 0,
  });
  const [statsLoading, setStatsLoading] = useState(true);

  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split("T")[0];
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split("T")[0];
      const today = now.toISOString().split("T")[0];

      const [afterSalesRes, returnRes, exchangeRes, repairRes] = await Promise.all([
        fetch(`/api/after-sales?startDate=${firstDay}&endDate=${lastDay}`),
        fetch(`/api/return?startDate=${firstDay}&endDate=${lastDay}`),
        fetch(`/api/replace?startDate=${firstDay}&endDate=${lastDay}&afterSalesType=换货`),
        fetch(`/api/replace?startDate=${firstDay}&endDate=${lastDay}&afterSalesType=维修`),
      ]);

      const afterSalesData = await afterSalesRes.json();
      const returnData = await returnRes.json();
      const exchangeData = await exchangeRes.json();
      const repairData = await repairRes.json();

      setStats({
        afterSalesTotal: afterSalesData.orders?.length || 0,
        returnTotal: returnData.orders?.length || 0,
        exchangeTotal: exchangeData.orders?.length || 0,
        repairTotal: repairData.orders?.length || 0,
        todayExchange: exchangeData.orders?.filter((o: { date: string }) => o.date === today).length || 0,
        todayRepair: repairData.orders?.filter((o: { date: string }) => o.date === today).length || 0,
      });
    } catch (error) {
      console.error("Failed to fetch stats:", error);
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    setMounted(true);
    
    const cachedUser = localStorage.getItem("user");
    if (cachedUser) {
      try {
        const parsed = JSON.parse(cachedUser);
        if (parsed && parsed.id) {
          setUser(parsed);
          setLoading(false);
          fetchStats();
          return;
        }
      } catch {
        localStorage.removeItem("user");
      }
    }
    
    setLoading(false);
  }, [fetchStats]);

  useEffect(() => {
    if (!mounted) return;
    if (!loading && !user) {
      router.push("/login");
    }
  }, [mounted, loading, user, router]);

  const handleLogout = async () => {
    localStorage.removeItem("user");
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.push("/login");
  };

  if (!mounted || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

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

  const currentMonth = new Date().toLocaleDateString("zh-CN", { year: "numeric", month: "long" });

  const navItems = [
    { href: "/", label: "工作台", icon: "🏠" },
    { href: "/after-sales", label: "售后订单管理", icon: "📋" },
    { href: "/return", label: "退货订单管理", icon: "📦" },
    { href: "/replace", label: "补寄换货管理", icon: "🔄" },
    ...(user?.role?.name === "admin" ? [{ href: "/settings", label: "系统设置", icon: "⚙️" }] : []),
  ];

  const statCards = [
    { title: "当月售后订单", value: stats.afterSalesTotal, icon: "📋", color: "blue", link: "/after-sales" },
    { title: "当月退货订单", value: stats.returnTotal, icon: "📦", color: "orange", link: "/return" },
    { title: "当月换货订单", value: stats.exchangeTotal, icon: "🔄", color: "green", link: "/replace" },
    { title: "当月维修订单", value: stats.repairTotal, icon: "🔧", color: "purple", link: "/replace" },
  ];

  return (
    <div className="min-h-screen flex bg-gray-50">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? "w-56" : "w-16"} bg-white border-r border-gray-200 transition-all duration-200 flex flex-col`}>
        <div className="h-14 flex items-center justify-center border-b border-gray-200">
          <div className={`flex items-center ${sidebarOpen ? "gap-2" : "justify-center"}`}>
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
              <span className="text-white font-bold text-sm">视</span>
            </div>
            {sidebarOpen && (
              <span className="font-semibold text-gray-800 text-base">视感科技</span>
            )}
          </div>
        </div>
        <nav className="flex-1 py-3">
          {navItems.map((item) => {
            const isActive = "/" === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center mx-2 my-0.5 px-3 py-2.5 rounded-lg transition-colors ${
                  isActive 
                    ? "bg-blue-50 text-blue-600 font-medium" 
                    : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                }`}
              >
                <span className="text-lg">{item.icon}</span>
                {sidebarOpen && <span className="ml-3 text-sm">{item.label}</span>}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-gray-200 p-3">
          <div className={`flex items-center ${sidebarOpen ? "" : "justify-center"}`}>
            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
              <User className="h-4 w-4 text-blue-600" />
            </div>
            {sidebarOpen && (
              <div className="ml-2 flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-800 truncate">{user.displayName}</p>
                <p className="text-xs text-gray-500">{user.role?.name === "admin" ? "管理员" : user.role?.name}</p>
              </div>
            )}
            {sidebarOpen && (
              <button onClick={handleLogout} className="p-1.5 text-gray-400 hover:text-red-500 transition-colors" title="退出">
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
        <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-3 border-t border-gray-200 text-gray-400 hover:text-gray-600 transition-colors">
          <ChevronDown className={`h-4 w-4 mx-auto transition-transform ${sidebarOpen ? "" : "rotate-180"}`} />
        </button>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-gray-200 flex items-center px-6">
          <h2 className="text-base font-medium text-gray-800">工作台</h2>
        </header>

        <div className="flex-1 overflow-auto p-6">
          {/* Header Card */}
          <div className="bg-blue-600 text-white px-5 py-4 rounded-lg mb-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                  <span className="text-2xl">🏠</span>
                </div>
                <div>
                  <h1 className="text-lg font-medium">工作台</h1>
                  <p className="text-blue-200 text-sm">{currentMonth}</p>
                </div>
              </div>
              <Button variant="outline" className="bg-white/20 border-white/30 text-white hover:bg-white/30" onClick={() => router.push("/after-sales")}>
                进入订单管理
              </Button>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {statCards.map((card) => (
              <button key={card.title} onClick={() => router.push(card.link)} className="bg-white rounded-lg p-5 shadow-sm border border-gray-100 hover:shadow-md transition-shadow text-left">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-gray-500 mb-1">{card.title}</p>
                    <p className="text-2xl font-semibold text-gray-800">{statsLoading ? "-" : card.value}</p>
                  </div>
                  <span className="text-3xl">{card.icon}</span>
                </div>
              </button>
            ))}
          </div>

          {/* Today's Tasks */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-100 mb-6">
            <div className="px-5 py-4 border-b border-gray-100">
              <h2 className="text-base font-medium text-gray-800 flex items-center gap-2">
                <span className="text-lg">📌</span> 今日待办
              </h2>
            </div>
            <div className="p-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-gray-100 rounded-lg p-4 hover:border-blue-200 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                      <span className="text-xl">🔄</span>
                    </div>
                    <div className="flex-1">
                      <h3 className="text-sm font-medium text-gray-800">换货订单进行中</h3>
                      <p className="text-xs text-gray-500 mt-0.5">需要处理的换货申请</p>
                    </div>
                    <div className="text-right">
                      <span className="text-xl font-semibold text-green-600">{statsLoading ? "-" : stats.todayExchange}</span>
                      <p className="text-xs text-gray-400">今日新增</p>
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t border-gray-100">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-500">总进行中</span>
                      <span className="text-sm font-medium text-gray-700">{stats.exchangeTotal}</span>
                    </div>
                  </div>
                </div>
                <div className="border border-gray-100 rounded-lg p-4 hover:border-purple-200 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                      <span className="text-xl">🔧</span>
                    </div>
                    <div className="flex-1">
                      <h3 className="text-sm font-medium text-gray-800">维修订单进行中</h3>
                      <p className="text-xs text-gray-500 mt-0.5">需要处理的维修申请</p>
                    </div>
                    <div className="text-right">
                      <span className="text-xl font-semibold text-purple-600">{statsLoading ? "-" : stats.todayRepair}</span>
                      <p className="text-xs text-gray-400">今日新增</p>
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t border-gray-100">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-500">总进行中</span>
                      <span className="text-sm font-medium text-gray-700">{stats.repairTotal}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Links */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { icon: "📋", title: "售后订单管理", desc: "查看全部售后订单", link: "/after-sales" },
              { icon: "📦", title: "退货订单管理", desc: "处理退货退款", link: "/return" },
              { icon: "🔄", title: "补寄换货管理", desc: "换货补寄发货", link: "/replace" },
            ].map((item) => (
              <button key={item.title} onClick={() => router.push(item.link)} className="bg-white rounded-lg shadow-sm border border-gray-100 p-4 flex items-center gap-4 hover:shadow-md transition-shadow">
                <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
                  <span className="text-xl">{item.icon}</span>
                </div>
                <div className="text-left">
                  <h4 className="text-sm font-medium text-gray-800">{item.title}</h4>
                  <p className="text-xs text-gray-500">{item.desc}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
