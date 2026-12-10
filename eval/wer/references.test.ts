import { describe, expect, it } from "vitest";
import { between, htmlToText, stripCueSpeaker, stripMoncloaLabels, subtitleCues } from "./references";

describe("subtitleCues", () => {
  it("reads SRT with BOM and CRLF, joining multi-line cues", () => {
    const srt = "\uFEFF1\r\n00:00:01,000 --> 00:00:02,000\r\nHello\r\nthere\r\n\r\n2\r\n00:00:02,000 --> 00:00:03,000\r\nBye\r\n";
    expect(subtitleCues(srt)).toEqual(["Hello there", "Bye"]);
  });
  it("reads WebVTT", () => {
    expect(subtitleCues("WEBVTT\n\n00:00.000 --> 00:01.000\nHi\n")).toEqual(["Hi"]);
  });
});

describe("stripCueSpeaker", () => {
  it("drops speaker labels and dialogue dashes", () => {
    expect(stripCueSpeaker("Bill Nye: Thank you, sir.")).toBe("Thank you, sir.");
    expect(stripCueSpeaker("The President: All right")).toBe("All right");
    expect(stripCueSpeaker("-Lo dejamos aquí")).toBe("Lo dejamos aquí");
    expect(stripCueSpeaker("climate change, science")).toBe("climate change, science");
  });
});

describe("htmlToText / between / stripMoncloaLabels", () => {
  it("extracts the transcript body without turn labels", () => {
    const html =
      "<script>x</script><p>Header</p><p>Portavoz, Ana. ¿Qu&eacute; tal? Hola &amp; adi&#243;s.</p>" +
      "<p>Juan P&Eacute;REZ (EFE).- Una pregunta.</p><p>Portavoz.- Respuesta.</p><p>(Transcripción editada)</p>";
    const body = stripMoncloaLabels(between(htmlToText(html), "Ana.", "(Transcripción editada"));
    expect(body.replace(/\s+/g, " ").trim()).toBe("¿Qué tal? Hola & adiós. Una pregunta. Respuesta.");
  });
});
