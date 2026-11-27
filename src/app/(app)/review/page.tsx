import { Suspense } from "react";
import { ReviewPage } from "@/components/review/review-page";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata("review");

export default function Page() {
  return (
    // ReviewPage reads ?range= and ?at= (useSearchParams), which needs a Suspense boundary.
    <Suspense>
      <ReviewPage />
    </Suspense>
  );
}
