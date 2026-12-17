import {
  acceptTextSuggestion,
  buildWordIndex,
  getTextSuggestion,
} from "./textSuggestions";

const canvas = buildWordIndex([
  "PostgreSQL",
  "Payment Gateway",
  "Postmark Mailer",
  "Payment retries",
]);

describe("textSuggestions", () => {
  it("completes the word the caret ends from the canvas' words", () => {
    expect(getTextSuggestion("Gate", 4, canvas)).toEqual({
      start: 0,
      prefix: "Gate",
      word: "Gateway",
      suffix: "way",
    });
  });

  it("prefers the most frequent word, then the shortest", () => {
    // "Payment" is on the canvas twice
    expect(getTextSuggestion("Pa", 2, canvas)?.word).toBe("Payment");
    // "Postmark" and "PostgreSQL" once each: the shorter wins
    expect(getTextSuggestion("Pos", 3, canvas)?.word).toBe("Postmark");
    expect(getTextSuggestion("Postg", 5, canvas)?.word).toBe("PostgreSQL");
  });

  it("matches regardless of case, and accepting uses the canvas' spelling", () => {
    const suggestion = getTextSuggestion("the postg", 9, canvas)!;
    expect(suggestion.word).toBe("PostgreSQL");
    expect(acceptTextSuggestion("the postg", suggestion)).toEqual({
      text: "the PostgreSQL",
      caret: 14,
    });
  });

  it("needs two characters typed, and a longer word to complete to", () => {
    expect(getTextSuggestion("P", 1, canvas)).toBe(null);
    expect(getTextSuggestion("Gateway", 7, canvas)).toBe(null);
    // too short to be worth suggesting
    expect(getTextSuggestion("ap", 2, buildWordIndex(["API app"]))).toBe(null);
  });

  it("only suggests at the end of a line", () => {
    expect(getTextSuggestion("Gate now", 4, canvas)).toBe(null);
    expect(getTextSuggestion("Gate\nnow", 4, canvas)?.word).toBe("Gateway");
    // after a space: no word being typed
    expect(getTextSuggestion("Gate ", 5, canvas)).toBe(null);
  });

  it("uses the edited text's other words, but not the one being typed", () => {
    const empty = buildWordIndex([]);
    expect(getTextSuggestion("Kubernetes\nKu", 13, empty)?.word).toBe(
      "Kubernetes",
    );
    expect(getTextSuggestion("Kubern", 6, empty)).toBe(null);
  });

  it("suggests nothing on an empty canvas", () => {
    expect(getTextSuggestion("Hello", 5, buildWordIndex([]))).toBe(null);
  });

  it("works with words in any script", () => {
    const words = buildWordIndex(["Überweisung", "ฐานข้อมูล"]);
    expect(getTextSuggestion("Übe", 3, words)?.suffix).toBe("rweisung");
    expect(getTextSuggestion("ฐาน", 3, words)?.word).toBe("ฐานข้อมูล");
  });
});
