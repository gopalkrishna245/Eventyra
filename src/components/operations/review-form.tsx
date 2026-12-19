import { CsrfField } from "@/components/csrf-field";
import { submitReview } from "@/app/operations-actions";
import { buttonClass, inputClass } from "@/app/(identity)/fields";

export function ReviewForm({ eventId, review }: { eventId: string; review?: { rating: number; body: string; version: number; status: string; reason: string | null } | null }) {
  return <form action={submitReview} className="grid gap-3"><CsrfField />
    <input type="hidden" name="id" value={eventId} />
    {review && <input type="hidden" name="version" value={review.version} />}
    {review && <p className="text-sm text-muted-foreground">Review {review.status.toLowerCase()}{review.reason ? " · " + review.reason : ""}</p>}
    <label className="grid gap-1.5 text-sm font-medium">Rating<select className={inputClass} name="rating" defaultValue={review?.rating ?? "5"}>
      {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} of 5</option>)}
    </select></label>
    <label className="grid gap-2 text-sm font-medium">Your review<textarea className={inputClass} name="body" rows={3} minLength={10} maxLength={1000}
      required defaultValue={review?.body} /></label>
    <button className={buttonClass}>{review ? "Update review" : "Submit review"}</button>
    <p className="text-xs text-muted-foreground">Reviews are moderated before appearing publicly.</p>
  </form>;
}
