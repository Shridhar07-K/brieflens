import { createAgentUIStreamResponse, UIMessage } from "ai";
import { NextResponse } from "next/server";
import {
  createBriefLensScopeAgent,
  DEFAULT_AGENT_MODEL,
  isAIGatewayConfigured,
} from "@/lib/ai/scope-agent";
import { getSessionUser } from "@/lib/auth";
import { readDB } from "@/lib/db/store";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const db = readDB();
  const project = db.projects.find((p) => p.id === id);
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (project.ownerId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({
    configured: isAIGatewayConfigured(),
    model: DEFAULT_AGENT_MODEL,
  });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const db = readDB();
  const project = db.projects.find((p) => p.id === id);
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (project.ownerId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!isAIGatewayConfigured()) {
    return NextResponse.json(
      {
        error:
          "Vercel AI Gateway is not configured yet. Add AI_GATEWAY_API_KEY to .env.local (or deploy on Vercel with OIDC enabled) to run the live AI SDK agent.",
      },
      { status: 503 }
    );
  }

  const body = (await req.json().catch(() => ({}))) as { messages?: UIMessage[] };
  if (!Array.isArray(body.messages)) {
    return NextResponse.json({ error: "Missing messages array" }, { status: 400 });
  }

  const url = new URL(req.url);
  const agent = createBriefLensScopeAgent({
    projectId: id,
    developer: user,
    origin: url.origin,
  });

  return createAgentUIStreamResponse({
    agent,
    uiMessages: body.messages,
  });
}
