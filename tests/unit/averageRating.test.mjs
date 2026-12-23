// Running star average of a product (computeNextAverageRating, buildReviewProductWrite).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildReviewProductWrite, computeNextAverageRating } from '../../src/services/payloads.js';

// Feeds the ratings one by one through the client builder, exactly like
// consecutive addReview transactions that read the stored product each time.
const replay = (ratings, start = { reviewCount: 0, averageRating: 0 }) => {
  let stored = { ...start };

  ratings.forEach((rating, index) => {
    const write = buildReviewProductWrite({
      // No product document before the very first review.
      existingData: stored.reviewCount === 0 ? null : stored,
      review: { productId: '4006040000013', productName: 'Test', rating },
      reviewId: `r${index}`,
      parsedPrice: null,
      createdAt: 'ts',
    });
    stored = { reviewCount: write.payload.reviewCount, averageRating: write.payload.averageRating };
  });

  return stored;
};

describe('R5 running average', () => {
  it('stays on the true mean over a long run (60x 1 star, then 200x 5 stars)', () => {
    const ratings = [...Array(60).fill(1), ...Array(200).fill(5)];
    const trueMean = ratings.reduce((sum, value) => sum + value, 0) / ratings.length;
    const stored = replay(ratings);

    assert.equal(stored.reviewCount, 260);
    assert.ok(Math.abs(stored.averageRating - trueMean) < 0.01, `stored ${stored.averageRating}, true ${trueMean}`);
    assert.equal(stored.averageRating.toFixed(1), '4.1');
  });

  it('one more review still moves the average after many reviews', () => {
    const stored = replay(Array(150).fill(1));
    const next = computeNextAverageRating(stored.averageRating, stored.reviewCount, 5);

    assert.ok(next > stored.averageRating);
  });

  it('continues from an already rounded legacy value (4.1 at 37 reviews plus a 2)', () => {
    const write = buildReviewProductWrite({
      existingData: { reviewCount: 37, averageRating: 4.1 },
      review: { productId: '4006040000013', productName: 'Test', rating: 2 },
      reviewId: 'r1',
      parsedPrice: null,
      createdAt: 'ts',
    });

    assert.equal(write.payload.reviewCount, 38);
    assert.ok(Math.abs(write.payload.averageRating - ((4.1 * 37 + 2) / 38)) < 1e-12);
    assert.equal(write.payload.averageRating.toFixed(1), '4.0');
  });

  it('stores the value unrounded', () => {
    assert.equal(computeNextAverageRating(4, 2, 5), 13 / 3);
    assert.equal(computeNextAverageRating(0, 0, 3), 3);
  });
});
