import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(req) {
  try {
    const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const { image, mediaType } = await req.json();

    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1024,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: { type: "base64", media_type: mediaType, data: image },
            },
            {
              type: "text",
              text: `Extract the performance metrics from this TallyApp screenshot. Look for these specific numbers:
- Calls (total calls made)
- Appointments (appointments set/booked)
- Swaps (swaps completed)
- Records Updated (database records updated)

Return ONLY a JSON object in this exact format, no other text:
{"calls": <number>, "appointments": <number>, "swaps": <number>, "records_updated": <number>}

If a metric is not visible in the screenshot, use 0. Only return integers.`,
            },
          ],
        },
      ],
    });

    const text = response.content[0].text.trim();
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json({ error: "Could not parse metrics from screenshot" }, { status: 400 });
    }
    const metrics = JSON.parse(jsonMatch[0]);
    return NextResponse.json(metrics);
  } catch (err) {
    console.error("Extract error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
