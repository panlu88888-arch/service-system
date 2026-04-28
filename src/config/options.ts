// 统一配置管理

// 购货平台选项
export const platforms = [
  "天猫",
  "京东POP",
  "京东自营",
  "抖音",
  "抖音企业店",
  "拼多多视感店",
  "拼多多旗舰店",
  "小红书",
  "快手",
  "得物格势",
  "得物视感",
  "B站",
  "视频号格势店",
  "视频号视感店",
  "闲鱼",
  "荣耀",
  "有品",
  "微信商店",
];

// 售后类型选项
export const afterSalesTypes = ["退货", "换货", "维修", "拒收退回", "异常订单"];

// 价格默认格式（保留两位小数）
export const formatPrice = (value: string | number | undefined): string => {
  if (!value) return "";
  const num = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(num)) return "";
  return num.toFixed(2);
};

// 副品选项 - 支持二级分类
export const defectiveOptions = [
  { label: "无", value: "无" },
  { label: "麦克风", value: "麦克风" },
  { label: "踏板", value: "踏板" },
  { label: "氛围灯", value: "氛围灯" },
  { label: "钢手机支架", value: "钢手机支架" },
  { 
    label: "M1", 
    value: "M1",
    children: [
      { label: "M1白色", value: "M1白色" },
      { label: "M1粉色", value: "M1粉色" },
      { label: "M1黑色加振", value: "M1黑色加振" },
    ]
  },
  { 
    label: "鼓棒", 
    value: "鼓棒",
    children: [
      { label: "黑色鼓棒", value: "黑色鼓棒" },
      { label: "白色鼓棒", value: "白色鼓棒" },
    ]
  },
];

// 副品选项平铺列表（用于搜索）
export const defectiveValues = [
  "无",
  "麦克风",
  "踏板",
  "氛围灯",
  "钢手机支架",
  "M1白色",
  "M1粉色",
  "M1黑色加振",
  "黑色鼓棒",
  "白色鼓棒",
];

// 型号选项 - 支持二级分类
export const modelOptions = [
  // 单键盘类
  { label: "单键盘", value: "单键盘", children: [
    { label: "黑色单键盘", value: "黑色单键盘" },
    { label: "白色单键盘", value: "白色单键盘" },
  ]},
  // 单键盘+音箱类
  { label: "单键盘+音箱", value: "单键盘+音箱", children: [
    { label: "黑色单键盘+黑色音箱", value: "黑色单键盘+黑色音箱" },
    { label: "白色单键盘+白色音箱", value: "白色单键盘+白色音箱" },
    { label: "黑色单键盘+白色音箱", value: "黑色单键盘+白色音箱" },
    { label: "白色单键盘+黑色音箱", value: "白色单键盘+黑色音箱" },
  ]},
  // 双键盘类
  { label: "双键盘", value: "双键盘", children: [
    { label: "黑色双键盘", value: "黑色双键盘" },
    { label: "白色双键盘", value: "白色双键盘" },
  ]},
  // 双键盘+音箱类
  { label: "双键盘+音箱", value: "双键盘+音箱", children: [
    { label: "黑色双键盘+黑色音箱", value: "黑色双键盘+黑色音箱" },
    { label: "白色双键盘+白色音箱", value: "白色双键盘+白色音箱" },
    { label: "黑色双键盘+白色音箱", value: "黑色双键盘+白色音箱" },
    { label: "白色双键盘+黑色音箱", value: "白色双键盘+黑色音箱" },
  ]},
  // 一代基础款
  { label: "一代基础款", value: "一代基础款", children: [
    { label: "一代基础款白色", value: "一代基础款白色" },
    { label: "一代基础款黑色", value: "一代基础款黑色" },
  ]},
  // 一代琴包款
  { label: "一代琴包款", value: "一代琴包款", children: [
    { label: "一代琴包款黑色", value: "一代琴包款黑色" },
    { label: "一代琴包款白色", value: "一代琴包款白色" },
  ]},
  // 一代全家福
  { label: "一代全家福", value: "一代全家福", children: [
    { label: "一代全家福黑色", value: "一代全家福黑色" },
    { label: "一代全家福白色", value: "一代全家福白色" },
  ]},
  // M1系列
  { label: "M1系列", value: "M1系列", children: [
    { label: "M1白色", value: "M1白色" },
    { label: "M1粉色", value: "M1粉色" },
    { label: "M1黑色加振", value: "M1黑色加振" },
  ]},
];

// 型号选项平铺列表（用于搜索）
export const modelValues = [
  "黑色单键盘", "白色单键盘",
  "黑色单键盘+黑色音箱", "白色单键盘+白色音箱", "黑色单键盘+白色音箱", "白色单键盘+黑色音箱",
  "黑色双键盘", "白色双键盘",
  "黑色双键盘+黑色音箱", "白色双键盘+白色音箱", "黑色双键盘+白色音箱", "白色双键盘+黑色音箱",
  "一代基础款白色", "一代基础款黑色",
  "一代琴包款黑色", "一代琴包款白色",
  "一代全家福黑色", "一代全家福白色",
  "M1白色", "M1粉色", "M1黑色加振",
];

// 兼容旧接口
export const models = modelValues;
