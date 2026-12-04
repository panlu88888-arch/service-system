import { Loader2 } from "lucide-react";

export default function DashboardLoading() {
  return (
    <div role="status" className="flex items-center gap-2 p-6 text-sm text-gray-600">
      <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin motion-reduce:animate-none" />
      正在加载页面…
    </div>
  );
}
