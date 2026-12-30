import styles from "./class-ratings.module.css";

export function Star({ filled }: { filled: boolean }) {
  return (
    <svg aria-hidden="true" className={filled ? `${styles.star} ${styles.filled}` : styles.star} viewBox="0 0 24 24">
      <path d="m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z" />
    </svg>
  );
}

export function Stars({ value }: { value: number }) {
  return (
    <span className={styles.stars}>
      <span className="visually-hidden">{value} of 5 stars</span>
      {[1, 2, 3, 4, 5].map((star) => <Star filled={star <= value} key={star} />)}
    </span>
  );
}
