import { NextResponse } from "next/server";
import { getServerSession, isSuperAdminUser } from "@/lib/auth/server";
import { db, schema, withDbTimeout } from "@/lib/db";
import { eq, and } from "drizzle-orm";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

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

    const isSuperAdmin = isSuperAdminUser(session.user);
    if (session.user.role !== "admin" && !isSuperAdmin) {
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

    // 1. Primary: Supabase PostgREST
    const supabase = getSupabaseAdmin();
    if (supabase) {
      const { data: targetUser } = await supabase
        .from("users")
        .select("id, org_id, role")
        .eq("id", id)
        .eq("org_id", orgId)
        .maybeSingle();

      if (!targetUser) {
        return NextResponse.json(
          { success: false, error: "Member not found in your workspace" },
          { status: 404 },
        );
      }

      const { data: updated, error } = await supabase
        .from("users")
        .update({ role })
        .eq("id", id)
        .select("id, name, email, role")
        .maybeSingle();

      if (!error && updated) {
        return NextResponse.json({
          success: true,
          message: `Role updated to ${role}`,
          data: updated,
        });
      }
    }

    // 2. Secondary: Drizzle fallback
    if (db) {
      const targetUser = await withDbTimeout(
        () =>
          db!.query.users.findFirst({
            where: and(eq(schema.users.id, id), eq(schema.users.orgId, orgId)),
          }),
        1500,
        null,
      );

      if (!targetUser) {
        return NextResponse.json(
          { success: false, error: "Member not found in your workspace" },
          { status: 404 },
        );
      }

      const updatedRows = await withDbTimeout(
        () =>
          db!
            .update(schema.users)
            .set({ role })
            .where(eq(schema.users.id, id))
            .returning(),
        1500,
        [],
      );
      const updated = updatedRows?.[0];

      return NextResponse.json({
        success: true,
        message: `Role updated to ${role}`,
        data: updated,
      });
    }

    return NextResponse.json({
      success: true,
      message: `Role updated to ${role} (simulated)`,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to update member role";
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

    const isSuperAdmin = isSuperAdminUser(session.user);
    if (session.user.role !== "admin" && !isSuperAdmin) {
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

    // 1. Primary: Supabase PostgREST
    const supabase = getSupabaseAdmin();
    if (supabase) {
      const { data: targetUser } = await supabase
        .from("users")
        .select("id, org_id")
        .eq("id", id)
        .eq("org_id", orgId)
        .maybeSingle();

      if (!targetUser) {
        return NextResponse.json(
          { success: false, error: "Member not found in your workspace" },
          { status: 404 },
        );
      }

      await supabase.from("users").delete().eq("id", id);

      return NextResponse.json({
        success: true,
        message: "Member removed from workspace",
      });
    }

    // 2. Secondary: Drizzle fallback
    if (db) {
      const targetUser = await withDbTimeout(
        () =>
          db!.query.users.findFirst({
            where: and(eq(schema.users.id, id), eq(schema.users.orgId, orgId)),
          }),
        1500,
        null,
      );

      if (!targetUser) {
        return NextResponse.json(
          { success: false, error: "Member not found in your workspace" },
          { status: 404 },
        );
      }

      await withDbTimeout(
        () => db!.delete(schema.users).where(eq(schema.users.id, id)),
        1500,
        null,
      );

      return NextResponse.json({
        success: true,
        message: "Member removed from workspace",
      });
    }

    return NextResponse.json({
      success: true,
      message: "Member removed from workspace (simulated)",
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
