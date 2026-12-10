export const MEDIA_DURATION_CAP_SEC = 30 * 60; // video/audio: 30 minutes
// Text/subtitles cap, "equivalent length" to the 30-minute media cap. Sensible
// default: 30 min of speech is ~4,500 words, so 12,000 gives generous headroom for dense
// written transcripts while bounding in-browser index build + the 0.6B model's context.
// Provisional pending a formal benchmark; null would disable the cap.
export const TEXT_LENGTH_CAP_WORDS: number | null = 12000;
export const RETRIEVAL_TOP_K = 8;
export const MAX_CITED_IDS = 3;
