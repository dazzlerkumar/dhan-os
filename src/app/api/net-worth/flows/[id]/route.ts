import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { holdings, netWorthFlows } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { maskAccountLabel, parsePgSerialId } from "@/lib/net-worth";
import { updateFlowSchema } from "@/lib/validations/net-worth";
import type { AssetClass, NetWorthFlowDirection } from "@/types/net-worth";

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
    return NextResponse.json({ error: "Invalid flow ID" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updateFlowSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validation failed" },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const updateSet: {
    date?: string;
    direction?: NetWorthFlowDirection;
    amount?: string;
    purpose?: string;
    holdingId?: number | null;
    sourceLabel?: string;
    assetClass?: AssetClass | null;
    note?: string | null;
  } = {};

  if (data.date !== undefined) updateSet.date = data.date;
  if (data.direction !== undefined) updateSet.direction = data.direction;
  if (data.amount !== undefined) updateSet.amount = data.amount;
  if (data.purpose !== undefined) updateSet.purpose = data.purpose;
  if (data.note !== undefined) updateSet.note = data.note?.trim() || null;

  if (data.holdingId !== undefined) {
    if (data.holdingId === null) {
      updateSet.holdingId = null;
      if (data.sourceLabel !== undefined) {
        updateSet.sourceLabel = maskAccountLabel(data.sourceLabel);
      }
      if (data.assetClass !== undefined) {
        updateSet.assetClass = data.assetClass;
      }
    } else {
      const [holding] = await db
        .select({
          id: holdings.id,
          institution: holdings.institution,
          instrument: holdings.instrument,
          assetClass: holdings.assetClass,
        })
        .from(holdings)
        .where(eq(holdings.id, data.holdingId))
        .limit(1);

      if (!holding) {
        return NextResponse.json(
          { error: "Selected holding not found" },
          { status: 400 },
        );
      }

      updateSet.holdingId = holding.id;
      updateSet.sourceLabel = maskAccountLabel(
        `${holding.institution} · ${holding.instrument}`,
      );
      updateSet.assetClass = holding.assetClass;
    }
  } else {
    if (data.sourceLabel !== undefined || data.assetClass !== undefined) {
      updateSet.holdingId = null;
    }
    if (data.sourceLabel !== undefined) {
      updateSet.sourceLabel = maskAccountLabel(data.sourceLabel);
    }
    if (data.assetClass !== undefined) {
      updateSet.assetClass = data.assetClass;
    }
  }

  if (Object.keys(updateSet).length === 0) {
    return NextResponse.json(
      { error: "At least one field must be provided" },
      { status: 400 },
    );
  }

  try {
    const [updated] = await db
      .update(netWorthFlows)
      .set(updateSet)
      .where(eq(netWorthFlows.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Flow entry not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(
      {
        ...updated,
        createdAt: updated.createdAt.toISOString(),
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to update flow entry" },
      { status: 500 },
    );
  }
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
    return NextResponse.json({ error: "Invalid flow ID" }, { status: 400 });
  }

  try {
    const [deleted] = await db
      .delete(netWorthFlows)
      .where(eq(netWorthFlows.id, id))
      .returning({ id: netWorthFlows.id });

    if (!deleted) {
      return NextResponse.json(
        { error: "Flow entry not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ ok: true, id: deleted.id }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Failed to delete flow entry" },
      { status: 500 },
    );
  }
}
