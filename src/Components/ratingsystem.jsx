export default function RatingSystem({ value, interactive = false, onChange, label = "rating" }) {
  return (
    <span
      className={`profile-stars${interactive ? " is-interactive" : ""}`}
      role={interactive ? "group" : "img"}
      aria-label={`${value} out of 5 ${label}`}
    >
      {[1, 2, 3, 4, 5].map((star) =>
        interactive ? (
          <button
            aria-label={`${star} star${star === 1 ? "" : "s"}`}
            aria-pressed={value === star}
            className={star <= value ? "star is-filled" : "star"}
            key={star}
            onClick={() => onChange(star)}
            type="button"
          >
            ★
          </button>
        ) : (
          <span className={star <= Math.round(value) ? "star is-filled" : "star"} key={star}>★</span>
        ),
      )}
    </span>
  );
}