export const AI_IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const AI_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export function validateAiImage(value: string): void {
  const inlineImage = /^data:(image\/(?:jpeg|png|webp|gif));base64,/i.exec(value);
  if (inlineImage) {
    const base64 = value.slice(inlineImage[0].length);
    if (base64.length > Math.ceil(AI_IMAGE_MAX_BYTES / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
      throw new Error("图片格式不正确或超过 10 MB");
    }
    return;
  }

  const url = URL.canParse(value) ? new URL(value) : null;
  if (!url || url.protocol !== "https:" || url.username || url.password) {
    throw new Error("请上传图片或提供可公开访问的 HTTPS 图片链接");
  }
}
