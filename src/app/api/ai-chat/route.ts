export async function POST() {
  return Response.json({ error: '智能客服功能已停用' }, { status: 410 });
}
