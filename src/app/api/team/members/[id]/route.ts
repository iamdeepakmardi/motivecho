import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import { db, schema } from "@/lib/db";
import { eq, and } from "drizzle-orm";
import { z } from "zod";

const updateRoleSchema = z.object({
  role: z.enum(["admin", "user", "viewer"]),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (session.user.role !== "admin") {
      return NextResponse.json(
        {
          success: false,
          error: "Only workspace admins can modify member roles",
        },
        { status: 403 },
      );
    }

    const { id } = await params;
    const orgId = session.user.orgId;

    if (id === session.user.id) {
      return NextResponse.json(
        { success: false, error: "You cannot change your own role" },
        { status: 400 },
      );
    }

    const body = await request.json().catch(() => ({}));
    const parseResult = updateRoleSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, error: "Invalid role specified" },
        { status: 400 },
      );
    }

    const { role } = parseResult.data;

    if (db) {
      const targetUser = await db.query.users.findFirst({
        where: and(eq(schema.users.id, id), eq(schema.users.orgId, orgId)),
      });

      if (!targetUser) {
        return NextResponse.json(
          { success: false, error: "Member not found in your workspace" },
          { status: 404 },
        );
      }

      await db
        .update(schema.users)
        .set({ role })
        .where(eq(schema.users.id, id));

      return NextResponse.json({
        success: true,
        message: `Member role updated to ${role}`,
      });
    }

    return NextResponse.json({
      success: true,
      message: `Member role updated to ${role}`,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to update member";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (session.user.role !== "admin") {
      return NextResponse.json(
        { success: false, error: "Only workspace admins can remove members" },
        { status: 403 },
      );
    }

    const { id } = await params;
    const orgId = session.user.orgId;

    if (id === session.user.id) {
      return NextResponse.json(
        {
          success: false,
          error: "You cannot remove yourself from the workspace",
        },
        { status: 400 },
      );
    }

    if (db) {
      const targetUser = await db.query.users.findFirst({
        where: and(eq(schema.users.id, id), eq(schema.users.orgId, orgId)),
      });

      if (!targetUser) {
        return NextResponse.json(
          { success: false, error: "Member not found in your workspace" },
          { status: 404 },
        );
      }

      await db.delete(schema.users).where(eq(schema.users.id, id));

      return NextResponse.json({
        success: true,
        message: "Member removed from workspace",
      });
    }

    return NextResponse.json({
      success: true,
      message: "Member removed from workspace",
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to remove member";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
