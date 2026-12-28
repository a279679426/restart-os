import { NextRequest, NextResponse } from "next/server";
import {
  configuredAccessCode,
  createSessionToken,
  generateRecoveryCode,
  hashRecoveryCode,
  readSession,
  safeAvatar,
  safeDisplayName,
  SESSION_COOKIE,
} from "../../lib/auth";
import { isRecord } from "../../lib/workflow-input";
import { hasAccessProfile, consumeRateLimit, createAccessProfile, findAccessProfileByRecovery } from "../../lib/storage";

function setSessionCookie(response: NextResponse, token: string, request: NextRequest) {
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function GET(request: NextRequest) {
  try {
    const session = await readSession(request);
    if (session && await hasAccessProfile(session.profileId)) return NextResponse.json({ authenticated:true, user:session });
    const response = NextResponse.json({ authenticated:false });
    if (session) response.cookies.delete(SESSION_COOKIE);
    return response;
  } catch (error) {
    console.error("session read failed", error);
    return NextResponse.json({ authenticated:false, error:"登录状态暂时无法读取，请刷新重试。" }, { status:500 });
  }
}

export async function POST(request: NextRequest) {
  let body:Record<string, unknown>;
  try {
    body = await request.json() as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error:"请求内容格式不正确，请刷新后重试。" }, { status:400 });
  }
  if (!isRecord(body) || typeof body.action !== "string" || !["login","logout","recover"].includes(body.action)) {
    return NextResponse.json({ error:"登录请求格式不正确。" }, { status:400 });
  }
  const action = body.action;
  if (action === "logout") {
    const response = NextResponse.json({ authenticated: false });
    response.cookies.delete(SESSION_COOKIE);
    return response;
  }
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  try {
    if (!(await consumeRateLimit(`login:${forwarded}`, 12, 600))) {
      return NextResponse.json({ error: "尝试次数过多，请10分钟后再试。" }, { status: 429 });
    }

  if (action === "recover") {
    const recoveryCode = typeof body.recoveryCode === "string" ? body.recoveryCode.trim().toUpperCase() : "";
    if (!/^RO-[A-Z2-9]{3}-[A-Z2-9]{3}$/.test(recoveryCode)) {
      return NextResponse.json({ error: "恢复码格式不正确。" }, { status: 400 });
    }
    const profile = await findAccessProfileByRecovery(await hashRecoveryCode(recoveryCode));
    if (!profile) return NextResponse.json({ error: "没有找到这个恢复码。" }, { status: 404 });
    const user = { profileId: profile.profileId, displayName: profile.displayName, avatar: profile.avatar, issuedAt: Date.now() };
    const response = NextResponse.json({ authenticated: true, user });
    setSessionCookie(response, await createSessionToken(user), request);
    return response;
  }

  const accessCode = typeof body.accessCode === "string" ? body.accessCode.trim() : "";
  const configured = configuredAccessCode();
  if (!configured || accessCode !== configured) {
    return NextResponse.json({ error: "系统激活码不正确。" }, { status: 401 });
  }
  const profileId = crypto.randomUUID();
  const displayName = safeDisplayName(body.displayName);
  const avatar = safeAvatar(body.avatar);
  const recoveryCode = generateRecoveryCode();
  await createAccessProfile(profileId, await hashRecoveryCode(recoveryCode), displayName, avatar);
  const user = { profileId, displayName, avatar, issuedAt: Date.now() };
  const response = NextResponse.json({ authenticated: true, user, recoveryCode });
  setSessionCookie(response, await createSessionToken(user), request);
  return response;
  } catch (error) {
    console.error("session action failed", { action, error });
    return NextResponse.json({ error:"登录服务暂时没有完成操作，请稍后重试。" }, { status:500 });
  }
}
