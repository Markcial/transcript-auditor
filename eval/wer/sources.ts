// Whisper WER items: source, licence and attribution for every file. Nothing listed
// here is committed: media and reference transcripts are fetched from these URLs at run time.

export interface WerReference {
  url: string;
  kind: "srt" | "moncloa-html";
  what: string;
  licence: string;
  /** Verbatim transcripts give a true WER; edited ones make WER an upper bound. */
  verbatim: boolean;
  /** moncloa-html only: body markers. */
  start?: string;
  end?: string;
}

export interface WerItem {
  id: string;
  /** Hypothesis run files are <runPrefix>-*.json (written by eval/whisper/transcribe.ts). */
  runPrefix: string;
  title: string;
  lang: "en" | "es";
  date: string;
  media: { url: string; pageUrl: string; licence: string; attribution: string; howFetched: string };
  reference: WerReference;
  /** A second reference, reported separately, never mixed into the main figure. */
  secondary?: WerReference;
}

export const WER_ITEMS: WerItem[] = [
  {
    id: "en-obama-nye-everglades",
    runPrefix: "obama",
    title: "President Obama & Bill Nye Talk Earth Day in the Everglades",
    lang: "en",
    date: "2015-04-24",
    media: {
      url: "https://upload.wikimedia.org/wikipedia/commons/1/14/President_Obama_%26_Bill_Nye_Talk_Earth_Day_in_the_Everglades.webm",
      pageUrl: "https://commons.wikimedia.org/wiki/File:President_Obama_%26_Bill_Nye_Talk_Earth_Day_in_the_Everglades.webm",
      licence: "Public domain (PD-USGov-POTUS, per the Commons file page)",
      attribution: "The Obama White House, via Wikimedia Commons",
      howFetched: "Whole file (6:16) downloaded; audio decoded by ffmpeg.",
    },
    reference: {
      url: "https://commons.wikimedia.org/w/index.php?title=TimedText:President_Obama_%26_Bill_Nye_Talk_Earth_Day_in_the_Everglades.webm.en.srt&action=raw",
      kind: "srt",
      what: "Commons TimedText English subtitles with speaker labels (imported 2017-01-24, single revision). Speaker labels are stripped.",
      licence: "Commons TimedText page (Wikimedia text licence, CC BY-SA); not committed",
      verbatim: true,
    },
  },
  {
    id: "es-moncloa-cmin-2026-12-01",
    runPrefix: "cmin",
    title: "Rueda de prensa tras el Consejo de Ministros, 1 de diciembre de 2026",
    lang: "es",
    date: "2026-12-01",
    media: {
      url: "https://smultimedia.lamoncloa.gob.es/presidencia/smil/videos/smil:20261201-CMIN.smil/playlist.m3u8",
      pageUrl: "https://www.lamoncloa.gob.es/consejodeministros/ruedas/Paginas/2026/20261201-transcripcion-rueda-de-prensa-ministros.aspx",
      licence: "La Moncloa legal notice: reproduction, modification and distribution authorised, except third-party IP",
      attribution: "Origen de los datos: sitio web de lamoncloa.gob.es. Ministerio de la Presidencia. Fecha: 1 de diciembre de 2026.",
      howFetched: "Audio only, whole stream (17:29), 480p HLS variant, ffmpeg -vn -ac 1 -ar 16000.",
    },
    reference: {
      url: "https://www.lamoncloa.gob.es/consejodeministros/ruedas/Paginas/2026/20261201-transcripcion-rueda-de-prensa-ministros.aspx",
      kind: "moncloa-html",
      what: "Official transcript, marked \"Transcripción editada por la Secretaría de Estado de Comunicación\". Turn labels stripped.",
      licence: "La Moncloa legal notice (as above); not committed (it names journalists)",
      verbatim: false,
      start: "Elma Saiz.",
      end: "(Transcripción editada",
    },
    secondary: {
      url: "https://www.lamoncloa.gob.es/multimedia/videos/consejoministros/Documents/2026/20261201-CMIN.vtt",
      kind: "srt",
      what: "Official subtitle file published with the video (SRT syntax despite the .vtt name). How it was produced is not stated.",
      licence: "La Moncloa legal notice (as above); not committed",
      verbatim: false,
    },
  },
];
