const USER_RATING_PREFIX = 'os_user_star_';
const REVIEWS_PREFIX = 'os_reviews_';

export function readProductReviews(productId) {
  if (!productId || typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${REVIEWS_PREFIX}${productId}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function readUserQuickStar(productId) {
  if (!productId || typeof window === 'undefined') return 0;
  try {
    const val = Number(window.localStorage.getItem(`${USER_RATING_PREFIX}${productId}`) || 0);
    return val >= 1 && val <= 5 ? val : 0;
  } catch {
    return 0;
  }
}

export function getProductRatingSummary(productId) {
  const reviews = readProductReviews(productId);
  const userRating = readUserQuickStar(productId);
  if (reviews.length === 0) {
    return { avgRating: 0, count: 0, userRating };
  }
  const sum = reviews.reduce((acc, r) => acc + Number(r.rating || 5), 0);
  return {
    avgRating: Number((sum / reviews.length).toFixed(1)),
    count: reviews.length,
    userRating,
  };
}

export function saveQuickStarRating(productId, stars) {
  const rating = Math.max(1, Math.min(5, Math.round(Number(stars) || 0)));
  if (!productId || !rating || typeof window === 'undefined') {
    return getProductRatingSummary(productId);
  }

  const existing = readProductReviews(productId);
  const filtered = existing.filter((r) => r.source !== 'quick-star');
  const next = [
    {
      id: `quick-star-${productId}`,
      author: 'Boutique Shopper',
      rating,
      comment: `Rated ${rating}/5 from the main storefront.`,
      createdAt: new Date().toLocaleDateString('en-IN'),
      source: 'quick-star',
    },
    ...filtered,
  ];

  try {
    window.localStorage.setItem(`${REVIEWS_PREFIX}${productId}`, JSON.stringify(next));
    window.localStorage.setItem(`${USER_RATING_PREFIX}${productId}`, String(rating));
  } catch {
    // Ignore storage quota errors
  }

  return getProductRatingSummary(productId);
}
