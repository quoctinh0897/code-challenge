import { sum_to_n_a, sum_to_n_b, sum_to_n_c } from "./sum_to_n";

const implementations: [string, (n: number) => number][] = [
  ["sum_to_n_a (formula)", sum_to_n_a],
  ["sum_to_n_b (iterative)", sum_to_n_b],
  ["sum_to_n_c (recursive)", sum_to_n_c],
];

describe.each(implementations)("%s", (_name, fn) => {
  describe("basic cases", () => {
    it("returns 1 for n=1", () => {
      expect(fn(1)).toBe(1);
    });

    it("returns 3 for n=2", () => {
      expect(fn(2)).toBe(3);
    });

    it("returns 6 for n=3", () => {
      expect(fn(3)).toBe(6);
    });

    it("returns 15 for n=5", () => {
      expect(fn(5)).toBe(15);
    });

    it("returns 5050 for n=100", () => {
      expect(fn(100)).toBe(5050);
    });
  });

  describe("edge cases", () => {
    it("returns 0 for n=0", () => {
      expect(fn(0)).toBe(0);
    });

    it("returns 0 for negative n", () => {
      expect(fn(-1)).toBe(0);
      expect(fn(-100)).toBe(0);
    });
  });

  describe("larger values", () => {
    it("returns correct result for n=10", () => {
      expect(fn(10)).toBe(55);
    });

    it("returns correct result for n=50", () => {
      expect(fn(50)).toBe(1275);
    });
  });
});
