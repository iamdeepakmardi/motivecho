import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, desc } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth/server";

export async function GET(request: Request) {
  try {
    await requireAdmin(request);

    if (db) {
      const usersList = await db.query.users.findMany({
        orderBy: [desc(schema.users.createdAt)],
      });

      return NextResponse.json({
        success: true,
        data: usersList.map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role,
          status: u.status,
          orgId: u.orgId,
          lastLoginAt: u.lastLoginAt,
          createdAt: u.createdAt,
        })),
      });
    }

    return NextResponse.json({
      success: true,
      data: [
        {
          id: "admin-default",
          name: "System Administrator",
          email: "admin@competitorradar.io",
          role: "admin",
          status: "active",
          createdAt: new Date(),
        },
      ],
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch users";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireAdmin(request);
    const body = await request.json().catch(() => ({}));
    const { userId, role, status } = body;

    if (!userId) {
      return NextResponse.json({ success: false, error: "userId required" }, { status: 400 });
    }

    // Prevent self-demotion or self-suspension
    if (userId === session.user.id && (status === "suspended" || role === "user")) {
      return NextResponse.json(
        { success: false, error: "You cannot suspend or demote your own admin account" },
        { status: 400 },
      );
    }

    if (db) {
      const updateData: Partial<typeof schema.users.$inferInsert> = {};
      if (role) updateData.role = role;
      if (status) updateData.status = status;

      await db.update(schema.users).set(updateData).where(eq(schema.users.id, userId));
    }

    return NextResponse.json({
      success: true,
      message: "User status updated successfully.",
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to update user";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
