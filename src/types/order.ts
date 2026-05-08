export interface Order {
  id: string;
  date: string;
  platform: string; // 购货平台
  orderNo: string; // 订单编号
  customerName: string; // 客户姓名
  phone: string; // 电话
  address: string; // 地址
  price: string; // 价格
  afterSalesType: string; // 售后类型
  afterSalesReason: string; // 售后原因
  returnLogisticsNo: string; // 退回物流单号
  specialNote: string; // 特殊备注
  model: string; // 型号
  defective: string; // 副品
  customerServiceNote: string; // 客服备注
  deliveryTime: string; // 发货时间
  recorder: string; // 录入员
  createdAt: string;
  updatedAt: string;
}

export interface OrderFormData {
  date?: string;
  platform?: string;
  orderNo?: string;
  customerName?: string;
  phone?: string;
  address?: string;
  price?: string;
  afterSalesType?: string;
  afterSalesReason?: string;
  returnLogisticsNo?: string;
  specialNote?: string;
  model?: string;
  defective?: string;
  customerServiceNote?: string;
  deliveryTime?: string;
  recorder?: string;
}

export interface SmartInputResult {
  success: boolean;
  data?: Partial<OrderFormData>;
  error?: string;
}

export interface FilterParams {
  search?: string;
  platform?: string;
  afterSalesType?: string;
  recorder?: string;
  startDate?: string;
  endDate?: string;
}

export interface Statistics {
  totalOrders: number;
  monthlyNew: number;
  refund: number;
  exchange: number;
  repair: number;
}
