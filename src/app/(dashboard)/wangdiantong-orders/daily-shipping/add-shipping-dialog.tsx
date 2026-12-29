'use client';

import { useState, type FormEvent } from 'react';
import { Check, ChevronsUpDown, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useConfig } from '@/contexts/config-context';
import { useErpCodes } from '@/contexts/erp-code-context';
import { maxShippingEntryLines, shippingEntryAmountCents } from '@/lib/shipping-entry';

const formatAmount = (cents: number) => (cents / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const newDetail = () => ({ id: crypto.randomUUID(), sku: '', warehouse: '', quantity: '', unitPrice: '' });
type Detail = ReturnType<typeof newDetail>;

type Props = {
  initialDate: string;
  initialShop: string;
  shops: string[];
  warehouses: string[];
  onClose: () => void;
  onSaved: (date: string, shop: string) => void;
};

export default function AddShippingDialog({ initialDate, initialShop, shops, warehouses, onClose, onSaved }: Props) {
  const { config } = useConfig();
  const { erpCodes, loading: loadingCodes } = useErpCodes();
  const [batchId] = useState(() => crypto.randomUUID());
  const [date, setDate] = useState(initialDate);
  const [shop, setShop] = useState(initialShop);
  const [details, setDetails] = useState(() => [newDetail()]);
  const [dialogContent, setDialogContent] = useState<HTMLDivElement | null>(null);
  const [pickingLine, setPickingLine] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const shopOptions = [...new Set([...shops, ...(config?.platformMappings ?? []).map(mapping => mapping.shopName.trim()).filter(Boolean)])].sort((a, b) => a.localeCompare(b, 'zh-CN'));
  const total = details.reduce((sum, detail) => sum + (shippingEntryAmountCents(detail.quantity, detail.unitPrice) ?? 0), 0);

  function updateDetail(id: string, field: keyof Omit<Detail, 'id'>, value: string) {
    setDetails(current => current.map(detail => detail.id === id ? { ...detail, [field]: value } : detail));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const missingProduct = details.findIndex(detail => !detail.sku);
    if (missingProduct !== -1) {
      setError(`第 ${missingProduct + 1} 条明细请选择商品`);
      setPickingLine(details[missingProduct].id);
      return;
    }
    setSaving(true);
    setError('');
    try {
      const response = await fetch('/api/wangdiantong-orders/daily-shipping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ batchId, date, shop, details }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || '发货记录保存失败');
      onSaved(date, shop.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : '发货记录保存失败，请重试');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !saving) onClose(); }}>
      <DialogContent ref={setDialogContent} className="max-h-[90vh] gap-3 overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>新增发货记录</DialogTitle>
          <DialogDescription>同一发货日期和店铺可一次录入多条商品明细。</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <fieldset disabled={saving} className="min-w-0 space-y-4">
            <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
              <label className="text-sm">发货日期<Input className="mt-1" type="date" required value={date} onChange={event => setDate(event.target.value)} /></label>
              <label className="text-sm">店铺<Input className="mt-1" list="shipping-entry-shops" required maxLength={200} value={shop} onChange={event => setShop(event.target.value)} /></label>
              <datalist id="shipping-entry-shops">{shopOptions.map(option => <option key={option} value={option} />)}</datalist>
              <datalist id="shipping-entry-warehouses">{warehouses.map(option => <option key={option} value={option} />)}</datalist>
            </div>
            <div className="max-h-[48vh] space-y-2 overflow-y-auto rounded-lg border bg-gray-50 p-3">
              {details.map((detail, index) => {
                const amount = shippingEntryAmountCents(detail.quantity, detail.unitPrice);
                const product = erpCodes.find(code => code.erp_code === detail.sku);
                const productLabel = product ? `${product.short_name || product.name}（${product.erp_code}）` : detail.sku;
                return (
                  <div key={detail.id} className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[minmax(9rem,2fr)_minmax(6rem,1fr)_minmax(4rem,.6fr)_minmax(5rem,.8fr)_minmax(4rem,.8fr)_2rem]">
                    <div className="min-w-0 text-sm">
                      <label htmlFor={'shipping-product-' + detail.id}>商品简称 / ERP 编码</label>
                      <Popover open={pickingLine === detail.id} onOpenChange={open => setPickingLine(current => open ? detail.id : current === detail.id ? null : current)}>
                        <PopoverTrigger asChild>
                          <Button id={'shipping-product-' + detail.id} type="button" variant="outline" className="mt-1 w-full justify-between px-2 font-normal" disabled={loadingCodes || !erpCodes.length}>
                            <span className="truncate">{productLabel || (loadingCodes ? '正在加载…' : erpCodes.length ? '搜索并选择商品' : '暂无 ERP 商品')}</span>
                            <ChevronsUpDown className="shrink-0 opacity-50" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent container={dialogContent} align="start" className="w-[min(22rem,calc(100vw-2rem))] p-0">
                          <Command label="搜索商品">
                            <CommandInput aria-label="搜索商品简称或 ERP 编码" placeholder="输入商品简称或 ERP 编码" />
                            <CommandList className="max-h-[min(14rem,calc(var(--radix-popover-content-available-height)-3rem))]">
                              <CommandEmpty>没有匹配的商品</CommandEmpty>
                              {erpCodes.map(code => (
                                <CommandItem key={code.erp_code} value={code.erp_code} keywords={[code.short_name || '', code.name || '']} onSelect={() => {
                                  updateDetail(detail.id, 'sku', code.erp_code);
                                  setPickingLine(null);
                                  setError('');
                                }}>
                                  <Check className={detail.sku === code.erp_code ? 'opacity-100' : 'opacity-0'} />
                                  <span className="min-w-0 break-words">{code.short_name || code.name}（{code.erp_code}）</span>
                                </CommandItem>
                              ))}
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                    </div>
                    <label className="text-sm">发货仓库<Input className="mt-1 bg-white" list="shipping-entry-warehouses" required maxLength={200} value={detail.warehouse} onChange={event => updateDetail(detail.id, 'warehouse', event.target.value)} /></label>
                    <label className="text-sm">数量<Input className="mt-1 bg-white" inputMode="numeric" pattern="[0-9]+" required value={detail.quantity} onChange={event => updateDetail(detail.id, 'quantity', event.target.value)} /></label>
                    <label className="text-sm">单价（元）<Input className="mt-1 bg-white" inputMode="decimal" pattern="[0-9]{1,10}(\.[0-9]{1,2})?" required value={detail.unitPrice} onChange={event => updateDetail(detail.id, 'unitPrice', event.target.value)} /></label>
                    <div className="text-sm">合计金额<div className="flex min-h-9 items-center tabular-nums">{amount === null ? '—' : `¥${formatAmount(amount)}`}</div></div>
                    <Button type="button" variant="ghost" size="icon" aria-label={`移除第 ${index + 1} 条明细`} disabled={details.length === 1} onClick={() => setDetails(current => current.filter(row => row.id !== detail.id))}><Trash2 /></Button>
                  </div>
                );
              })}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" disabled={details.length >= maxShippingEntryLines} onClick={() => setDetails(current => [...current, newDetail()])}><Plus />添加明细</Button>
                <span className="text-sm tabular-nums">金额合计 <strong>¥{formatAmount(total)}</strong></span>
              </div>
            </div>
          </fieldset>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={onClose}>取消</Button>
            <Button type="submit" disabled={saving || loadingCodes || !erpCodes.length}>{saving ? '保存中…' : '保存'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
