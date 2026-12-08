import { Suspense } from "react";
import dsaSheetData from "@/data/dsa-sheet.json";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import type { ProgressMap, Step } from "@/lib/types";
import DsaSheetClient from "@/components/DsaSheetClient";

async function SheetLoader() {
  const user = await getSessionUser();
  const initialProgress: ProgressMap = {};

  if (user && process.env.MONGODB_URI) {
    try {
      const db = await getDb();
      const docs = await db
        .collection("user_progress")
        .find({ userId: user.id })
        .toArray();

      for (const doc of docs) {
        initialProgress[String(doc.problemId)] = {
          solved: Boolean(doc.solved),
          bookmarked: Boolean(doc.bookmarked),
          note: typeof doc.note === "string" ? doc.note : "",
          updatedAt: doc.updatedAt
            ? new Date(doc.updatedAt).toISOString()
            : undefined,
        };
      }
    } catch (err) {
      console.error("Failed to load initial progress:", err);
    }
  }

  return (
    <DsaSheetClient
      steps={dsaSheetData as Step[]}
      initialUser={user}
      initialProgress={initialProgress}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-8 text-sm text-[var(--text-muted)]">
          Loading DSA Sheet...
        </div>
      }
    >
      <SheetLoader />
    </Suspense>
  );
}
