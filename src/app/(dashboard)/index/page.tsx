"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";

interface Stats {
  afterSalesTotal: number;
  returnTotal: number;
  exchangeTotal: number;
  repairTotal: number;
  todayExchange: number;
  todayRepair: number;
}

export default function DashboardIndex() {
  const [stats, setStats] = useState<Stats>({
    afterSalesTotal: 0,
    returnTotal: 0,
    exchangeTotal: 0,
    repairTotal: 0,
    todayExchange: 0,
    todayRepair: 0,
  });
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const fetchStats = useCallback(async () => {
    setLoading(true);
    try {
      // 获取当月日期范围
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split("T")[0];
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split("T")[0];
      const today = now.toISOString().split("T")[0];

      // 获取售后订单统计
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
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const currentMonth = new Date().toLocaleDateString("zh-CN", { year: "numeric", month: "long" });

  const statCards = [
    {
      title: "当月售后订单",
      value: stats.afterSalesTotal,
      icon: "📋",
      color: "from-blue-500 to-blue-600",
      bgColor: "bg-blue-50",
      textColor: "text-blue-600",
      link: "/after-sales",
    },
    {
      title: "当月退货订单",
      value: stats.returnTotal,
      icon: "📦",
      color: "from-orange-500 to-orange-600",
      bgColor: "bg-orange-50",
      textColor: "text-orange-600",
      link: "/return",
    },
    {
      title: "当月换货订单",
      value: stats.exchangeTotal,
      icon: "🔄",
      color: "from-green-500 to-green-600",
      bgColor: "bg-green-50",
      textColor: "text-green-600",
      link: "/replace",
    },
    {
      title: "当月维修订单",
      value: stats.repairTotal,
      icon: "🔧",
      color: "from-purple-500 to-purple-600",
      bgColor: "bg-purple-50",
      textColor: "text-purple-600",
      link: "/replace",
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-[#1E3A5F] text-white px-6 py-4">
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
          <Button
            variant="outline"
            className="bg-white/10 border-white/20 text-white hover:bg-white/20"
            onClick={() => router.push("/after-sales")}
          >
            进入订单管理
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="p-6">
        {/* 统计卡片 */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {statCards.map((card, index) => (
            <button
              key={index}
              onClick={() => router.push(card.link)}
              className={`bg-gradient-to-br ${card.color} rounded-xl p-6 text-white shadow-lg hover:shadow-xl transition-all hover:-translate-y-1 text-left`}
            >
              <div className="flex items-center justify-between mb-4">
                <span className="text-4xl">{card.icon}</span>
                <svg className="w-6 h-6 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </div>
              <p className="text-blue-100 text-sm mb-1">{card.title}</p>
              <p className="text-3xl font-bold">{loading ? "-" : card.value}</p>
            </button>
          ))}
        </div>

        {/* 今日待办 */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
              <span className="text-xl">📌</span>
              今日待办
            </h2>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 换货订单进行中 */}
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
                    <span className="text-2xl font-bold text-green-500">
                      {loading ? "-" : stats.todayExchange}
                    </span>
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

              {/* 维修订单进行中 */}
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
                    <span className="text-2xl font-bold text-purple-500">
                      {loading ? "-" : stats.todayRepair}
                    </span>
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

        {/* 快捷入口 */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            onClick={() => router.push("/after-sales")}
            className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 flex items-center gap-4 hover:border-blue-300 transition-colors"
          >
            <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
              <span className="text-xl">📋</span>
            </div>
            <div className="text-left">
              <h4 className="font-medium text-gray-800">售后订单管理</h4>
              <p className="text-sm text-gray-500">查看全部售后订单</p>
            </div>
          </button>
          <button
            onClick={() => router.push("/return")}
            className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 flex items-center gap-4 hover:border-orange-300 transition-colors"
          >
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
              <span className="text-xl">📦</span>
            </div>
            <div className="text-left">
              <h4 className="font-medium text-gray-800">退货订单管理</h4>
              <p className="text-sm text-gray-500">处理退货退款</p>
            </div>
          </button>
          <button
            onClick={() => router.push("/replace")}
            className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 flex items-center gap-4 hover:border-green-300 transition-colors"
          >
            <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
              <span className="text-xl">🔄</span>
            </div>
            <div className="text-left">
              <h4 className="font-medium text-gray-800">补寄换货管理</h4>
              <p className="text-sm text-gray-500">换货补寄发货</p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
