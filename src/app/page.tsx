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
    { title: "当月售后订单", value: stats.afterSalesTotal, icon: "📋", color: "from-pink-500 to-rose-500", link: "/after-sales" },
    { title: "当月退货订单", value: stats.returnTotal, icon: "📦", color: "from-orange-500 to-amber-500", link: "/return" },
    { title: "当月换货订单", value: stats.exchangeTotal, icon: "🔄", color: "from-green-500 to-emerald-500", link: "/replace" },
    { title: "当月维修订单", value: stats.repairTotal, icon: "🔧", color: "from-purple-500 to-violet-500", link: "/replace" },
  ];

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-purple-50 via-pink-50 to-orange-50">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? "w-64" : "w-20"} bg-gradient-to-b from-[#1a1a2e] via-[#2d1b4e] to-[#1a1a2e] shadow-2xl transition-all duration-300 flex flex-col`}>
        <div className="h-16 flex items-center justify-center border-b border-white/10">
          <div className={`flex items-center gap-2 ${sidebarOpen ? "" : "justify-center"}`}>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-400 via-pink-500 to-purple-600 flex items-center justify-center shadow-lg">
              <span className="text-white font-bold text-lg">视</span>
            </div>
            {sidebarOpen && (
              <h1 className="font-bold text-xl bg-gradient-to-r from-pink-400 via-purple-400 to-orange-400 bg-clip-text text-transparent">
                视感科技
              </h1>
            )}
          </div>
        </div>
        <nav className="flex-1 py-4">
          {navItems.map((item) => {
            const isActive = "/" === item.href;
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
              <button onClick={handleLogout} className="p-2 text-white/40 hover:text-red-400 transition-colors" title="退出登录">
                <LogOut className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
        <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-4 border-t border-white/10 text-white/40 hover:text-white/80 transition-colors">
          <ChevronDown className={`h-5 w-5 mx-auto transition-transform ${sidebarOpen ? "" : "rotate-180"}`} />
        </button>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white/80 backdrop-blur-xl border-b border-gray-200/50 flex items-center px-6">
          <h2 className="text-lg font-semibold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">工作台</h2>
        </header>

        <div className="flex-1 overflow-auto p-6">
          {/* Header */}
          <div className="bg-gradient-to-r from-purple-600 via-pink-600 to-orange-500 text-white px-6 py-4 rounded-2xl mb-6 shadow-xl shadow-purple-500/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm">
                  <span className="text-3xl">🏠</span>
                </div>
                <div>
                  <h1 className="text-2xl font-bold">欢迎回来</h1>
                  <p className="text-white/70 text-sm">{currentMonth}</p>
                </div>
              </div>
              <Button variant="outline" className="bg-white/20 backdrop-blur-sm border-white/30 text-white hover:bg-white/30" onClick={() => router.push("/after-sales")}>
                进入订单管理
              </Button>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {statCards.map((card, index) => (
              <button key={index} onClick={() => router.push(card.link)} className={`bg-gradient-to-br ${card.color} rounded-2xl p-6 text-white shadow-xl hover:shadow-2xl transition-all hover:-translate-y-2 text-left group`}>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-4xl group-hover:scale-110 transition-transform">{card.icon}</span>
                  <svg className="w-6 h-6 opacity-50 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
                <p className="text-white/80 text-sm mb-1">{card.title}</p>
                <p className="text-3xl font-bold">{statsLoading ? "-" : card.value}</p>
              </button>
            ))}
          </div>

          {/* Today's Tasks */}
          <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-lg border border-gray-200/50 mb-8">
            <div className="px-6 py-4 border-b border-gray-100/50">
              <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                <span className="text-xl">📌</span>今日待办
              </h2>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-gradient-to-br from-green-50 to-emerald-50 border border-green-200/50 rounded-xl p-5 hover:shadow-lg transition-all hover:-translate-y-1">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-gradient-to-br from-green-400 to-emerald-500 rounded-xl flex items-center justify-center shadow-lg shadow-green-500/30">
                      <span className="text-2xl">🔄</span>
                    </div>
                    <div className="flex-1">
                      <h3 className="font-medium text-gray-800">换货订单进行中</h3>
                      <p className="text-sm text-gray-500 mt-1">需要处理的换货申请</p>
                    </div>
                    <div className="text-right">
                      <span className="text-2xl font-bold bg-gradient-to-r from-green-500 to-emerald-500 bg-clip-text text-transparent">{statsLoading ? "-" : stats.todayExchange}</span>
                      <p className="text-xs text-gray-400">今日新增</p>
                    </div>
                  </div>
                  <div className="mt-4 pt-4 border-t border-green-100">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-500">总进行中</span>
                      <span className="font-semibold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">{stats.exchangeTotal}</span>
                    </div>
                  </div>
                </div>
                <div className="bg-gradient-to-br from-purple-50 to-violet-50 border border-purple-200/50 rounded-xl p-5 hover:shadow-lg transition-all hover:-translate-y-1">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-gradient-to-br from-purple-400 to-violet-500 rounded-xl flex items-center justify-center shadow-lg shadow-purple-500/30">
                      <span className="text-2xl">🔧</span>
                    </div>
                    <div className="flex-1">
                      <h3 className="font-medium text-gray-800">维修订单进行中</h3>
                      <p className="text-sm text-gray-500 mt-1">需要处理的维修申请</p>
                    </div>
                    <div className="text-right">
                      <span className="text-2xl font-bold bg-gradient-to-r from-purple-500 to-violet-500 bg-clip-text text-transparent">{statsLoading ? "-" : stats.todayRepair}</span>
                      <p className="text-xs text-gray-400">今日新增</p>
                    </div>
                  </div>
                  <div className="mt-4 pt-4 border-t border-purple-100">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-500">总进行中</span>
                      <span className="font-semibold bg-gradient-to-r from-purple-600 to-violet-600 bg-clip-text text-transparent">{stats.repairTotal}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Links */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { icon: "📋", title: "售后订单管理", desc: "查看全部售后订单", link: "/after-sales", gradient: "from-pink-100 to-rose-100" },
              { icon: "📦", title: "退货订单管理", desc: "处理退货退款", link: "/return", gradient: "from-orange-100 to-amber-100" },
              { icon: "🔄", title: "补寄换货管理", desc: "换货补寄发货", link: "/replace", gradient: "from-green-100 to-emerald-100" },
            ].map((item, i) => (
              <button key={i} onClick={() => router.push(item.link)} className={`bg-gradient-to-br ${item.gradient} rounded-xl shadow-sm border border-gray-200/50 p-4 flex items-center gap-4 hover:shadow-lg transition-all hover:-translate-y-1`}>
                <div className="w-12 h-12 bg-white/80 rounded-xl flex items-center justify-center shadow-sm">
                  <span className="text-2xl">{item.icon}</span>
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
