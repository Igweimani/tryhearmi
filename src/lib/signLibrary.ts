/**
 * Sign Language Library — maps words/phrases to sign identifiers.
 * 
 * MVP uses CSS-animated placeholders. When real sign animation files
 * (e.g. .mp4, .glb) are available, update `SignEntry.src` and the
 * player component accordingly.
 */

export interface SignEntry {
  /** Unique sign identifier */
  id: string;
  /** Display label shown during playback */
  label: string;
  /** Duration in ms to display this sign */
  duration: number;
  /** Optional video/animation source — future use */
  src?: string;
  /** Emoji or icon hint for the placeholder animation */
  emoji: string;
}

// ── Sign dictionary ─────────────────────────────────────────────────────────
// Phrases are checked first (longest match), then individual words.
const PHRASE_SIGNS: Record<string, SignEntry> = {
  "how are you": { id: "how_are_you", label: "How are you?", duration: 1800, emoji: "🤟" },
  "thank you": { id: "thank_you", label: "Thank you", duration: 1400, emoji: "🙏" },
  "nice to meet you": { id: "nice_to_meet_you", label: "Nice to meet you", duration: 2000, emoji: "🤝" },
  "i love you": { id: "i_love_you", label: "I love you", duration: 1600, emoji: "🤟" },
  "good morning": { id: "good_morning", label: "Good morning", duration: 1400, emoji: "🌅" },
  "good night": { id: "good_night", label: "Good night", duration: 1400, emoji: "🌙" },
};

const WORD_SIGNS: Record<string, SignEntry> = {
  hello:      { id: "hello", label: "Hello", duration: 1200, emoji: "👋" },
  hi:         { id: "hello", label: "Hello", duration: 1000, emoji: "👋" },
  hey:        { id: "hello", label: "Hello", duration: 1000, emoji: "👋" },
  please:     { id: "please", label: "Please", duration: 1200, emoji: "🙏" },
  yes:        { id: "yes", label: "Yes", duration: 800, emoji: "👍" },
  no:         { id: "no", label: "No", duration: 800, emoji: "👎" },
  help:       { id: "help", label: "Help", duration: 1200, emoji: "🆘" },
  repeat:     { id: "repeat", label: "Repeat", duration: 1200, emoji: "🔁" },
  understand: { id: "understand", label: "Understand", duration: 1200, emoji: "💡" },
  welcome:    { id: "welcome", label: "Welcome", duration: 1200, emoji: "🤗" },
  question:   { id: "question", label: "Question", duration: 1000, emoji: "❓" },
  sorry:      { id: "sorry", label: "Sorry", duration: 1000, emoji: "😔" },
  goodbye:    { id: "goodbye", label: "Goodbye", duration: 1200, emoji: "👋" },
  bye:        { id: "goodbye", label: "Goodbye", duration: 1000, emoji: "👋" },
  thanks:     { id: "thank_you", label: "Thank you", duration: 1200, emoji: "🙏" },
  name:       { id: "name", label: "Name", duration: 1000, emoji: "📛" },
  what:       { id: "what", label: "What", duration: 800, emoji: "❓" },
  where:      { id: "where", label: "Where", duration: 800, emoji: "📍" },
  when:       { id: "when", label: "When", duration: 800, emoji: "⏰" },
  who:        { id: "who", label: "Who", duration: 800, emoji: "👤" },
  why:        { id: "why", label: "Why", duration: 800, emoji: "🤔" },
  how:        { id: "how", label: "How", duration: 800, emoji: "🤔" },
  good:       { id: "good", label: "Good", duration: 800, emoji: "👍" },
  bad:        { id: "bad", label: "Bad", duration: 800, emoji: "👎" },
  love:       { id: "love", label: "Love", duration: 1000, emoji: "❤️" },
  friend:     { id: "friend", label: "Friend", duration: 1000, emoji: "🤝" },
  family:     { id: "family", label: "Family", duration: 1200, emoji: "👨‍👩‍👧‍👦" },
  work:       { id: "work", label: "Work", duration: 1000, emoji: "💼" },
  school:     { id: "school", label: "School", duration: 1000, emoji: "🏫" },
  home:       { id: "home", label: "Home", duration: 1000, emoji: "🏠" },
  eat:        { id: "eat", label: "Eat", duration: 800, emoji: "🍽️" },
  drink:      { id: "drink", label: "Drink", duration: 800, emoji: "🥤" },
  water:      { id: "water", label: "Water", duration: 800, emoji: "💧" },
  happy:      { id: "happy", label: "Happy", duration: 1000, emoji: "😊" },
  sad:        { id: "sad", label: "Sad", duration: 1000, emoji: "😢" },
  stop:       { id: "stop", label: "Stop", duration: 800, emoji: "✋" },
  wait:       { id: "wait", label: "Wait", duration: 1000, emoji: "⏳" },
  more:       { id: "more", label: "More", duration: 800, emoji: "➕" },
  again:      { id: "repeat", label: "Again", duration: 1000, emoji: "🔁" },
};

const FALLBACK_SIGN: SignEntry = {
  id: "not_available",
  label: "—",
  duration: 600,
  emoji: "🤷",
};

// Sorted phrases by length (longest first) for greedy matching
const SORTED_PHRASES = Object.keys(PHRASE_SIGNS).sort((a, b) => b.length - a.length);

// Stop words to skip entirely (not worth showing a fallback for)
const STOP_WORDS = new Set([
  "a", "an", "the", "is", "am", "are", "was", "were", "be", "been", "being",
  "to", "of", "in", "for", "on", "with", "at", "by", "from", "it", "its",
  "this", "that", "and", "or", "but", "if", "then", "so", "as", "i", "me",
  "my", "you", "your", "he", "she", "we", "they", "do", "does", "did",
  "have", "has", "had", "can", "will", "would", "could", "should",
]);

/**
 * Convert a caption string into a sequence of SignEntries.
 * Uses greedy phrase matching, then falls back to word-level lookup.
 * Stop words and very short tokens are skipped.
 */
export function captionToSigns(caption: string): SignEntry[] {
  const normalised = caption.toLowerCase().replace(/[^\w\s]/g, "").trim();
  if (!normalised) return [];

  const signs: SignEntry[] = [];
  let remaining = normalised;

  while (remaining.length > 0) {
    remaining = remaining.trimStart();
    if (!remaining) break;

    // Try phrase match (longest first)
    let matched = false;
    for (const phrase of SORTED_PHRASES) {
      if (remaining.startsWith(phrase) && (remaining.length === phrase.length || remaining[phrase.length] === " ")) {
        signs.push(PHRASE_SIGNS[phrase]);
        remaining = remaining.slice(phrase.length);
        matched = true;
        break;
      }
    }
    if (matched) continue;

    // Extract next word
    const spaceIdx = remaining.indexOf(" ");
    const word = spaceIdx === -1 ? remaining : remaining.slice(0, spaceIdx);
    remaining = spaceIdx === -1 ? "" : remaining.slice(spaceIdx + 1);

    if (word.length <= 1 || STOP_WORDS.has(word)) continue;

    const entry = WORD_SIGNS[word];
    if (entry) {
      signs.push(entry);
    }
    // Skip unknown words silently (no fallback spam for MVP)
  }

  return signs;
}

/** Get library stats */
export function getLibrarySize() {
  return {
    phrases: Object.keys(PHRASE_SIGNS).length,
    words: Object.keys(WORD_SIGNS).length,
    total: Object.keys(PHRASE_SIGNS).length + Object.keys(WORD_SIGNS).length,
  };
}

export { FALLBACK_SIGN };
