"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

interface TodoTask {
  id: string;
  platform: string;
  orderNo: string;
  taskContent: string;
  isCompleted: boolean;
  createdBy: string;
  createdAt: string;
}

export default function RootPage() {
  const [tasks, setTasks] = useState<TodoTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    platform: "",
    orderNo: "",
    taskContent: "",
  });

  const fetchTasks = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/todo");
      const data = await res.json();
      setTasks(data.tasks || []);
    } catch (error) {
      console.error("Failed to fetch tasks:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.taskContent.trim()) return;

    try {
      const res = await fetch("/api/todo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        setFormData({ platform: "", orderNo: "", taskContent: "" });
        setDialogOpen(false);
        fetchTasks();
      }
    } catch (error) {
      console.error("Failed to create task:", error);
    }
  };

  const toggleComplete = async (task: TodoTask) => {
    try {
      await fetch(`/api/todo/${task.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isCompleted: !task.isCompleted }),
      });
      fetchTasks();
    } catch (error) {
      console.error("Failed to update task:", error);
    }
  };

  const deleteTask = async (id: string) => {
    try {
      await fetch(`/api/todo/${id}`, { method: "DELETE" });
      fetchTasks();
    } catch (error) {
      console.error("Failed to delete task:", error);
    }
  };

  const pendingTasks = tasks.filter((t) => !t.isCompleted);
  const completedTasks = tasks.filter((t) => t.isCompleted);

  return (
    <div className="h-full bg-gray-50">
      {/* Header */}
      <div className="bg-[#1E3A5F] text-white px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
              <span className="text-2xl">🏠</span>
            </div>
            <div>
              <h1 className="text-xl font-semibold">工作台</h1>
              <p className="text-sm text-blue-200">
                {new Date().toLocaleDateString("zh-CN", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            className="bg-white/10 border-white/20 text-white hover:bg-white/20"
            onClick={() => setDialogOpen(true)}
          >
            <Plus className="w-4 h-4 mr-1" />
            新增待办
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="p-6">
        {/* 今日待办 */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
              <span className="text-xl">📌</span>
              今日待办
              <span className="ml-2 px-2 py-0.5 bg-orange-100 text-orange-600 text-sm rounded-full">
                {pendingTasks.length}
              </span>
            </h2>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDialogOpen(true)}
              className="text-blue-600 border-blue-200 hover:bg-blue-50"
            >
              <Plus className="w-4 h-4 mr-1" />
              添加任务
            </Button>
          </div>
          <div className="p-6">
            {loading ? (
              <div className="text-center py-8 text-gray-500">加载中...</div>
            ) : tasks.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-3xl">📝</span>
                </div>
                <p className="text-gray-500 mb-4">暂无待办任务</p>
                <Button
                  variant="outline"
                  onClick={() => setDialogOpen(true)}
                  className="text-blue-600 border-blue-200 hover:bg-blue-50"
                >
                  <Plus className="w-4 h-4 mr-1" />
                  添加第一个任务
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {/* 待完成的任务 */}
                {pendingTasks.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-sm text-gray-500 font-medium">待完成</p>
                    {pendingTasks.map((task) => (
                      <div
                        key={task.id}
                        className="flex items-start gap-3 p-4 border border-gray-200 rounded-lg hover:border-blue-200 transition-colors"
                      >
                        <button
                          onClick={() => toggleComplete(task)}
                          className="w-5 h-5 mt-0.5 border-2 border-gray-300 rounded-full hover:border-green-500 hover:bg-green-50 transition-colors flex-shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-gray-800">{task.taskContent}</p>
                          <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
                            {task.platform && (
                              <span className="px-2 py-0.5 bg-gray-100 rounded">
                                {task.platform}
                              </span>
                            )}
                            {task.orderNo && (
                              <span className="font-mono">{task.orderNo}</span>
                            )}
                            {task.createdBy && (
                              <span>录入员: {task.createdBy}</span>
                            )}
                          </div>
                        </div>
                        <button
                          onClick={() => deleteTask(task.id)}
                          className="p-2 text-gray-400 hover:text-red-500 transition-colors"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* 已完成的任务 */}
                {completedTasks.length > 0 && (
                  <div className="space-y-2 mt-6">
                    <p className="text-sm text-gray-500 font-medium">已完成</p>
                    {completedTasks.map((task) => (
                      <div
                        key={task.id}
                        className="flex items-start gap-3 p-4 border border-gray-200 rounded-lg bg-gray-50 opacity-60"
                      >
                        <button
                          onClick={() => toggleComplete(task)}
                          className="w-5 h-5 mt-0.5 border-2 border-green-500 bg-green-500 rounded-full flex-shrink-0 flex items-center justify-center"
                        >
                          <span className="text-white text-xs">✓</span>
                        </button>
                        <div className="flex-1 min-w-0">
                          <p className="text-gray-500 line-through">{task.taskContent}</p>
                          <div className="flex items-center gap-4 mt-2 text-sm text-gray-400">
                            {task.platform && (
                              <span className="px-2 py-0.5 bg-gray-100 rounded">
                                {task.platform}
                              </span>
                            )}
                            {task.orderNo && (
                              <span className="font-mono">{task.orderNo}</span>
                            )}
                          </div>
                        </div>
                        <button
                          onClick={() => deleteTask(task.id)}
                          className="p-2 text-gray-300 hover:text-red-500 transition-colors"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
