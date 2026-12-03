# 视感科技客服数据中心系统

## 项目概述

本项目是一个多模块客服数据中心系统，支持用户认证、角色权限控制、多个订单管理模块、报表分析、线下门店同步、排班管理等功能。

### 核心功能

- **用户认证系统**：登录、注册、角色权限控制
- **销售订单统计**：记录每日各平台、各型号销售数据，自动计算统计
- **六个订单管理模块**：
  - 售后订单管理（退款、换货、维修、拒收退回）
  - 退货订单管理
  - 补寄换货订单管理
  - 返现订单管理
  - 发票订单管理
- **报表数据**：
  - 质量报告（售后质量问题统计，含合成器、礼盒款规则）
  - 退货报告（退货原因分析、退货率汇总，含礼盒款）
- **线下门店同步**：从外部API同步线下门店数据
- **排班管理**：员工排班、加班管理
- **数据筛选**：按平台、售后类型、日期范围等筛选
- **实时统计**：总订单、本月新增、各类型数量统计
- **智能录入**：支持文字和图片识别（豆包模型 doubao-seed-2-0-mini-260215）
- **批量操作**：批量导入（支持 Excel/CSV）、批量删除、批量补充
- **系统配置**：购货平台、售后类型、售后原因、产品型号可自定义配置
- **自动备份**：定时备份到邮件，支持手动备份和恢复

### 技术实现

| 技术栈 | 说明 |
|--------|------|
| Framework | Next.js 16 (App Router) |
| Core | React 19 |
| Language | TypeScript 5 |
| UI 组件 | shadcn/ui (基于 Radix UI) |
| Styling | Tailwind CSS 4 |
| LLM | coze-coding-dev-sdk (豆包 doubao-seed-2-0-mini-260215) |
| Excel | exceljs / xlsx |
| Database | Supabase (PostgreSQL) |
| Email | nodemailer |
| Cron | node-cron |

### 目录结构

```
├── src/
│   ├── app/
│   │   ├── (auth)/              # 认证路由组
│   │   │   └── login/          # 登录页面
│   │   ├── (dashboard)/         # 仪表板路由组
│   │   │   ├── layout.tsx      # 仪表板布局（含侧边栏）
│   │   │   ├── page.tsx        # 首页/工作台
│   │   │   ├── after-sales/    # 售后订单页面
│   │   │   ├── sales-stats/    # 销售订单统计页面
│   │   │   │   └── new/        # 销售订单新增页面（含数量批量填充）
│   │   │   ├── return/         # 退货订单页面
│   │   │   ├── replace/        # 补寄换货页面
│   │   │   ├── cashback/       # 返现订单管理页面
│   │   │   ├── invoice/        # 发票订单管理页面
│   │   │   ├── offline-stores/ # 线下门店页面（外部API同步）
│   │   │   ├── customer-accounts/ # 客户账号管理
│   │   │   ├── exchange-codes/ # 换货码管理
│   │   │   ├── product-params/ # 产品参数管理
│   │   │   ├── roles/          # 角色管理
│   │   │   ├── staff-schedule/ # 排班管理
│   │   │   ├── reports/        # 报表页面
│   │   │   │   ├── quality/    # 质量报告页面（含统计规则说明）
│   │   │   │   └── return/     # 退货报告页面（含礼盒款）
│   │   │   └── settings/       # 系统设置页面
│   │   │       ├── page.tsx    # 基础配置（购货平台、售后类型）
│   │   │       ├── models/     # 产品型号配置（支持排序）
│   │   │       ├── reasons/    # 售后原因配置
│   │   │       ├── backup/     # 备份设置页面
│   │   │       ├── users/      # 账号管理页面
│   │   │       ├── defectives/ # 不良品配置
│   │   │       └── erp-codes/  # ERP编码配置
│   │   ├── api/
│   │   │   ├── auth/           # 认证 API（login/logout/refresh/register/session）
│   │   │   ├── config/         # 系统配置 API
│   │   │   ├── sales-stats/    # 销售订单统计 API（含分页循环查询）
│   │   │   │   ├── route.ts    # CRUD API
│   │   │   │   ├── [id]/route.ts
│   │   │   │   ├── batch-delete/route.ts
│   │   │   │   ├── export/route.ts
│   │   │   │   ├── import/route.ts
│   │   │   │   └── template/route.ts
│   │   │   ├── after-sales/    # 售后订单 API（含分页循环查询）
│   │   │   │   ├── route.ts
│   │   │   │   ├── [id]/route.ts
│   │   │   │   ├── batch-delete/route.ts
│   │   │   │   ├── export/route.ts
│   │   │   │   ├── import/route.ts
│   │   │   │   ├── lookup/route.ts
│   │   │   │   └── template/route.ts
│   │   │   ├── return/         # 退货订单 API（含分页循环查询）
│   │   │   │   ├── route.ts
│   │   │   │   ├── [id]/route.ts
│   │   │   │   ├── import/route.ts
│   │   │   │   ├── batch-delete/route.ts
│   │   │   │   ├── export/route.ts
│   │   │   │   ├── export-selected/route.ts
│   │   │   │   ├── analytics/route.ts      # 退货原因分析
│   │   │   │   ├── return-rate/route.ts    # 退货率汇总
│   │   │   │   ├── smart-input/route.ts    # 智能录入
│   │   │   │   └── arrival-date-range/route.ts
│   │   │   ├── replace/        # 补寄换货 API（含分页循环查询）
│   │   │   │   ├── route.ts
│   │   │   │   ├── [id]/route.ts
│   │   │   │   ├── batch-delete/route.ts
│   │   │   │   ├── supplement/route.ts     # 批量补充
│   │   │   │   ├── batch-update/route.ts
│   │   │   │   ├── export-selected/route.ts
│   │   │   │   ├── import/route.ts
│   │   │   │   └── smart-input/route.ts
│   │   │   ├── cashback/       # 返现订单 API（含分页循环查询）
│   │   │   │   ├── route.ts
│   │   │   │   ├── [id]/route.ts
│   │   │   │   ├── batch-delete/route.ts
│   │   │   │   ├── batch-update-date/route.ts
│   │   │   │   ├── export/route.ts
│   │   │   │   ├── export-selected/route.ts
│   │   │   │   ├── import/route.ts
│   │   │   │   └── template/route.ts
│   │   │   ├── invoice/        # 发票订单 API（含分页循环查询）
│   │   │   │   ├── route.ts
│   │   │   │   ├── [id]/route.ts
│   │   │   │   ├── batch-delete/route.ts
│   │   │   │   ├── export/route.ts
│   │   │   │   └── recognize/route.ts      # 智能识别
│   │   │   ├── reports/
│   │   │   │   └── quality/route.ts        # 质量报告 API
│   │   │   ├── public/
│   │   │   │   └── return-analytics/route.ts # 公开退货统计 API（供外部网站调用）
│   │   │   ├── offline-stores/route.ts     # 线下门店 API
│   │   │   ├── backup/                     # 备份 API
│   │   │   │   ├── route.ts                # 手动备份/下载
│   │   │   │   ├── schedule/route.ts       # 定时备份配置
│   │   │   │   ├── config/route.ts         # 备份配置
│   │   │   │   ├── email-config/route.ts   # 邮件配置
│   │   │   │   ├── email-config/test/route.ts # 测试邮件
│   │   │   │   ├── history/route.ts        # 备份历史
│   │   │   │   └── restore/route.ts        # 恢复备份
│   │   │   ├── staff-schedule/             # 排班 API
│   │   │   │   ├── route.ts
│   │   │   │   ├── config/route.ts
│   │   │   │   ├── generate/route.ts
│   │   │   │   ├── import/route.ts
│   │   │   │   ├── export/route.ts
│   │   │   │   └── template/route.ts
│   │   │   ├── erp-codes/                  # ERP编码 API
│   │   │   ├── exchange-codes/             # 换货码 API
│   │   │   ├── product-params/             # 产品参数 API
│   │   │   ├── customer-accounts/route.ts  # 客户账号 API
│   │   │   ├── roles/route.ts              # 角色 API
│   │   │   ├── settings/users/             # 用户管理 API
│   │   │   ├── users/                      # 用户 API
│   │   │   ├── orders/                     # 订单查询 API
│   │   │   ├── order-query/route.ts        # 订单查询 API
│   │   │   ├── dashboard/summary/route.ts  # 工作台汇总 API
│   │   │   ├── export/route.ts             # 通用导出 API
│   │   │   ├── upload/route.ts             # 文件上传 API
│   │   │   ├── ai-chat/route.ts            # AI 聊天 API
│   │   │   ├── smart-input/route.ts        # 智能录入 API
│   │   │   ├── holidays/route.ts           # 节假日 API
│   │   │   ├── overtime/route.ts           # 加班 API
│   │   │   └── todo/                       # 待办事项 API
│   │   └── components/         # 共享组件
│   ├── components/
│   │   └── ui/                 # UI 组件
│   │       ├── reason-select.tsx    # 售后原因选择器（二级分类）
│   │       ├── model-select.tsx     # 型号选择器（二级分类）
│   │       ├── copyable-cell.tsx    # 可复制单元格
│   │       └── model-cell.tsx       # 型号单元格组件
│   ├── contexts/
│   │   └── config-context.tsx   # 全局配置 Context
│   ├── storage/
│   │   └── database/           # 数据存储层
│   │       ├── memory-store.ts       # 内存数据存储
│   │       └── supabase-client.ts    # 数据库客户端（含分页循环查询）
│   └── lib/                    # 工具库
├── public/
│   └── 退货订单导入模板.xlsx    # 批量导入模板
├── scripts/
│   └── dev.sh                   # 开发启动脚本
└── package.json
```

---

## 快速开始

### 安装依赖

```bash
pnpm install
```

### 启动开发服务器

```bash
pnpm dev
```

服务启动后访问 http://localhost:5000

### 构建生产版本

```bash
pnpm build
pnpm start
```

---

## 用户认证

### 默认管理员账号

| 账号 | 密码 | 角色 | 权限 |
|------|------|------|------|
| admin | admin123 | admin | 全部权限 |

### Token 认证

- 有效期：7 天
- 存储方式：httpOnly Cookie

---

## 销售订单统计 (`/sales-stats`)

### 功能

- 新增、编辑、删除销售统计记录
- 按平台、型号、日期范围筛选
- 自动计算均价和总价
- 批量删除
- 分页显示（20/50/100/200/500 条/页）
- 数据无1000条上限限制（分页循环查询）

### 新增订单页面 (`/sales-stats/new`)

新增订单采用二级页面形式，包含：

**顶部按钮**：新增行、保存、提交、数量批量填充

**基本信息**：
- 日期（必填）
- 平台（必填）

**明细信息**（支持多行）：
- 型号（必填）
- 数量（支持批量填充：仅空白行/全部行）
- 均价（可自动计算）
- 总价（可自动计算）
- 仓库
- 客服备注

**功能特性**：
- 可新增行、删除行
- 填入数量和均价，自动计算总价
- 填入数量和总价，自动计算均价
- 数量列支持批量填充（魔法棒按钮）
- 支持从产品型号配置中获取型号选项

### 数据字段

| 字段 | 说明 | 必填 |
|------|------|------|
| 日期 | 销售日期 | 是 |
| 平台 | 购货平台 | 是 |
| 型号 | 产品型号 | 是 |
| 数量 | 销售数量 | 是 |
| 均价 | 单价 | |
| 总价 | 数量 x 均价 | |
| 仓库 | 仓库名称 | |
| 客服备注 | 备注信息 | |

---

## 订单管理模块

### 1. 售后订单管理 (`/after-sales`)

#### 功能

- 新增、编辑、删除售后订单
- 按平台、售后类型、日期范围筛选
- 关键词搜索（订单编号、客户姓名、电话）
- 批量删除、导出
- 智能录入（AI 图片识别）
- 分页显示（20/50/100/200/500 条/页）
- 数据无1000条上限限制

#### 数据字段

| 字段 | 说明 | 必填 |
|------|------|------|
| 日期 | 订单日期 | 是 |
| 订单编号 | 唯一标识 | 是 |
| 客户姓名 | | 是 |
| 电话 | | |
| 地址 | | |
| 价格 | | |
| 售后类型 | 退款/换货/维修/拒收退回 | 是 |
| 售后原因 | 退货原因 | |
| 退回物流单号 | | |
| 特殊备注 | | |
| 型号 | 产品型号 | |
| 发货时间 | | |
| 录入员 | | |
| 平台 | 购货平台 | |

### 2. 退货订单管理 (`/return`)

#### 功能

- 新增、编辑、删除退货订单
- **批量导入**（Excel/CSV）
- **批量删除**
- 按平台、退款状态、日期范围筛选
- 关键词搜索
- 分页显示（20/50/100/200/500 条/页）
- 从售后订单导入
- 数据无1000条上限限制

#### 数据字段

| 字段 | 说明 |
|------|------|
| 退款日期 | 格式：YYYY-MM-DD |
| 购货平台 | 天猫、京东POP、京东自营、抖音等 |
| 订单号 | 唯一标识 |
| 客户姓名 | |
| 电话 | |
| 地址 | |
| 退款金额 | |
| 售后类型 | 默认：退货 |
| 售后原因 | |
| 备注 | |
| 退回物流单号 | |
| 到仓日期 | |
| 型号 | |
| SN码 | |
| 副品 | |
| 退款状态 | 已完成/待处理 |

### 3. 补寄换货订单管理 (`/replace`)

#### 功能

- 新增、编辑、删除补寄换货订单
- 批量删除、批量补充
- 按平台、换货类型、日期范围筛选
- 分页显示（20/50/100/200/500 条/页）
- 数据无1000条上限限制

#### 批量补充功能

为已有订单补充寄出快递单号和出库时间。

**模板字段**：
| 列名 | 说明 |
|------|------|
| 订单编号 | 必填，用于匹配系统订单 |
| 寄出快递单号 | 寄给客户的快递单号 |
| 出库日期 | 格式：YYYY-MM-DD |

### 4. 返现订单管理 (`/cashback`)

#### 功能

- 新增、编辑、删除返现订单
- 批量删除
- 按平台、日期范围筛选
- 聊天凭证上传
- 分页显示（20/50/100/200/500 条/页）
- 数据无1000条上限限制

### 5. 发票订单管理 (`/invoice`)

#### 功能

- 新增、编辑、删除发票订单
- 批量删除
- 智能识别（AI 图片识别）
- 分页显示（20/50/100/200/500 条/页）
- 数据无1000条上限限制

---

## 报表模块

### 1. 质量报告 (`/reports/quality`)

#### 功能

- 统计分析各型号的产品质量情况
- 按日期范围筛选
- 快速选择月份（2025-2026年）
- 导出PDF
- 页面底部显示完整统计规则说明

#### 统计规则

**基础型号**：双键盘、二代音箱、合成器、鼓棒、M1白色、麦克风

**型号归类规则**：
- 黑色双键盘/白色双键盘/双键盘 → 双键盘
- 二代音箱黑色/二代音箱白色/黑色音箱/白色音箱 → 二代音箱
- 黑色小音箱/白色小音箱 → **合成器**（不是二代音箱）
- 黑色鼓棒/白色鼓棒/鼓棒 → 鼓棒
- M1白色 → M1白色
- 麦克风 → 麦克风
- 含"合成器"的型号 → 合成器

**组合型号拆分规则**：
- "黑色双键盘+黑色音箱" → 双键盘 +1，二代音箱 +1
- "黑色单键盘+黑色合成器" → 单键盘 +1，合成器 +1

**礼盒款特殊规则**：
- 每个礼盒款同时计入：双键盘 +1，合成器 +1
- 例：礼盒款白色 数量10 → 双键盘 +10，合成器 +10

**不良品统计规则**：
- 键盘-xxx → 双键盘不良
- 音箱-xxx → 二代音箱不良
- 合成器-xxx → 合成器不良
- 鼓棒-xxx → 鼓棒不良
- 麦克风-xxx → 麦克风不良
- M1-xxx → M1白色不良

**良品率计算公式**：
```
良品率 = (销售数量 - 退货不良 - 换货不良) / 销售数量 × 100%
```

### 2. 退货报告 (`/reports/return`)

#### 功能

- **退货原因分析**：统计双键盘/双键盘+音箱/礼盒款型号的退货原因分布
- **退货率汇总**：按平台统计退货率（销售数量/退货数量）
- 时间范围筛选（本月/自定义）
- 可视化展示（进度条、表格）

#### 数据说明

- 统计范围：型号包含"双键盘"或"礼盒款"的退货数据
- 退货率 = 退货数量 / 销售数量 × 100%
- 销售数量来源于销售订单统计数据

---

## 线下门店 (`/offline-stores`)

### 功能

- 从外部API（https://gbj9svbd9d.coze.site）同步线下门店数据
- 按区域、品牌筛选
- 搜索门店名称、地址
- 复制门店信息
- 自动过滤无效/测试门店数据

### 数据来源

- API地址：https://gbj9svbd9d.coze.site/api/stores
- 认证：Bearer Token（登录获取）
- 每次请求自动去重（基于门店名称）
- 过滤规则：名称长度少于4字符或纯小写英文少于10字符的视为测试数据

---

## 系统设置 (`/settings`)

### 基础配置

- 购货平台配置
- 售后类型配置

### 产品型号配置 (`/settings/models`)

支持**二级分类**结构，支持上下移动排序。

### 售后原因配置 (`/settings/reasons`)

支持**二级分类**结构。

### 备份设置 (`/settings/backup`)

- 自动备份（定时，北京时间）
- 邮件通知（SMTP配置）
- 备份历史（查看/下载）
- 手动备份

### 其他设置

- 账号管理 (`/settings/users`)
- 不良品配置 (`/settings/defectives`)
- ERP编码配置 (`/settings/erp-codes`)

---

## 批量导入功能

### 支持的文件格式

- `.xlsx` (Excel 2007+)
- `.xls` (Excel 97-2003)
- `.csv` (逗号分隔值)

### 支持的日期格式

| 格式 | 示例 |
|------|------|
| 标准格式 | 2025-12-29 |
| 斜杠分隔 | 25/12/29, 2025/12/29 |
| 短横线分隔 | 25-12-29, 2025-12-29 |
| 中文格式 | 25年12月29日, 2025年12月29日 |

---

## 数据存储

### 配置持久化

系统配置**持久化存储到 Supabase 数据库**。

### 数据存储表

| 表名 | 说明 |
|------|------|
| users | 用户表 |
| user_tokens | 用户 Token 表 |
| user_roles | 用户角色表 |
| after_sales_orders | 售后订单表 |
| return_orders | 退货订单表 |
| replace_orders | 补寄换货订单表 |
| cashback_orders | 返现订单表 |
| invoice_orders | 发票订单表 |
| sales_stats | 销售统计表 |
| system_config | 系统配置表（持久化存储） |

---

## 开发命令

```bash
pnpm install     # 安装依赖
pnpm dev         # 启动开发服务器 (端口 5000)
pnpm build       # 构建生产版本
pnpm lint        # 代码检查
pnpm ts-check    # TypeScript 类型检查
```

---

## 环境变量

| 变量名 | 说明 | 示例值 |
|--------|------|--------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase URL | http://localhost:54321 |
| `SUPABASE_SERVICE_KEY` | Supabase API Key | your-anon-key |

---

## 注意事项

1. 默认管理员账号: `admin` / `admin123`
2. 所有订单列表已取消1000条上限限制（分页循环查询）
3. 质量报告统计规则见页面底部说明
4. 线下门店数据从外部API同步，自动过滤测试数据
5. 智能识别使用豆包模型 doubao-seed-2-0-mini-260215
