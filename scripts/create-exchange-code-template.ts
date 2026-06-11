import * as XLSX from 'xlsx';

// 创建兑换码导入模板
export function createExchangeCodeTemplate(): Buffer {
  const workbook = XLSX.utils.book_new();
  
  // 尤克里里模板
  const ukuleleSheet = XLSX.utils.aoa_to_array([
    ['兑换码', '状态']
  ]);
  const ukuleleWs = XLSX.utils.aoa_to_sheet(ukuleleSheet);
  XLSX.utils.book_append_sheet(workbook, ukuleleWs, '尤克里里');
  
  // 吉他模板
  const guitarSheet = XLSX.utils.aoa_to_array([
    ['兑换码', '状态']
  ]);
  const guitarWs = XLSX.utils.aoa_to_sheet(guitarSheet);
  XLSX.utils.book_append_sheet(workbook, guitarWs, '吉他');
  
  // 尤克里里亲子课模板
  const parentChildSheet = XLSX.utils.aoa_to_array([
    ['兑换码', '状态']
  ]);
  const parentChildWs = XLSX.utils.aoa_to_sheet(parentChildSheet);
  XLSX.utils.book_append_sheet(workbook, parentChildWs, '尤克里里亲子课');
  
  // 虚拟号模板
  const virtualSheet = XLSX.utils.aoa_to_array([
    ['虚拟号', '状态']
  ]);
  const virtualWs = XLSX.utils.aoa_to_sheet(virtualSheet);
  XLSX.utils.book_append_sheet(workbook, virtualWs, '虚拟号');
  
  // 说明页
  const instructionSheet = XLSX.utils.aoa_to_array([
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
    ['1. 点击"批量导入"按钮'],
    ['2. 选择填写好的Excel文件'],
    ['3. 系统自动识别Sheet名称导入对应类型']
  ]);
  const instructionWs = XLSX.utils.aoa_to_sheet(instructionSheet);
  XLSX.utils.book_append_sheet(workbook, instructionWs, '说明');
  
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
}