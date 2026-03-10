import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export const dynamic = "force-dynamic";

export async function GET(req) {
  const supabase = getSupabase();
  const { searchParams } = new URL(req.url);
  const employeeId = searchParams.get("employee_id");
  const startDate = searchParams.get("start_date");
  const endDate = searchParams.get("end_date");

  let query = supabase
    .from("daily_entries")
    .select("*, employees(name)")
    .order("entry_date", { ascending: true });

  if (employeeId) query = query.eq("employee_id", employeeId);
  if (startDate) query = query.gte("entry_date", startDate);
  if (endDate) query = query.lte("entry_date", endDate);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function POST(req) {
  const supabase = getSupabase();
  const body = await req.json();
  const { employee_id, calls, appointments, swaps, records_updated, entry_date } = body;
  const date = entry_date || new Date().toISOString().split("T")[0];

  const { data, error } = await supabase
    .from("daily_entries")
    .upsert(
      { employee_id, entry_date: date, calls, appointments, swaps, records_updated },
      { onConflict: "employee_id,entry_date" }
    )
    .select();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data[0]);
}
