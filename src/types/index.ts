// 用户相关类型
export interface User {
  id: string;
  username: string;
  displayName: string;
  email?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Role {
  id: string;
  name: string;
  description?: string;
  permissions: string[];
  createdAt: string;
}

export interface UserWithRole extends User {
  role: Role;
}

// 权限相关
export type Module = "after_sales" | "return" | "replace";
export type Action = "read" | "create" | "update" | "delete" | "*";
export type Permission = `${Module}:${Action}` | `${Module}:*` | "*";

// 认证相关
export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  success: boolean;
  user?: UserWithRole;
  token?: string;
  error?: string;
}

export interface RegisterRequest {
  username: string;
  password: string;
  displayName: string;
  email?: string;
}

// 订单相关类型
export interface AfterSalesOrder {
  id: string;
  date: string;
  platform: string;
  orderNo: string;
  customerName: string;
  phone: string;
  address: string;
  price: string;
  afterSalesType: string;
  afterSalesReason: string;
  returnLogisticsNo: string;
  specialNote: string;
  model: string;
  deliveryTime: string;
  recorder: string;
  userId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReturnOrder {
  id: string;
  date: string;
  platform: string;
  orderNo: string;
  customerName: string;
  phone: string;
  address: string;
  price: string;
  afterSalesType: string;
  returnReason: string;
  remark: string;
  returnLogisticsNo: string;
  arrivalDate: string;
  refundAmount: string;
  refundStatus: string;
  specialNote: string;
  model: string;
  defective: string;
  snCode: string;
  recorder: string;
  userId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReplaceOrder {
  id: string;
  date: string;
  platform: string;
  orderNo: string;
  customerName: string;
  phone: string;
  address: string;
  price: string;
  replaceReason: string;
  newLogisticsNo: string;
  oldLogisticsNo: string;
  replaceStatus: string;
  specialNote: string;
  model: string;
  recorder: string;
  userId?: string;
  createdAt: string;
  updatedAt: string;
}

// 统计相关
export interface Statistics {
  totalOrders: number;
  monthlyNew: number;
  refund: number;
  exchange: number;
  repair: number;
  returnCount?: number;
  replaceCount?: number;
}
