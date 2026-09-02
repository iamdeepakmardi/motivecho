import { NextResponse } from "next/server";
import { z } from "zod";
import { Resend } from "resend";
import { enforceRateLimit } from "@/lib/security/rate-limiter";
import { getFromEmail } from "@/lib/services/email/resend";

const contactSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email address"),
  company: z.string().optional(),
  message: z.string().min(10, "Message must be at least 10 characters"),
});

function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (
    !apiKey ||
    apiKey.startsWith("re_123456") ||
    apiKey.includes("your-resend") ||
    apiKey.length < 20
  ) {
    return null;
  }
  try {
    return new Resend(apiKey);
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    // Rate limit: 5 contact submissions per 10 minutes per IP
    const rl = enforceRateLimit(request, {
      limit: 5,
      windowMs: 10 * 60 * 1000,
      keyPrefix: "contact_form",
    });

    if (rl.limited && rl.response) {
      return rl.response;
    }

    const body = await request.json().catch(() => ({}));
    const parseResult = contactSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parseResult.error.issues[0]?.message ||
            "Invalid contact form input",
        },
        { status: 400 },
      );
    }

    const { name, email, company, message } = parseResult.data;
    const recipientEmail =
      process.env.CONTACT_EMAIL ||
      process.env.ALERT_EMAIL ||
      "team@competitorradar.io";
    const fromEmail = getFromEmail();

    const resend = getResendClient();

    if (resend) {
      try {
        await resend.emails.send({
          from: fromEmail,
          to: recipientEmail,
          replyTo: email,
          subject: `💬 Inbound Contact: ${name} (${company || "Individual"})`,
          html: `
            <div style="font-family: sans-serif; padding: 20px; color: #111;">
              <h2>New Contact Form Inquiry</h2>
              <p><strong>From:</strong> ${name} &lt;${email}&gt;</p>
              ${company ? `<p><strong>Company:</strong> ${company}</p>` : ""}
              <div style="margin-top: 16px; padding: 16px; background: #f4f4f5; border-radius: 8px;">
                <p style="white-space: pre-wrap; margin: 0;">${message}</p>
              </div>
            </div>
          `,
        });
      } catch (emailErr) {
        console.warn("Failed to deliver contact email via Resend:", emailErr);
      }
    } else {
      console.log(
        `[Contact Form Submission] From: ${name} <${email}> | Message: ${message}`,
      );
    }

    return NextResponse.json({
      success: true,
      message:
        "Thank you for reaching out! Our team will get back to you shortly.",
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to process message";
    console.error("POST /api/contact error:", error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
