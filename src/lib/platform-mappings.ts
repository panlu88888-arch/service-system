export interface PlatformMapping { shopName: string; shortName: string }
const knownShops: Record<string, string> = {
  '天猫': '天猫音乐密码旗舰店', '京东POP': '京东pop-音乐密码旗舰店',
  '抖音': '抖音音乐密码旗舰店', '小红书': '小红书音乐密码旗舰店',
  '拼多多旗舰店': '音乐密码拼多多',
};
export function defaultPlatformMappings(platforms: string[]): PlatformMapping[] {
  return platforms.map(shortName => ({ shopName: knownShops[shortName] || '', shortName }));
}
export function readPlatformMappings(value: unknown, platforms: string[]): PlatformMapping[] {
  if (!Array.isArray(value)) return defaultPlatformMappings(platforms);
  return value.filter((row): row is PlatformMapping => !!row && typeof row.shopName === 'string' && typeof row.shortName === 'string');
}
