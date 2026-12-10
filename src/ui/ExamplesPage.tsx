export type ExampleItemKind = "text" | "audio" | "video";

export interface GalleryItem {
  id: string;
  kind: ExampleItemKind;
  title: string;
  blurb: string;
}

export interface ExamplesPageProps {
  items: readonly GalleryItem[];
  onPick: (item: GalleryItem) => void;
  onBack: () => void;
}

const KIND_LABEL: Record<ExampleItemKind, string> = {
  text: "Text",
  audio: "Audio",
  video: "Video",
};

export function ExamplesPage({ items, onPick, onBack }: ExamplesPageProps) {
  return (
    <section className="examples-page">
      <button type="button" className="back" onClick={onBack}>
        ← Back
      </button>
      <h1>Examples</h1>
      <p className="lede">
        Three ready-made recordings. Ask a question; every answer comes with exact evidence —
        highlighted text, a replayed audio line, or a video clip.
      </p>
      <ul className="gallery">
        {items.map((item) => (
          <li key={item.id}>
            <button type="button" className="example-card" onClick={() => onPick(item)}>
              <span className={`badge badge-${item.kind}`}>{KIND_LABEL[item.kind]}</span>
              <span className="example-title">{item.title}</span>
              <span className="example-blurb">{item.blurb}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
