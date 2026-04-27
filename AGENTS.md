# 售后订单管理系统

## 项目概述

本项目是一个售后订单管理系统，支持智能录入、订单管理、数据筛选和 Excel 导出功能。

### 核心功能

- **智能录入**：支持文字和图片识别，自动提取订单信息（14个字段）
- **订单管理**：新增、编辑、删除订单
- **数据筛选**：按平台、售后类型、录入员、日期范围筛选
- **数据统计**：实时显示总订单、本月新增、退款/换货/维修数量
- **Excel 导出**：支持单条和批量导出格式美化的 Excel 文件
- **多选操作**：支持批量选择和批量删除

### 14个订单字段

日期、购货平台、订单编号、客户姓名、电话、地址、价格、售后类型、售后原因、退回物流单号、特殊备注、型号、发货时间、录入员

### 购货平台选项

天猫、京东POP、京东自营、抖音、抖音企业店、拼多多视感店、拼多多旗舰店、小红书、快手、得物格势、得物视感、B站、视频号格势店、视频号视感店、闲鱼、荣耀、有品、微信商店

### 售后类型选项

退款、换货、维修、拒收退回

## 技术实现

### API 接口

| 接口 | 方法 | 描述 |
|------|------|------|
| `/api/orders` | GET | 获取订单列表（支持筛选参数） |
| `/api/orders` | POST | 新增订单 |
| `/api/orders/[id]` | DELETE | 删除订单 |
| `/api/orders/[id]` | PUT | 更新订单 |
| `/api/smart-input` | POST | 智能识别（文字/图片） |
| `/api/export` | POST | 导出 Excel |
| `/api/upload` | POST | 上传图片 |

### 筛选参数

- `search`: 模糊搜索（订单编号、客户姓名、电话、录入员）
- `platform`: 购货平台
- `afterSalesType`: 售后类型
- `recorder`: 录入员
- `startDate` / `endDate`: 日期范围

## 目录结构

```
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── orders/          # 订单 CRUD API
│   │   │   ├── smart-input/     # 智能识别 API
│   │   │   ├── export/          # Excel 导出 API
│   │   │   └── upload/          # 图片上传 API
│   │   ├── components/         # 页面组件
│   │   │   ├── OrderTable.tsx
│   │   │   ├── SmartInputDialog.tsx
│   │   │   ├── AddOrderDialog.tsx
│   │   │   └── EditOrderDialog.tsx
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── lib/
│   │   └── store.ts            # 内存数据存储
│   └── types/
│       └── order.ts            # 类型定义
└── public/
    └── uploads/                # 上传文件目录
```

# 项目上下文

### 版本技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI 组件**: shadcn/ui (基于 Radix UI)
- **Styling**: Tailwind CSS 4
- **LLM**: coze-coding-dev-sdk (doubao-seed-1-8-251228)
- **Excel**: exceljs

## 目录结构

```
├── public/                 # 静态资源
├── scripts/                # 构建与启动脚本
│   ├── build.sh            # 构建脚本
│   ├── dev.sh              # 开发环境启动脚本
│   ├── prepare.sh          # 预处理脚本
│   └── start.sh            # 生产环境启动脚本
├── src/
│   ├── app/                # 页面路由与布局
│   ├── components/ui/      # Shadcn UI 组件库
│   ├── hooks/              # 自定义 Hooks
│   ├── lib/                # 工具库
│   │   └── utils.ts        # 通用工具函数 (cn)
│   └── server.ts           # 自定义服务端入口
├── next.config.ts          # Next.js 配置
├── package.json            # 项目依赖管理
└── tsconfig.json           # TypeScript 配置
```

- 项目文件（如 app 目录、pages 目录、components 等）默认初始化到 `src/` 目录下。

## 包管理规范

**仅允许使用 pnpm** 作为包管理器，**严禁使用 npm 或 yarn**。
**常用命令**：
- 安装依赖：`pnpm add <package>`
- 安装开发依赖：`pnpm add -D <package>`
- 安装所有依赖：`pnpm install`
- 移除依赖：`pnpm remove <package>`

## 开发规范

### 编码规范

- 默认按 TypeScript `strict` 心智写代码；优先复用当前作用域已声明的变量、函数、类型和导入，禁止引用未声明标识符或拼错变量名。
- 禁止隐式 `any` 和 `as any`；函数参数、返回值、解构项、事件对象、`catch` 错误在使用前应有明确类型或先完成类型收窄，并清理未使用的变量和导入。

### next.config 配置规范

- 配置的路径不要写死绝对路径，必须使用 path.resolve(__dirname, ...)、import.meta.dirname 或 process.cwd() 动态拼接。

### Hydration 问题防范

1. 严禁在 JSX 渲染逻辑中直接使用 typeof window、Date.now()、Math.random() 等动态数据。**必须使用 'use client' 并配合 useEffect + useState 确保动态内容仅在客户端挂载后渲染**；同时严禁非法 HTML 嵌套（如 <p> 嵌套 <div>）。
2. **禁止使用 head 标签**，优先使用 metadata，详见文档：https://nextjs.org/docs/app/api-reference/functions/generate-metadata
   1. 三方 CSS、字体等资源可在 `globals.css` 中顶部通过 `@import` 引入或使用 next/font
   2. preload, preconnect, dns-prefetch 通过 ReactDOM 的 preload、preconnect、dns-prefetch 方法引入
   3. json-ld 可阅读 https://nextjs.org/docs/app/guides/json-ld

## UI 设计与组件规范 (UI & Styling Standards)

- 模板默认预装核心组件库 `shadcn/ui`，位于`src/components/ui/`目录下
- Next.js 项目**必须默认**采用 shadcn/ui 组件、风格和规范，**除非用户指定用其他的组件和规范。**
