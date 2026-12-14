import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { requireAdminRequestPermission } from "@/lib/admin-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const responseHeaders = {
  "Cache-Control": "private, no-store",
};

function respond(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: responseHeaders,
  });
}

export async function GET(request: Request) {
  try {
    const authorization =
      await requireAdminRequestPermission(
        request,
        "finance.read",
      );

    if (!authorization.success) {
      return respond(
        { error: authorization.error },
        authorization.code === "MISSING_SESSION"
          ? 401
          : authorization.status,
      );
    }

    const supabaseAdmin = getSupabaseAdmin();

    const { data, error } = await supabaseAdmin
      .from("fx_rates")
      .select(
        "id, base_currency, target_currency, rate, updated_at, approved, effective_date, source",
      )
      .order("base_currency", { ascending: true })
      .order("target_currency", { ascending: true });

    if (error) {
      console.error("Admin FX read failed:", error);

      return respond(
        { error: "Could not load FX rates." },
        500,
      );
    }

    return respond(data ?? []);
  } catch (error) {
    console.error("Admin FX GET failed:", error);

    return respond(
      { error: "Could not load FX rates." },
      500,
    );
  }
}

export async function POST(request: Request) {
  try {
    const authorization =
      await requireAdminRequestPermission(
        request,
        "finance.manage",
      );

    if (!authorization.success) {
      return respond(
        { error: authorization.error },
        authorization.code === "MISSING_SESSION"
          ? 401
          : authorization.status,
      );
    }

    if (authorization.session.adminRole !== "super_admin") {
      return respond(
        { error: "Super Admin permission required." },
        403,
      );
    }

    let body: Record<string, unknown>;

    try {
      const input = await request.json();

      if (
        !input ||
        typeof input !== "object" ||
        Array.isArray(input)
      ) {
        return respond(
          { error: "Invalid request body." },
          400,
        );
      }

      body = input;
    } catch {
      return respond(
        { error: "Invalid JSON request." },
        400,
      );
    }

    const baseCurrency =
      typeof body.base_currency === "string"
        ? body.base_currency.trim().toUpperCase()
        : "";

    const targetCurrency =
      typeof body.target_currency === "string"
        ? body.target_currency.trim().toUpperCase()
        : "";

    const rate =
      typeof body.rate === "string"
        ? body.rate.trim()
        : "";

    if (
      !/^[A-Z]{3}$/.test(baseCurrency) ||
      !/^[A-Z]{3}$/.test(targetCurrency) ||
      baseCurrency === targetCurrency ||
      rate.length > 80 ||
      !/^\d+(?:\.\d+)?$/.test(rate) ||
      !/[1-9]/.test(rate) ||
      !Number.isFinite(Number(rate)) ||
      Number(rate) <= 0
    ) {
      return respond(
        { error: "Invalid currency pair or exchange rate." },
        400,
      );
    }

    const supabaseAdmin = getSupabaseAdmin();

    const { data, error } = await supabaseAdmin
      .from("fx_rates")
      .insert({
        base_currency: baseCurrency,
        target_currency: targetCurrency,
        rate,
        approved: false,
        effective_date: null,
        source: "MANUAL",
        updated_at: new Date().toISOString(),
      })
      .select(
        "id, base_currency, target_currency, rate, approved, updated_at",
      )
      .single();

    if (error) {
      if (error.code === "23505") {
        return respond(
          {
            error:
              "This currency pair already exists. Existing rates cannot be overwritten through this endpoint.",
          },
          409,
        );
      }

      console.error("Admin FX creation failed:", error);

      return respond(
        { error: "Could not create FX rate." },
        500,
      );
    }

    return respond(
      {
        success: true,
        rate: data,
        message: "FX rate created. Approval required.",
      },
      201,
    );
  } catch (error) {
    console.error("Admin FX POST failed:", error);

    return respond(
      { error: "Could not create FX rate." },
      500,
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const authorization =
      await requireAdminRequestPermission(
        request,
        "finance.manage",
      );

    if (!authorization.success) {
      return respond(
        { error: authorization.error },
        authorization.code === "MISSING_SESSION"
          ? 401
          : authorization.status,
      );
    }

    if (authorization.session.adminRole !== "super_admin") {
      return respond(
        { error: "Super Admin permission required." },
        403,
      );
    }

    return respond(
      {
        error:
          "FX rate deletion is disabled pending historical financial reference verification.",
      },
      409,
    );
  } catch (error) {
    console.error("Admin FX DELETE failed:", error);

    return respond(
      { error: "FX rate deletion unavailable." },
      500,
    );
  }
}
