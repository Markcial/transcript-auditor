export interface AboutPageProps {
  onBack: () => void;
}

const PIPELINE = [
  ["Normalize", "Your text, subtitles or transcribed audio become numbered segments, each kept verbatim."],
  ["Index", "A hybrid local index (keyword BM25 + multilingual embeddings) is built in your browser and cached in IndexedDB."],
  ["Retrieve", "Your question pulls the 8 most relevant segments — no model has to read the whole transcript."],
  ["Answer", "A small language model picks the supporting segment IDs and writes one short sentence."],
  ["Verify", "A deterministic check confirms the cited IDs were retrieved and that every number, date and name in the sentence appears in them."],
  ["Show", "The exact fragments are highlighted in the text, or the player seeks to the clip — or it says “not stated”."],
] as const;

const MODELS = [
  ["Embeddings", "granite-embedding-97m (uint8)", "~98 MB"],
  ["Answers", "Qwen3-0.6B (q4)", "~355 MB"],
  ["Transcription", "whisper-base", "~92 MB"],
] as const;

export function AboutPage({ onBack }: AboutPageProps) {
  return (
    <article className="about">
      <button type="button" className="back" onClick={onBack}>
        ← Back
      </button>
      <h1>How it works</h1>
      <p className="lede">
        Transcript auditor answers questions about your content and shows the exact evidence for
        every answer — or says it isn’t there. It runs entirely on your device.
      </p>

      <section>
        <h2>It runs entirely on your device</h2>
        <p>
          There is no server. The models download once from Hugging Face (about 0.5&nbsp;GB the
          first time), then your browser caches them and reuses them offline. They run locally on
          your GPU where available (WebGPU), falling back to WASM on the CPU. The only network
          requests fetch static files — the model weights from Hugging Face, the WASM runtime from
          jsDelivr and, if you play an example, its media from the publisher. Your transcript,
          audio and questions never leave the page. That is also why the first run shows a download and an indexing step: the work that a
          normal app would do on a server happens here, on your machine.
        </p>
      </section>

      <section>
        <h2>Exact evidence, or “not stated”</h2>
        <p>
          Every answer is one short sentence plus up to three fragments quoted <em>verbatim</em> from
          the content. The fragments are not written by the model — they are the stored segments,
          fetched by ID, so a citation can never point at text that isn’t really there. A verifier
          then checks the sentence against those segments. If it doesn’t hold up, you see only the
          valid fragments with a warning, or “not stated” (“no consta”). The app prefers saying
          nothing to inventing something.
        </p>
      </section>

      <section>
        <h2>The pipeline</h2>
        <ol className="steps">
          {PIPELINE.map(([name, desc]) => (
            <li key={name}>
              <span className="step-name">{name}</span>
              <span className="step-desc">{desc}</span>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2>The models</h2>
        <table className="models">
          <tbody>
            {MODELS.map(([role, model, size]) => (
              <tr key={role}>
                <th scope="row">{role}</th>
                <td>{model}</td>
                <td className="size">{size}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2>What it won’t do</h2>
        <ul className="limits">
          <li>The answer sentence is written by a 0.6B model; the verifier checks its numbers, dates and names, not its meaning.</li>
          <li>Transcription can mis-hear words — quotes are exact to the transcript, not to the audio.</li>
          <li>Speakers come from subtitle tags only; audio and video are shown as “unknown speaker”, never guessed.</li>
          <li>English and Spanish only.</li>
        </ul>
      </section>
    </article>
  );
}
