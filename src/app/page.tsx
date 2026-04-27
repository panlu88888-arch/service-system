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
    { title: "当月售后订单", value: stats.afterSalesTotal, icon: "📋", color: "from-blue-500 to-blue-600", link: "/after-sales" },
    { title: "当月退货订单", value: stats.returnTotal, icon: "📦", color: "from-orange-500 to-orange-600", link: "/return" },
    { title: "当月换货订单", value: stats.exchangeTotal, icon: "🔄", color: "from-green-500 to-green-600", link: "/replace" },
    { title: "当月维修订单", value: stats.repairTotal, icon: "🔧", color: "from-purple-500 to-purple-600", link: "/replace" },
  ];

  return (
    <div className="min-h-screen flex bg-gray-50">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? "w-64" : "w-20"} bg-white border-r border-gray-200 transition-all duration-300 flex flex-col`}>
        <div className="h-16 flex items-center justify-center border-b border-gray-200">
          <h1 className={`font-bold text-[#1E3A5F] ${sidebarOpen ? "text-xl" : "text-2xl"}`}>
            {sidebarOpen ? "视感科技" : "视"}
          </h1>
        </div>
        <nav className="flex-1 py-4">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center px-6 py-3 text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition-colors ${
                "/" === item.href ? "bg-blue-50 text-blue-600 border-r-4 border-blue-600" : ""
              }`}
            >
              <span className="text-xl mr-3">{item.icon}</span>
              {sidebarOpen && <span className="font-medium">{item.label}</span>}
            </Link>
          ))}
        </nav>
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
              <button onClick={handleLogout} className="p-2 text-gray-400 hover:text-red-500 transition-colors" title="退出登录">
                <LogOut className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
        <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-4 border-t border-gray-200 text-gray-400 hover:text-gray-600 transition-colors">
          <ChevronDown className={`h-5 w-5 mx-auto transition-transform ${sidebarOpen ? "" : "rotate-180"}`} />
        </button>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-gray-200 flex items-center px-6">
          <h2 className="text-lg font-semibold text-gray-800">工作台</h2>
        </header>

        <div className="flex-1 overflow-auto p-6">
          {/* Header */}
          <div className="bg-[#1E3A5F] text-white px-6 py-4 rounded-xl mb-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                  <span className="text-2xl">🏠</span>
                </div>
                <div>
                  <h1 className="text-xl font-semibold">工作台</h1>
                  <p className="text-sm text-blue-200">{currentMonth}</p>
                </div>
              </div>
              <Button variant="outline" className="bg-white/10 border-white/20 text-white hover:bg-white/20" onClick={() => router.push("/after-sales")}>
                进入订单管理
              </Button>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {statCards.map((card, index) => (
              <button key={index} onClick={() => router.push(card.link)} className={`bg-gradient-to-br ${card.color} rounded-xl p-6 text-white shadow-lg hover:shadow-xl transition-all hover:-translate-y-1 text-left`}>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-4xl">{card.icon}</span>
                  <svg className="w-6 h-6 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
                <p className="text-blue-100 text-sm mb-1">{card.title}</p>
                <p className="text-3xl font-bold">{statsLoading ? "-" : card.value}</p>
              </button>
            ))}
          </div>

          {/* Today's Tasks */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 mb-8">
            <div className="px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                <span className="text-xl">📌</span>今日待办
              </h2>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-gray-200 rounded-lg p-4 hover:border-green-300 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                      <span className="text-2xl">🔄</span>
                    </div>
                    <div className="flex-1">
                      <h3 className="font-medium text-gray-800">换货订单进行中</h3>
                      <p className="text-sm text-gray-500 mt-1">需要处理的换货申请</p>
                    </div>
                    <div className="text-right">
                      <span className="text-2xl font-bold text-green-500">{statsLoading ? "-" : stats.todayExchange}</span>
                      <p className="text-xs text-gray-400">今日新增</p>
                    </div>
                  </div>
                  <div className="mt-4 pt-4 border-t border-gray-100">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-500">总进行中</span>
                      <span className="font-semibold text-gray-700">{stats.exchangeTotal}</span>
                    </div>
                  </div>
                </div>
                <div className="border border-gray-200 rounded-lg p-4 hover:border-purple-300 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                      <span className="text-2xl">🔧</span>
                    </div>
                    <div className="flex-1">
                      <h3 className="font-medium text-gray-800">维修订单进行中</h3>
                      <p className="text-sm text-gray-500 mt-1">需要处理的维修申请</p>
                    </div>
                    <div className="text-right">
                      <span className="text-2xl font-bold text-purple-500">{statsLoading ? "-" : stats.todayRepair}</span>
                      <p className="text-xs text-gray-400">今日新增</p>
                    </div>
                  </div>
                  <div className="mt-4 pt-4 border-t border-gray-100">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-500">总进行中</span>
                      <span className="font-semibold text-gray-700">{stats.repairTotal}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Links */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { icon: "📋", title: "售后订单管理", desc: "查看全部售后订单", link: "/after-sales", color: "blue" },
              { icon: "📦", title: "退货订单管理", desc: "处理退货退款", link: "/return", color: "orange" },
              { icon: "🔄", title: "补寄换货管理", desc: "换货补寄发货", link: "/replace", color: "green" },
            ].map((item, i) => (
              <button key={i} onClick={() => router.push(item.link)} className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 flex items-center gap-4 hover:border-blue-300 transition-colors">
                <div className={`w-10 h-10 bg-${item.color}-100 rounded-lg flex items-center justify-center`}>
                  <span className="text-xl">{item.icon}</span>
                </div>
                <div className="text-left">
                  <h4 className="font-medium text-gray-800">{item.title}</h4>
                  <p className="text-sm text-gray-500">{item.desc}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
