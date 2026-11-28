"use client";

import { FeedbackSection } from "@/components/admin/feedback-section";

/** The owner's second page, "Góp ý": what people wrote with "Feedback Nexus" (the people and the Gmail/Spotify switches are on "Người dùng"). */
export function FeedbackPage() {
  return (
    <div className="nx-scroll flex min-h-0 flex-col overflow-y-auto">
      <div className="glass flex flex-col">
        <FeedbackSection />
      </div>
    </div>
  );
}
