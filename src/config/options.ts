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

// 从配置数据转换副品选项为选择器格式
export interface DefectiveConfigItem {
  name: string;
  children: string[];
}

export function convertDefectivesToOptions(defectives: DefectiveConfigItem[] | string[] | undefined) {
  if (!defectives || defectives.length === 0) {
    return defectiveOptions; // 返回默认值
  }
  
  // 兼容旧数据格式（字符串数组）
  if (typeof defectives[0] === 'string') {
    return (defectives as string[]).map(name => ({
      label: name,
      value: name,
      children: []
    }));
  }
  
  return (defectives as DefectiveConfigItem[]).map(item => ({
    label: item.name,
    value: item.name,
    children: item.children?.map(child => ({
      label: child,
      value: child
    })) || []
  }));
}

// 售后原因选项 - 支持二级分类
export const afterSalesReasonOptions = [
  // 七天无理由
  { 
    label: "七天无理由", 
    value: "七天无理由",
    children: [
      { label: "不喜欢", value: "不喜欢" },
      { label: "太复杂、学不会", value: "太复杂、学不会" },
      { label: "价格贵", value: "价格贵" },
      { label: "连接繁琐", value: "连接繁琐" },
    ]
  },
  // 硬件问题
  { 
    label: "硬件问题", 
    value: "硬件问题",
    children: [
      { label: "不发声", value: "不发声" },
      { label: "按键小", value: "按键小" },
      { label: "没有延音", value: "没有延音" },
      { label: "按键异响", value: "按键异响" },
      { label: "无法开/关机，充不进电", value: "无法开/关机，充不进电" },
      { label: "鼓棒定位不准，连接不上音箱", value: "鼓棒定位不准，连接不上音箱" },
    ]
  },
  // 软件问题
  { 
    label: "软件问题", 
    value: "软件问题",
    children: [
      { label: "华为、小米设备无法适配APP", value: "华为、小米设备无法适配APP" },
      { label: "歌曲太少", value: "歌曲太少" },
      { label: "灯光异常", value: "灯光异常" },
      { label: "不能链接虫虫、自学钢琴", value: "不能链接虫虫、自学钢琴" },
      { label: "APP不灵敏、闪退", value: "APP不灵敏、闪退" },
      { label: "声音小", value: "声音小" },
      { label: "APP没有电脑端", value: "APP没有电脑端" },
    ]
  },
];

// 售后原因平铺列表（用于搜索）
export const afterSalesReasonValues = [
  "不喜欢",
  "太复杂、学不会",
  "价格贵",
  "连接繁琐",
  "不发声",
  "按键小",
  "没有延音",
  "按键异响",
  "无法开/关机，充不进电",
  "鼓棒定位不准，连接不上音箱",
  "华为、小米设备无法适配APP",
  "歌曲太少",
  "灯光异常",
  "不能链接虫虫、自学钢琴",
  "APP不灵敏、闪退",
  "声音小",
  "APP没有电脑端",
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

// 默认配置
const defaultConfig = {
  platforms: [
    "天猫", "京东POP", "京东自营", "抖音", "抖音企业店", "拼多多视感店",
    "拼多多旗舰店", "小红书", "快手", "得物格势", "得物视感", "B站",
    "视频号格势店", "视频号视感店", "闲鱼", "荣耀", "有品", "微信商店"
  ],
  afterSalesTypes: ["退款", "换货", "维修", "拒收退回"],
  afterSalesReasons: [
    "七天无理由", "质量问题", "发错货", "损坏", "不想要了",
    "未收到货", "功能异常", "其他"
  ],
  models: modelValues,
  defectives: ["是", "否"]
};

// 获取动态配置
export async function getOptions() {
  try {
    const res = await fetch("/api/config", { cache: "no-store" });
    const data = await res.json();
    if (data.success) {
      return {
        platforms: data.data.platforms?.length > 0 ? data.data.platforms : defaultConfig.platforms,
        afterSalesTypes: data.data.afterSalesTypes?.length > 0 ? data.data.afterSalesTypes : defaultConfig.afterSalesTypes,
        models: data.data.models?.length > 0 ? data.data.models : defaultConfig.models,
        defectives: data.data.defectives?.length > 0 ? data.data.defectives : defaultConfig.defectives,
        afterSalesReasons: data.data.afterSalesReasons?.length > 0 ? data.data.afterSalesReasons : defaultConfig.afterSalesReasons
      };
    }
  } catch (error) {
    console.error("Failed to fetch options:", error);
  }
  return defaultConfig;
}
