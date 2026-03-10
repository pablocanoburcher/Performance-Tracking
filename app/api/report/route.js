import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

export async function POST(req) {
  try {
    const { employee_id, employee_name, start_date, end_date } = await req.json();

    // Get this employee's data for the week
    const { data: entries } = await supabase
      .from("daily_entries")
      .select("*")
      .eq("employee_id", employee_id)
      .gte("entry_date", start_date)
      .lte("entry_date", end_date)
      .order("entry_date");

    // Get team averages for comparison
    const { data: teamEntries } = await supabase
      .from("daily_entries")
      .select("*")
      .gte("entry_date", start_date)
      .lte("entry_date", end_date);

    if (!entries || entries.length === 0) {
      return NextResponse.json({ error: "No data for this period" }, { status: 400 });
    }

    const totalCalls = entries.reduce((s, e) => s + e.calls, 0);
    const totalAppts = entries.reduce((s, e) => s + e.appointments, 0);
    const totalSwaps = entries.reduce((s, e) => s + e.swaps, 0);
    const totalRecords = entries.reduce((s, e) => s + e.records_updated, 0);
    const days = entries.length;

    // Compute team averages per employee
    const teamByEmployee = {};
    (teamEntries || []).forEach((e) => {
      if (!teamByEmployee[e.employee_id]) teamByEmployee[e.employee_id] = { calls: 0, appts: 0, swaps: 0, records: 0, days: 0 };
      teamByEmployee[e.employee_id].calls += e.calls;
      teamByEmployee[e.employee_id].appts += e.appointments;
      teamByEmployee[e.employee_id].swaps += e.swaps;
      teamByEmployee[e.employee_id].records += e.records_updated;
      teamByEmployee[e.employee_id].days++;
    });
    const employeeCount = Object.keys(teamByEmployee).length || 1;
    const teamAvgCalls = Object.values(teamByEmployee).reduce((s, e) => s + e.calls, 0) / employeeCount;
    const teamAvgAppts = Object.values(teamByEmployee).reduce((s, e) => s + e.appts, 0) / employeeCount;

    const prompt = `You are a performance analyst for an appointment-setting and database-updating company. Generate a brief weekly performance report for ${employee_name}.

DATA FOR THE WEEK (${start_date} to ${end_date}):
- Days worked: ${days}
- Total Calls: ${totalCalls} (avg ${(totalCalls / days).toFixed(1)}/day)
- Total Appointments: ${totalAppts} (avg ${(totalAppts / days).toFixed(1)}/day)
- Total Swaps: ${totalSwaps} (avg ${(totalSwaps / days).toFixed(1)}/day)
- Records Updated: ${totalRecords} (avg ${(totalRecords / days).toFixed(1)}/day)
- Conversion Rate (appointments/calls): ${totalCalls > 0 ? ((totalAppts / totalCalls) * 100).toFixed(1) : 0}%

TEAM AVERAGES FOR COMPARISON:
- Team Avg Calls: ${teamAvgCalls.toFixed(0)}
- Team Avg Appointments: ${teamAvgAppts.toFixed(0)}

Daily breakdown:
${entries.map((e) => `${e.entry_date}: Calls=${e.calls}, Appts=${e.appointments}, Swaps=${e.swaps}, Records=${e.records_updated}`).join("\n")}

Return a JSON object with these fields:
{
  "summary": "2-3 sentence overall summary",
  "strengths": ["strength 1", "strength 2"],
  "growth_areas": ["area 1", "area 2"],
  "insights": ["insight 1", "insight 2"],
  "score": <number 1-10 overall performance score>
}`;

    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1024,
      messages: [{ role: "user", content: prompt }],
    });

    const text = response.content[0].text;
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    const report = JSON.parse(jsonMatch[0]);
    return NextResponse.json(report);
  } catch (err) {
    console.error("Report error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
