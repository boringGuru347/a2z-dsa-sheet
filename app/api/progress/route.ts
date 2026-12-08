import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import type { ProgressMap } from "@/lib/types";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const db = await getDb();
    const docs = await db
      .collection("user_progress")
      .find({ userId: user.id })
      .toArray();

    const progress: ProgressMap = {};
    for (const doc of docs) {
      progress[String(doc.problemId)] = {
        solved: Boolean(doc.solved),
        bookmarked: Boolean(doc.bookmarked),
        note: typeof doc.note === "string" ? doc.note : "",
        updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : undefined,
      };
    }

    return NextResponse.json({ progress });
  } catch (err) {
    console.error("GET /api/progress error:", err);
    return NextResponse.json(
      { error: "Failed to load progress." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const problemId =
      typeof body.problemId === "string" ? body.problemId.trim() : "";

    if (!problemId) {
      return NextResponse.json(
        { error: "problemId is required." },
        { status: 400 }
      );
    }

    const updateFields: Record<string, unknown> = {
      updatedAt: new Date(),
    };

    if (typeof body.solved === "boolean") {
      updateFields.solved = body.solved;
    }
    if (typeof body.bookmarked === "boolean") {
      updateFields.bookmarked = body.bookmarked;
    }
    if (typeof body.note === "string") {
      updateFields.note = body.note;
    }

    const db = await getDb();
    const collection = db.collection("user_progress");

    const result = await collection.findOneAndUpdate(
      { userId: user.id, problemId },
      {
        $set: updateFields,
        $setOnInsert: {
          userId: user.id,
          problemId,
          ...(typeof updateFields.solved === "undefined" ? { solved: false } : {}),
          ...(typeof updateFields.bookmarked === "undefined"
            ? { bookmarked: false }
            : {}),
          ...(typeof updateFields.note === "undefined" ? { note: "" } : {}),
        },
      },
      { upsert: true, returnDocument: "after" }
    );

    return NextResponse.json({
      problemId,
      entry: {
        solved: Boolean(result?.solved),
        bookmarked: Boolean(result?.bookmarked),
        note: typeof result?.note === "string" ? result.note : "",
        updatedAt: result?.updatedAt
          ? new Date(result.updatedAt).toISOString()
          : undefined,
      },
    });
  } catch (err) {
    console.error("PATCH /api/progress error:", err);
    return NextResponse.json(
      { error: "Failed to save progress." },
      { status: 500 }
    );
  }
}
