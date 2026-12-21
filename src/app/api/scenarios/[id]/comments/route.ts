import { NextResponse } from "next/server";
import { CreateCommentInputSchema } from "@/types/scenario";
import { createComment, listComments } from "@/server/store";
import { broadcastRealtime } from "@/server/events";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const comments = await listComments(id);
  return NextResponse.json({ comments });
}

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  try {
    const body = await request.json();
    const parsed = CreateCommentInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid comment payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const comment = await createComment(id, parsed.data);
    if (!comment) {
      return NextResponse.json(
        { error: "Scenario not found" },
        { status: 404 }
      );
    }

    broadcastRealtime({ type: "comment:created", comment });
    return NextResponse.json({ comment }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Malformed JSON request" },
      { status: 400 }
    );
  }
}
