import { NextRequest, NextResponse } from "next/server";
import { checkApiRateLimit, getClientIp } from "@/lib/security";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const allowed = await checkApiRateLimit(`feedback:${ip}`, 5, 300);
    if (!allowed) {
      return NextResponse.json({ success: false, error: "Too many submissions. Please wait." }, { status: 429 });
    }

    const { feedbackType, message, contact, context } = await req.json();

    if (typeof message !== "string" || !message.trim()) {
      return NextResponse.json({ success: false, error: "Message is required" }, { status: 400 });
    }

    const safeMessage = message.trim().slice(0, 1000);
    const safeContact = typeof contact === "string" ? contact.trim().slice(0, 120) : "";
    const safeContext = typeof context === "string" ? context.trim().slice(0, 120) : "";

    const webhookUrl = process.env.DISCORD_FEEDBACK_WEBHOOK;

    if (!webhookUrl) {
      console.warn("Discord Webhook URL is missing in environment variables.");
      return NextResponse.json({ success: true, localOnly: true });
    }

    // Format the rich embed message for Discord (suppress @everyone/@here mentions)
    const discordPayload = {
      username: "MyAniWatchOrder Feedback Bot",
      avatar_url: "https://aniwatchorder.cc/apple-icon.png",
      allowed_mentions: { parse: [] },
      embeds: [
        {
          title: `🎯 New ${feedbackType === "bug" ? "Bug Report" : "Feature Suggestion"}`,
          color: feedbackType === "bug" ? 15158332 : 10181046, // Red for bugs, purple for suggestions
          fields: [
            {
              name: "Message",
              value: safeMessage,
            },
            {
              name: "User Contact (Optional)",
              value: safeContact || "Anonymous",
              inline: true,
            },
            {
              name: "Context / Anime Name",
              value: safeContext || "General Site Feedback",
              inline: true,
            },
          ],
          timestamp: new Date().toISOString(),
          footer: {
            text: "MyAniWatchOrder User Report Engine",
          },
        },
      ],
    };

    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify(discordPayload),
    });

    if (!response.ok) {
      throw new Error(`Discord Webhook failed: ${response.statusText}`);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Feedback submission failed:", error);
    return NextResponse.json(
      { success: false, error: "Failed to send feedback" },
      { status: 500 }
    );
  }
}
