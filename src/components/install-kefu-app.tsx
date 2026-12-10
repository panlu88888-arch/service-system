"use client";

import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { MonitorDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

type InstallEvent = Event & {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
};
const InstallContext = createContext<{ installed: boolean; install: () => Promise<boolean> } | null>(null);

export function KefuInstallProvider({ children }: { children: React.ReactNode }) {
  const promptRef = useRef<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const mode = window.matchMedia('(display-mode: standalone)');
    const syncDisplayMode = () => setInstalled(mode.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
    const capture = (event: Event) => {
      const prompt = event as InstallEvent;
      if (typeof prompt.prompt !== 'function') return;
      event.preventDefault();
      promptRef.current = prompt;
    };
    const onInstalled = () => {
      promptRef.current = null;
      setInstalled(true);
    };
    window.addEventListener('beforeinstallprompt', capture);
    window.addEventListener('appinstalled', onInstalled);
    mode.addEventListener('change', syncDisplayMode);
    syncDisplayMode();
    return () => {
      window.removeEventListener('beforeinstallprompt', capture);
      window.removeEventListener('appinstalled', onInstalled);
      mode.removeEventListener('change', syncDisplayMode);
    };
  }, []);

  async function install() {
    const prompt = promptRef.current;
    if (!prompt) return false;
    promptRef.current = null;
    try {
      const result = await prompt.prompt();
      if (result.outcome === 'accepted') setInstalled(true);
      return true;
    } catch { return false; }
  }

  return <InstallContext.Provider value={{ installed, install }}>{children}</InstallContext.Provider>;
}

export function InstallKefuButton({ compact = false, className }: { compact?: boolean; className?: string }) {
  const app = useContext(InstallContext);
  const [instructions, setInstructions] = useState(false);
  if (!app || app.installed) return null;

  return <>
    <Button
      type="button"
      variant="ghost"
      title="安装视感客服"
      aria-label="安装视感客服"
      className={cn('text-blue-700 hover:bg-blue-50 hover:text-blue-800', compact && 'px-0', className)}
      onClick={async () => { if (!(await app.install())) setInstructions(true); }}
    >
      <MonitorDown aria-hidden="true" className="size-4 shrink-0" />
      {!compact && <span>安装视感客服</span>}
    </Button>
    <Dialog open={instructions} onOpenChange={setInstructions}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>安装视感客服</DialogTitle>
          <DialogDescription>从浏览器安装，无需下载安装包。安装后从桌面或主屏幕打开，继续使用原来的账号。</DialogDescription>
        </DialogHeader>
        <dl className="grid gap-3 text-sm">
          <div><dt className="font-semibold">Windows / Mac · Chrome 或 Edge</dt><dd className="mt-1 text-muted-foreground">点击地址栏右侧的安装图标；没有图标时，可在浏览器菜单中找「安装」或「应用」。</dd></div>
          <div><dt className="font-semibold">Mac · Safari</dt><dd className="mt-1 text-muted-foreground">在顶部菜单选择「文件」→「添加到程序坞」。</dd></div>
          <div><dt className="font-semibold">iPhone / iPad · Safari</dt><dd className="mt-1 text-muted-foreground">点「分享」→「添加到主屏幕」。</dd></div>
          <div><dt className="font-semibold">Android · Chrome</dt><dd className="mt-1 text-muted-foreground">在浏览器菜单选择「安装应用」或「添加到主屏幕」。</dd></div>
        </dl>
      </DialogContent>
    </Dialog>
  </>;
}
