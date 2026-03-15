/**
 * Three unique implementations of sum_to_n
 * Each function returns the summation from 1 to n: 1 + 2 + 3 + ... + n
 */

/**
 * Implementation A: Mathematical Formula (Gauss's Formula)
 *
 * Uses the closed-form formula: n * (n + 1) / 2
 *
 * Time Complexity: O(1) - constant time, just arithmetic operations
 * Space Complexity: O(1) - no additional memory needed
 *
 * This is the most efficient approach as it computes the result
 * directly without any iteration or recursion.
 */
function sum_to_n_a(n: number): number {
  if (n <= 0) return 0;
  return (n * (n + 1)) / 2;
}

/**
 * Implementation B: Iterative Loop
 *
 * Uses a simple for loop to accumulate the sum.
 *
 * Time Complexity: O(n) - linear time, iterates n times
 * Space Complexity: O(1) - only uses a single accumulator variable
 *
 * Straightforward and readable. Good for small to medium n values.
 * Less efficient than the formula but still practical.
 */
function sum_to_n_b(n: number): number {
  if (n <= 0) return 0;
  let sum = 0;
  for (let i = 1; i <= n; i++) {
    sum += i;
  }
  return sum;
}

/**
 * Implementation C: Recursive Approach
 *
 * Uses recursion where sum(n) = n + sum(n-1) with base case sum(0) = 0
 *
 * Time Complexity: O(n) - makes n recursive calls
 * Space Complexity: O(n) - call stack grows linearly with n
 *
 * Elegant and demonstrates the mathematical definition directly.
 * However, least efficient due to function call overhead and
 * risk of stack overflow for very large n values.
 * Note: JavaScript engines don't guarantee tail-call optimization.
 */
function sum_to_n_c(n: number): number {
  if (n <= 0) return 0;
  return n + sum_to_n_c(n - 1);
}

// Export for testing
export { sum_to_n_a, sum_to_n_b, sum_to_n_c };

// Quick verification
if (require.main === module) {
  const testValue = 5;
  console.log(`sum_to_n_a(${testValue}) =`, sum_to_n_a(testValue)); // Expected: 15
  console.log(`sum_to_n_b(${testValue}) =`, sum_to_n_b(testValue)); // Expected: 15
  console.log(`sum_to_n_c(${testValue}) =`, sum_to_n_c(testValue)); // Expected: 15

  const testValue2 = 100;
  console.log(`sum_to_n_a(${testValue2}) =`, sum_to_n_a(testValue2)); // Expected: 5050
  console.log(`sum_to_n_b(${testValue2}) =`, sum_to_n_b(testValue2)); // Expected: 5050
  console.log(`sum_to_n_c(${testValue2}) =`, sum_to_n_c(testValue2)); // Expected: 5050
}
