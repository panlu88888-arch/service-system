import * as XLSX from 'xlsx';

// 创建兑换码导入模板
export function createExchangeCodeTemplate(): Buffer {
  const workbook = XLSX.utils.book_new();
  
  // 尤克里里模板
  const ukuleleData = [['兑换码', '状态']];
  const ukuleleWs = XLSX.utils.aoa_to_sheet(ukuleleData);
  XLSX.utils.book_append_sheet(workbook, ukuleleWs, '尤克里里');
  
  // 吉他模板
  const guitarData = [['兑换码', '状态']];
  const guitarWs = XLSX.utils.aoa_to_sheet(guitarData);
  XLSX.utils.book_append_sheet(workbook, guitarWs, '吉他');
  
  // 尤克里里亲子课模板
  const parentChildData = [['兑换码', '状态']];
  const parentChildWs = XLSX.utils.aoa_to_sheet(parentChildData);
  XLSX.utils.book_append_sheet(workbook, parentChildWs, '尤克里里亲子课');
  
  // 拟号模板
  const virtualData = [['虚拟号', '状态']];
  const virtualWs = XLSX.utils.aoa_to_sheet(virtualData);
  XLSX.utils.book_append_sheet(workbook, virtualWs, '虚拟号');
  
  // 说明页
  const instructionData = [
    ['兑换码批量导入模板说明'],
    [''],
    ['一、模板格式'],
    ['每个Sheet对应一种类型：尤克里里、吉他、尤克里里亲子课、虚拟号'],
    [''],
    ['二、字段说明'],
    ['1. 兑换码/虚拟号：必填，唯一标识'],
    ['2. 状态：可选，填写"已使用"或"未使用"，默认为未使用'],
    [''],
    ['三、注意事项'],
    ['1. 请勿修改表头名称'],
    ['2. 兑换码/虚拟号不能重复'],
    ['3. 不要在此模板中添加其他列'],
    [''],
    ['四、导入方式'],
    ['1. 填写对应Sheet中的兑换码/虚拟号数据'],
    ['2. 保存文件'],
    ['3. 在兑换码管理页面点击"批量导入"'],
    ['4. 选择填写好的文件并确认导入']
  ];
  const instructionWs = XLSX.utils.aoa_to_sheet(instructionData);
  XLSX.utils.book_append_sheet(workbook, instructionWs, '说明');
  
  // 生成Buffer
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
}