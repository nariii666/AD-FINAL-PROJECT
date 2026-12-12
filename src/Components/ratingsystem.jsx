export default function RatingSystem({ value, interactive = false, onChange, label = "rating" }) {
  const numericValue = Number(value);
  const rating = Number.isFinite(numericValue)
    ? Math.max(0, Math.min(5, numericValue))
    : 0;
  const canChange = interactive && typeof onChange === "function";

  function handleKeyDown(event, star) {
    if (!canChange) return;
    let nextRating = star;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      nextRating = Math.min(5, star + 1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      nextRating = Math.max(1, star - 1);
    } else {
      return;
    }
    event.preventDefault();
    onChange(nextRating);
    event.currentTarget.parentElement
      ?.querySelector(`[data-rating="${nextRating}"]`)
      ?.focus();
  }

  return (
    <span
      className={`profile-stars${canChange ? " is-interactive" : ""}`}
      role={canChange ? "radiogroup" : "img"}
      aria-label={`${rating} out of 5 ${label}`}
    >
      {[1, 2, 3, 4, 5].map((star) =>
        canChange ? (
          <button
            aria-label={`${star} star${star === 1 ? "" : "s"}`}
            aria-checked={rating === star}
            className={star <= rating ? "star is-filled" : "star"}
            data-rating={star}
            key={star}
            onClick={() => onChange(star)}
            onKeyDown={(event) => handleKeyDown(event, star)}
            role="radio"
            type="button"
            tabIndex={rating === star || (rating === 0 && star === 1) ? 0 : -1}
          >
            <span aria-hidden="true">★</span>
          </button>
        ) : (
          <span className={star <= Math.round(rating) ? "star is-filled" : "star"} key={star} aria-hidden="true">★</span>
        ),
      )}
    </span>
  );
}