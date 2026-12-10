import { useState } from "react";
import type { Media } from "./app-types";
import { TEXT_LENGTH_CAP_WORDS } from "./config/limits";
import type { ContentDoc } from "./domain/types";
import type { MediaKind } from "./input/media-gate";
import type { Progress } from "./media/transcriber";
import type { SpokenLanguage } from "./media/whisper-options";
import { normalize, type NormalizerInput } from "./normalize";
import type { AnswerProvider, RetrieveFn } from "./qa/ask";
import { onDownloadProgress } from "./workers/progress-bus";
import { AboutPage } from "./ui/AboutPage";
import { EntryPage } from "./ui/EntryPage";
import { ExamplesPage, type GalleryItem } from "./ui/ExamplesPage";
import { Interrogation } from "./ui/Interrogation";
import { Processing } from "./ui/Processing";
import type { Phase } from "./ui/state";

export interface Providers {
  retrieve: RetrieveFn;
  llm: AnswerProvider;
}

export type { Media };

export interface MediaExampleOption {
  id: string;
  kind: "audio" | "video";
  label: string;
  blurb: string;
}

export interface AppProps {
  /** Builds the retrieval index + answer provider for a doc (model layer). */
  prepare?: (doc: ContentDoc) => Promise<Providers>;
  /** Loads the bundled synthetic text example. */
  loadExample?: () => Promise<ContentDoc>;
  /** Public media examples for the gallery (real streamed media + credit). */
  mediaExamples?: readonly MediaExampleOption[];
  /** Loads a media example: preprocessed transcript + remote media. */
  loadMediaExample?: (id: string) => Promise<{ doc: ContentDoc; media: Media }>;
  /** Transcribes an uploaded audio/video file to a timed doc. */
  transcribe?: (
    file: Blob,
    kind: MediaKind,
    docId: string,
    onProgress?: (p: Progress) => void,
    language?: SpokenLanguage,
  ) => Promise<ContentDoc>;
}

// Used until the model layer is wired: nothing is retrievable => "not stated".
const noModels: Providers = {
  retrieve: async () => [],
  llm: { answer: async () => ({ raw: "", parsed: null }) },
};

interface Loaded {
  doc: ContentDoc;
  media?: Media;
}

const TEXT_EXAMPLE: GalleryItem = {
  id: "text",
  kind: "text",
  title: "Job interview transcript",
  blurb: "A short pasted transcript. Answers highlight and scroll to the exact lines.",
};

export default function App({
  prepare,
  loadExample,
  mediaExamples,
  loadMediaExample,
  transcribe,
}: AppProps = {}) {
  const [phase, setPhase] = useState<Phase>("entry");
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [download, setDownload] = useState<{ label: string; fraction: number } | null>(null);
  const [session, setSession] = useState<{ doc: ContentDoc; providers: Providers; media?: Media } | null>(null);

  const gallery: GalleryItem[] = [
    ...(loadExample ? [TEXT_EXAMPLE] : []),
    ...(mediaExamples ?? []).map((m) => ({
      id: m.id,
      kind: m.kind,
      title: m.label,
      blurb: m.blurb,
    })),
  ];

  async function start(load: () => Loaded | Promise<Loaded>) {
    setError(null);
    setProgress(null);
    setDownload(null);
    setPhase("processing");
    onDownloadProgress((label, fraction) => setDownload({ label, fraction }));
    try {
      const { doc, media } = await load();
      const providers = prepare ? await prepare(doc) : noModels;
      setSession({ doc, providers, ...(media ? { media } : {}) });
      setPhase("interrogation");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setPhase("entry");
    } finally {
      onDownloadProgress(null);
    }
  }

  const onSubmit = (input: NormalizerInput) => void start(() => ({ doc: normalize(input, "user-doc") }));

  const onMedia = (file: File, kind: MediaKind, language: SpokenLanguage) =>
    void start(async () => {
      if (!transcribe) throw new Error("Audio and video are not available yet.");
      const src = URL.createObjectURL(file);
      const doc = await transcribe(file, kind, "user-doc", setProgress, language);
      return { doc, media: { src, kind } };
    });

  const onPickExample = (item: GalleryItem) =>
    void start(async () => {
      if (item.kind === "text") {
        if (!loadExample) throw new Error("The example is not available yet.");
        return { doc: await loadExample() };
      }
      if (!loadMediaExample) throw new Error("The example is not available yet.");
      return loadMediaExample(item.id);
    });

  const goHome = () => {
    setSession(null);
    setError(null);
    setPhase("entry");
  };

  const MODEL_HINT =
    "First visit downloads the models (~0.5 GB) to your device, then caches them for next time. Nothing is uploaded.";
  // While a model downloads, show its progress; once it finishes, the long in-browser indexing
  // has no per-step progress, so switch to an indeterminate bar instead of a stuck 100%.
  const proc: { label: string; fraction: number | null; hint?: string } =
    download !== null && download.fraction < 1
      ? {
          label: download.label,
          fraction: download.fraction,
          ...(download.label.startsWith("Downloading") ? { hint: MODEL_HINT } : {}),
        }
      : download !== null
        ? { label: "Indexing locally…", fraction: null }
        : progress !== null
          ? {
              label:
                progress.stage === "transcribe"
                  ? "Transcribing locally…"
                  : progress.stage === "decode"
                    ? "Decoding audio…"
                    : "Indexing locally…",
              fraction: progress.fraction,
            }
          : { label: "Preparing locally…", fraction: null };

  return (
    <div className="shell">
      <header className="app-bar">
        <button type="button" className="brand" onClick={goHome}>
          Transcript auditor
        </button>
        <nav className="app-nav">
          {gallery.length > 0 && phase !== "examples" && (
            <button type="button" className="link" onClick={() => setPhase("examples")}>
              Examples
            </button>
          )}
          {phase !== "about" && (
            <button type="button" className="link" onClick={() => setPhase("about")}>
              How it works
            </button>
          )}
          {phase === "interrogation" && (
            <button type="button" className="link" onClick={goHome}>
              New
            </button>
          )}
        </nav>
      </header>
      <main>
        {phase === "entry" && (
          <div className="view view-center">
            {error !== null && <p role="alert">{error}</p>}
            <EntryPage
              onSubmit={onSubmit}
              onMedia={onMedia}
              cap={TEXT_LENGTH_CAP_WORDS}
              {...(gallery.length > 0 ? { onShowExamples: () => setPhase("examples") } : {})}
            />
          </div>
        )}
        {phase === "examples" && (
          <div className="view view-scroll">
            <ExamplesPage items={gallery} onPick={onPickExample} onBack={() => setPhase("entry")} />
          </div>
        )}
        {phase === "about" && (
          <div className="view view-scroll">
            <AboutPage onBack={() => setPhase("entry")} />
          </div>
        )}
        {phase === "processing" && (
          <div className="view view-center">
            <Processing label={proc.label} fraction={proc.fraction} {...(proc.hint ? { hint: proc.hint } : {})} />
          </div>
        )}
        {phase === "interrogation" && session !== null && (
          <div className="view view-full">
            <Interrogation
              doc={session.doc}
              retrieve={session.providers.retrieve}
              llm={session.providers.llm}
              {...(session.media ? { media: session.media } : {})}
            />
          </div>
        )}
      </main>
    </div>
  );
}
