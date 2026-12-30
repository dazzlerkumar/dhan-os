import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { liabilities } from "@/db/schema";
import { getSession } from "@/lib/auth";
import {
  getCurrentMonthIST,
  isTimestampBeforeMonth,
  maskAccountLabel,
  parsePgSerialId,
} from "@/lib/net-worth";
import { updateLiabilitySchema } from "@/lib/validations/net-worth";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  let session: unknown;
  try {
    session = await getSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: rawId } = await context.params;
  const id = parsePgSerialId(rawId);
  if (!id) {
    return NextResponse.json(
      { error: "Invalid liability ID" },
      { status: 400 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updateLiabilitySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validation failed" },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const updateSet: {
    kind?: "loan" | "other";
    institution?: string;
    label?: string;
    amount?: string;
    updatedAt: Date;
  } = { updatedAt: new Date() };

  if (data.kind !== undefined) updateSet.kind = data.kind;
  if (data.institution !== undefined) updateSet.institution = data.institution;
  if (data.label !== undefined) updateSet.label = maskAccountLabel(data.label);
  if (data.amount !== undefined) updateSet.amount = data.amount;

  const [updated] = await db
    .update(liabilities)
    .set(updateSet)
    .where(eq(liabilities.id, id))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Liability not found" }, { status: 404 });
  }

  return NextResponse.json(
    {
      ...updated,
      updatedAt: updated.updatedAt.toISOString(),
      isStale: isTimestampBeforeMonth(updated.updatedAt, getCurrentMonthIST()),
    },
    { status: 200 },
  );
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  let session: unknown;
  try {
    session = await getSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: rawId } = await context.params;
  const id = parsePgSerialId(rawId);
  if (!id) {
    return NextResponse.json(
      { error: "Invalid liability ID" },
      { status: 400 },
    );
  }

  const [deleted] = await db
    .delete(liabilities)
    .where(eq(liabilities.id, id))
    .returning({ id: liabilities.id });

  if (!deleted) {
    return NextResponse.json({ error: "Liability not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true, id: deleted.id }, { status: 200 });
}
