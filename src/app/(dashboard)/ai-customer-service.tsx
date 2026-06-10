"use client";

import { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, Bot, User, Search, Package, RefreshCw, FileText, CreditCard, Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';

interface Message {
  id: string;
  type: 'user' | 'bot' | 'system';
  content: string;
  data?: any;
}

interface OrderQueryResult {
  orderNo: string;
  afterSales: any[];
  returnOrders: any[];
  replaceOrders: any[];
  cashbackOrders: any[];
  invoiceOrders: any[];
  summary: string;
}

export function AICustomerService() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      type: 'bot',
      content: '您好！我是视感科技智能客服助手。请输入订单编号，我可以帮您查询订单的售后、退货、补发、返现、发票等信息。'
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 自动滚动到底部
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      type: 'user',
      content: inputValue.trim()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsLoading(true);

    try {
      // 调用订单查询API
      const response = await fetch(`/api/order-query?orderNo=${encodeURIComponent(inputValue.trim())}`);
      const data = await response.json();

      if (data.success && data.data) {
        const result: OrderQueryResult = data.data;
        
        // 构建详细回复
        let botContent = result.summary + '\n\n';
        
        if (result.afterSales.length > 0) {
          botContent += '📋 **售后记录**\n';
          result.afterSales.forEach((order, idx) => {
            botContent += `${idx + 1}. ${order.date} | ${order.afterSalesType} | ${order.platform}\n`;
          });
          botContent += '\n';
        }
        
        if (result.returnOrders.length > 0) {
          botContent += '🔄 **退货记录**\n';
          result.returnOrders.forEach((order, idx) => {
            botContent += `${idx + 1}. ${order.refundDate || '待处理'} | ¥${order.refundAmount || '-'} | ${order.refundStatus}\n`;
          });
          botContent += '\n';
        }
        
        if (result.replaceOrders.length > 0) {
          botContent += '📦 **补发记录**\n';
          result.replaceOrders.forEach((order, idx) => {
            botContent += `${idx + 1}. ${order.date} | ${order.model || '-'} | ${order.deliveryNo ? '已发货' : '待发货'}\n`;
          });
          botContent += '\n';
        }
        
        if (result.cashbackOrders.length > 0) {
          botContent += '💰 **返现记录**\n';
          result.cashbackOrders.forEach((order, idx) => {
            botContent += `${idx + 1}. ¥${order.cashbackAmount || '-'} | ${order.cashbackDate ? '已返现' : '待返现'}\n`;
          });
          botContent += '\n';
        }
        
        if (result.invoiceOrders.length > 0) {
          botContent += '📄 **发票记录**\n';
          result.invoiceOrders.forEach((order, idx) => {
            botContent += `${idx + 1}. ¥${order.invoiceAmount || '-'} | ${order.invoiceDate ? '已开票' : '待开票'}\n`;
          });
          botContent += '\n';
        }

        const botMessage: Message = {
          id: Date.now().toString(),
          type: 'bot',
          content: botContent,
          data: result
        };
        
        setMessages(prev => [...prev, botMessage]);
      } else {
        const errorMessage: Message = {
          id: Date.now().toString(),
          type: 'bot',
          content: data.message || '查询失败，请稍后重试。'
        };
        setMessages(prev => [...prev, errorMessage]);
      }
    } catch (error) {
      const errorMessage: Message = {
        id: Date.now().toString(),
        type: 'system',
        content: '网络错误，请稍后重试。'
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const formatMessageContent = (content: string) => {
    // 将 Markdown 格式转换为 React 元素
    const lines = content.split('\n');
    return lines.map((line, idx) => {
      if (line.startsWith('📋') || line.startsWith('🔄') || line.startsWith('📦') || line.startsWith('💰') || line.startsWith('📄')) {
        return <div key={idx} className="font-semibold text-blue-600 mt-2">{line}</div>;
      }
      if (line.startsWith('订单') && line.includes('：')) {
        return <div key={idx} className="font-semibold text-gray-800">{line}</div>;
      }
      if (line.match(/^\d+\./)) {
        return <div key={idx} className="text-gray-600 pl-2">{line}</div>;
      }
      return <div key={idx} className="text-gray-700">{line || '\u00A0'}</div>;
    });
  };

  return (
    <>
      {/* 浮动触发按钮 */}
      <div className="fixed bottom-6 right-6 z-50">
        <Button
          onClick={() => setIsOpen(!isOpen)}
          className={`h-14 w-14 rounded-full shadow-lg transition-all duration-300 ${
            isOpen 
              ? 'bg-gray-100 hover:bg-gray-200 text-gray-600' 
              : 'bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white'
          }`}
        >
          {isOpen ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
        </Button>
        {!isOpen && (
          <div className="absolute -top-2 -right-2 h-4 w-4 bg-red-500 rounded-full animate-pulse" />
        )}
      </div>

      {/* 聊天窗口 */}
      {isOpen && (
        <div className="fixed bottom-24 right-6 z-50 w-[380px] max-w-[calc(100vw-48px)] bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden animate-in slide-in-from-bottom-5 duration-300">
          {/* 头部 */}
          <div className="bg-gradient-to-r from-blue-500 to-blue-600 p-4 flex items-center gap-3">
            <div className="h-10 w-10 bg-white/20 rounded-full flex items-center justify-center">
              <Bot className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="text-white font-semibold">智能客服助手</h3>
              <p className="text-white/80 text-sm">订单查询 · 售后跟踪</p>
            </div>
          </div>

          {/* 消息区域 */}
          <ScrollArea className="h-[400px] p-4" ref={scrollAreaRef}>
            <div className="space-y-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex gap-3 ${
                    message.type === 'user' ? 'flex-row-reverse' : 'flex-row'
                  }`}
                >
                  {/* 头像 */}
                  <div className={`h-8 w-8 rounded-full flex items-center justify-center ${
                    message.type === 'user' 
                      ? 'bg-blue-100' 
                      : message.type === 'system' 
                        ? 'bg-gray-100' 
                        : 'bg-gradient-to-r from-blue-500 to-blue-600'
                  }`}>
                    {message.type === 'user' ? (
                      <User className="h-4 w-4 text-blue-600" />
                    ) : (
                      <Bot className="h-4 w-4 text-white" />
                    )}
                  </div>

                  {/* 消息内容 */}
                  <div className={`flex-1 rounded-xl p-3 ${
                    message.type === 'user' 
                      ? 'bg-blue-500 text-white' 
                      : message.type === 'system' 
                        ? 'bg-red-50 text-red-600 border border-red-200' 
                        : 'bg-gray-50 text-gray-700 border border-gray-100'
                  }`}>
                    <div className="text-sm whitespace-pre-wrap">
                      {message.type === 'bot' && !message.data 
                        ? formatMessageContent(message.content)
                        : message.content
                      }
                    </div>
                    
                    {/* 快捷操作按钮 */}
                    {message.data && (
                      <div className="mt-3 pt-3 border-t border-gray-200 flex flex-wrap gap-2">
                        {message.data.afterSales?.length > 0 && (
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="h-7 text-xs bg-purple-50 text-purple-600 hover:bg-purple-100"
                            onClick={() => window.open('/after-sales', '_blank')}
                          >
                            <RefreshCw className="h-3 w-3 mr-1" />
                            查看售后
                          </Button>
                        )}
                        {message.data.returnOrders?.length > 0 && (
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="h-7 text-xs bg-orange-50 text-orange-600 hover:bg-orange-100"
                            onClick={() => window.open('/return', '_blank')}
                          >
                            <Package className="h-3 w-3 mr-1" />
                            查看退货
                          </Button>
                        )}
                        {message.data.replaceOrders?.length > 0 && (
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="h-7 text-xs bg-green-50 text-green-600 hover:bg-green-100"
                            onClick={() => window.open('/replace', '_blank')}
                          >
                            <Truck className="h-3 w-3 mr-1" />
                            查看补发
                          </Button>
                        )}
                        {message.data.cashbackOrders?.length > 0 && (
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="h-7 text-xs bg-yellow-50 text-yellow-600 hover:bg-yellow-100"
                            onClick={() => window.open('/cashback', '_blank')}
                          >
                            <CreditCard className="h-3 w-3 mr-1" />
                            查看返现
                          </Button>
                        )}
                        {message.data.invoiceOrders?.length > 0 && (
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="h-7 text-xs bg-cyan-50 text-cyan-600 hover:bg-cyan-100"
                            onClick={() => window.open('/invoice', '_blank')}
                          >
                            <FileText className="h-3 w-3 mr-1" />
                            查看发票
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              
              {isLoading && (
                <div className="flex gap-3">
                  <div className="h-8 w-8 rounded-full bg-gradient-to-r from-blue-500 to-blue-600 flex items-center justify-center">
                    <Bot className="h-4 w-4 text-white" />
                  </div>
                  <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-2 bg-blue-400 rounded-full animate-bounce" />
                      <div className="h-2 w-2 bg-blue-400 rounded-full animate-bounce [animation-delay:0.1s]" />
                      <div className="h-2 w-2 bg-blue-400 rounded-full animate-bounce [animation-delay:0.2s]" />
                      <span className="text-sm text-gray-500 ml-2">正在查询...</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>

          {/* 输入区域 */}
          <div className="p-4 border-t border-gray-100 bg-gray-50">
            <div className="flex gap-2">
              <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="输入订单编号查询..."
                className="flex-1"
                disabled={isLoading}
              />
              <Button 
                onClick={handleSendMessage} 
                disabled={!inputValue.trim() || isLoading}
                className="bg-blue-500 hover:bg-blue-600"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-gray-400 mt-2 text-center">
              提示：输入完整的订单编号可查询所有关联信息
            </p>
          </div>
        </div>
      )}
    </>
  );
}