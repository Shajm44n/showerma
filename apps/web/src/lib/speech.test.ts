import { describe, expect, it } from "vitest";
import { sentenceChunks, speakableText, voiceScore } from "./speech";

describe("voice choice", () => {
  it("prefers natural Indian voices and pushes robotic ones down", () => {
    const voices = [
      { name: "eSpeak English", lang: "en-IN" },
      { name: "Google UK English Male", lang: "en-GB" },
      { name: "Google English (India)", lang: "en-IN" },
      { name: "Microsoft Neerja Online (Natural) - English (India)", lang: "en-IN" },
      { name: "Microsoft Sobhana Online (Natural) - Malayalam (India)", lang: "ml-IN" },
    ];
    const best = (lang: "en" | "ml") => [...voices].sort((a, b) => voiceScore(b, lang) - voiceScore(a, lang))[0]!.name;
    expect(best("en")).toMatch(/Neerja/);
    expect(best("ml")).toMatch(/Sobhana/);
    expect(voiceScore(voices[0]!, "en")).toBeLessThan(voiceScore(voices[1]!, "en"));
  });

  it("cleans and chunks text for natural reading", () => {
    expect(speakableText("**Try** puttu 🍛 https://x.y now")).toBe("Try puttu now");
    const chunks = sentenceChunks("One. Two! " + "Long sentence here. ".repeat(20), 80);
    expect(chunks.every((c) => c.length <= 100)).toBe(true);
    expect(chunks.join(" ")).toContain("One. Two!");
  });
});
