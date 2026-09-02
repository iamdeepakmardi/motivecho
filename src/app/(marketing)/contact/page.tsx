"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, Mail, CheckCircle2, MessageSquare, Building2, User } from "lucide-react";

export default function Contact() {
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    company: "",
    message: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.message) {
      toast.error("Please fill in all required fields.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        toast.error("Message could not be sent", {
          description: data.error || "Please try again later.",
        });
        setLoading(false);
        return;
      }

      setSubmitted(true);
      toast.success("Message sent!", {
        description: data.message || "We'll get back to you shortly.",
      });
    } catch {
      toast.error("Network error. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="container max-w-2xl mx-auto py-16 md:py-24 px-4">
      <div className="text-center space-y-3 mb-10">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary mb-2">
          <Mail className="h-3.5 w-3.5" />
          Get In Touch
        </div>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
          Talk with our strategy team
        </h1>
        <p className="text-muted-foreground text-sm max-w-md mx-auto">
          Have questions about automated competitor intelligence, custom crawl schedules, or enterprise integrations?
        </p>
      </div>

      {submitted ? (
        <div className="p-8 bg-card border rounded-xl text-center space-y-4 shadow-sm">
          <div className="h-14 w-14 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center mx-auto">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h2 className="text-xl font-bold tracking-tight">Thank you for reaching out!</h2>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            We&apos;ve received your message and will reply to{" "}
            <strong className="text-foreground">{formData.email}</strong> within 24 hours.
          </p>
          <div className="pt-4">
            <Button
              variant="outline"
              onClick={() => {
                setSubmitted(false);
                setFormData({ name: "", email: "", company: "", message: "" });
              }}
            >
              Send another message
            </Button>
          </div>
        </div>
      ) : (
        <div className="p-6 md:p-8 bg-card border rounded-xl shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name" className="text-xs font-semibold flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5 text-muted-foreground" /> Your Name *
                </Label>
                <Input
                  id="name"
                  placeholder="Jane Doe"
                  required
                  value={formData.name}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, name: e.target.value }))
                  }
                  disabled={loading}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email" className="text-xs font-semibold flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-muted-foreground" /> Work Email *
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="jane@company.com"
                  required
                  value={formData.email}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, email: e.target.value }))
                  }
                  disabled={loading}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="company" className="text-xs font-semibold flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-muted-foreground" /> Company / Workspace
              </Label>
              <Input
                id="company"
                placeholder="Acme Corp"
                value={formData.company}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, company: e.target.value }))
                }
                disabled={loading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="message" className="text-xs font-semibold flex items-center gap-1.5">
                <MessageSquare className="h-3.5 w-3.5 text-muted-foreground" /> How can we help? *
              </Label>
              <textarea
                id="message"
                required
                className="w-full min-h-[120px] p-3 text-sm border rounded-md bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="Tell us about your competitive tracking needs..."
                value={formData.message}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, message: e.target.value }))
                }
                disabled={loading}
              />
            </div>

            <Button type="submit" className="w-full h-11" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Sending inquiry...
                </>
              ) : (
                "Send Message"
              )}
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
