# 视感科技客服数据中心系统

## 项目概述

本项目是一个多模块售后订单管理系统，支持用户认证、角色权限控制、三个独立订单管理模块。

### 核心功能

- **用户认证系统**：登录、注册、角色权限控制
- **三个订单管理模块**：
  - 售后订单管理（退款、换货、维修、拒收退回）
  - 退货订单管理
  - 补寄换货订单管理
- **数据筛选**：按平台、售后类型、日期范围等筛选
- **实时统计**：总订单、本月新增、各类型数量统计
- **智能录入**：支持文字和图片识别

## 技术实现

### 技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI 组件**: shadcn/ui (基于 Radix UI)
- **Styling**: Tailwind CSS 4
- **LLM**: coze-coding-dev-sdk (豆包模型)
- **Excel**: exceljs

### 目录结构

```
├── src/
│   ├── app/
│   │   ├── (auth)/              # 认证路由组
│   │   │   └── login/          # 登录页面
│   │   ├── (dashboard)/         # 仪表板路由组
│   │   │   ├── layout.tsx      # 仪表板布局（含侧边栏）
│   │   │   ├── after-sales/    # 售后订单页面
│   │   │   ├── return/         # 退货订单页面
│   │   │   └── replace/        # 补寄换货页面
│   │   ├── api/
│   │   │   ├── auth/           # 认证 API
│   │   │   ├── after-sales/    # 售后订单 API
│   │   │   ├── return/         # 退货订单 API
│   │   │   └── replace/        # 补寄换货 API
│   │   └── components/         # 共享组件
│   ├── storage/
│   │   └── database/           # 数据存储层
│   │       ├── memory-store.ts  # 内存数据存储
│   │       └── supabase-client.ts
│   └── lib/                    # 工具库
├── public/
└── package.json
```

### 认证与权限

- **默认管理员账号**: admin / admin123
- **角色**: admin（全部权限）、manager（读写导出）、user（只读）
- **Token 认证**: 7天有效期，httpOnly Cookie

### API 接口

#### 认证 API

| 接口 | 方法 | 描述 |
|------|------|------|
| `/api/auth/login` | POST | 用户登录 |
| `/api/auth/register` | POST | 用户注册 |
| `/api/auth/logout` | POST | 用户登出 |

#### 订单 API

| 接口 | 方法 | 描述 |
|------|------|------|
| `/api/after-sales` | GET | 获取售后订单列表 |
| `/api/after-sales` | POST | 新增售后订单 |
| `/api/after-sales/[id]` | PUT | 更新售后订单 |
| `/api/after-sales/[id]` | DELETE | 删除售后订单 |
| `/api/return` | GET/POST | 退货订单 CRUD |
| `/api/replace` | GET/POST | 补寄换货 CRUD |

### 筛选参数

- `search`: 模糊搜索（订单编号、客户姓名、电话）
- `platform`: 购货平台
- `afterSalesType`: 售后类型
- `startDate` / `endDate`: 日期范围

### 数据字段

#### 售后订单（14个字段）

日期、订单编号、客户姓名、电话、地址、价格、售后类型、售后原因、退回物流单号、特殊备注、型号、发货时间、录入员、平台

#### 购货平台选项

天猫、京东POP、京东自营、抖音、抖音企业店、拼多多视感店、拼多多旗舰店、小红书、快手、得物格势、得物视感、B站、视频号格势店、视频号视感店、闲鱼、荣耀、有品、微信商店

#### 售后类型选项

退款、换货、维修、拒收退回

## 开发命令

```bash
pnpm install     # 安装依赖
pnpm dev         # 启动开发服务器 (端口 5000)
pnpm build       # 构建生产版本
pnpm lint        # 代码检查
pnpm ts-check    # TypeScript 类型检查
```

## 环境变量

| 变量名 | 说明 | 示例值 |
|--------|------|--------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase URL | http://localhost:54321 |
| `SUPABASE_SERVICE_KEY` | Supabase API Key | your-anon-key |

> 当前系统使用内存存储，无需配置 Supabase 环境变量即可运行。

## 注意事项

1. 默认管理员账号: `admin` / `admin123`
2. 内存存储仅用于开发/测试，生产环境请配置 Supabase
3. 生产环境请使用 bcrypt 加密密码
4. Token 存储使用内存 Map，生产环境建议使用 Redis
