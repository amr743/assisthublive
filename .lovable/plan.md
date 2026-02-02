
# Firecrawl & ElevenLabs Integration Plan

## Overview
Integrate the newly linked connectors to enhance the 51Talk platform with real web scraping capabilities (Firecrawl) and text-to-speech functionality (ElevenLabs).

---

## Part 1: Firecrawl Integration - Enhanced Web Rater

### Current State
The Web Rater uses Lovable AI (Gemini) to generate responses about English learning topics, but it doesn't actually scrape real websites.

### Enhancement
Transform Web Rater into a **real web search tool** that:
1. Uses Firecrawl to search and scrape educational websites
2. Returns actual content from 51Talk, Cambridge, CEFR resources
3. Provides real citations with scraped content

### New Edge Function: `firecrawl-search`
```text
Purpose: Search the web and scrape educational content
Flow:
1. Receive query from Web Rater
2. Call Firecrawl search API with educational domain filters
3. Scrape top results for content
4. Use AI to synthesize the scraped content
5. Return response with real sources and citations
```

### Domain Filters for Educational Content
- `51talk.com`
- `cambridgeenglish.org`
- `coe.int` (CEFR official)
- `englishclub.com`
- `britishcouncil.org`

### Updated `web-rater-search` Edge Function
- Call Firecrawl's search endpoint with educational filters
- Scrape top 3-5 results using Firecrawl scrape
- Combine scraped content with AI synthesis
- Return real URLs and excerpts as sources

---

## Part 2: ElevenLabs Integration - Text-to-Speech

### Feature: "Read Aloud" Button

Add text-to-speech capabilities to three areas:

#### 2.1 Knowledge Base
- Add "Read Article" button on article detail view
- Converts article content to speech
- Useful for audio learners and accessibility

#### 2.2 51Talk Assist
- Add "Listen" button on AI responses
- Helps agents hear suggested phrases with proper pronunciation
- Great for learning correct customer service language

#### 2.3 Web Rater
- Add "Read Response" button on search results
- Educational content read aloud
- Supports language learning

### New Edge Function: `elevenlabs-tts`
```text
Purpose: Convert text to speech
Input: { text: string, voiceId?: string }
Output: Audio blob (MP3)
```

### Voice Selection
- Default: "Sarah" (EXAVITQu4vr4xnSDxMaL) - Clear, professional female voice
- Alternative: "Brian" (nPczCjzI2devNBz1zQrb) - Professional male voice

### Component: `TextToSpeechButton`
```text
Props:
- text: string (content to read)
- size?: 'sm' | 'md' (button size)
- disabled?: boolean

Features:
- Loading state while generating audio
- Play/Stop toggle
- Audio progress indicator
```

---

## Part 3: Implementation Files

### New Files to Create

| File | Purpose |
|------|---------|
| `supabase/functions/firecrawl-search/index.ts` | Real web search with Firecrawl |
| `supabase/functions/elevenlabs-tts/index.ts` | Text-to-speech conversion |
| `src/components/shared/TextToSpeechButton.tsx` | Reusable TTS button component |
| `src/lib/api/firecrawl.ts` | Firecrawl API client |

### Files to Update

| File | Changes |
|------|---------|
| `supabase/functions/web-rater-search/index.ts` | Integrate Firecrawl for real searches |
| `src/pages/WebRater.tsx` | Add TTS button to responses |
| `src/pages/KnowledgeBase.tsx` | Add TTS button to article view |
| `src/pages/FiveTalkAssist.tsx` | Add TTS button to AI responses |
| `supabase/config.toml` | Add new edge function configs |

---

## Part 4: Edge Function Specifications

### `firecrawl-search/index.ts`
```text
Endpoint: POST /firecrawl-search
Body: { query: string, options?: { domains?: string[], limit?: number } }
Response: { success: boolean, results: Array<{ url, title, content, markdown }> }

Environment Variables Used:
- FIRECRAWL_API_KEY (from connector)
```

### `elevenlabs-tts/index.ts`
```text
Endpoint: POST /elevenlabs-tts
Body: { text: string, voiceId?: string }
Response: Audio binary (audio/mpeg)

Environment Variables Used:
- ELEVENLABS_API_KEY (from connector)

Model: eleven_turbo_v2_5 (fast, high quality)
Output Format: mp3_44100_128
```

---

## Part 5: Updated Web Rater Flow

```text
User Query
    │
    ▼
┌─────────────────────────────────┐
│  web-rater-search edge function │
└─────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────┐
│  Firecrawl Search API           │
│  - Query with domain filters    │
│  - Get top 5 results            │
└─────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────┐
│  Firecrawl Scrape API           │
│  - Scrape each result URL       │
│  - Extract markdown content     │
└─────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────┐
│  Lovable AI (Gemini)            │
│  - Synthesize scraped content   │
│  - Generate coherent response   │
└─────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────┐
│  Return Response                │
│  - AI-synthesized answer        │
│  - Real source URLs             │
│  - Scraped excerpts             │
└─────────────────────────────────┘
```

---

## Part 6: TextToSpeechButton Component

```text
Component Structure:
┌────────────────────────────────────┐
│ [🔊 Read Aloud] or [⏹ Stop]       │
│                                    │
│ States:                            │
│ - idle: "Read Aloud" button        │
│ - loading: Spinner + "Loading..."  │
│ - playing: "Stop" button + progress│
│ - error: Toast notification        │
└────────────────────────────────────┘
```

### Usage Examples
```text
Knowledge Base:
  <TextToSpeechButton text={article.content} />

51Talk Assist:
  <TextToSpeechButton text={message.content} size="sm" />

Web Rater:
  <TextToSpeechButton text={message.content} size="sm" />
```

---

## Part 7: Config Updates

### `supabase/config.toml` additions
```toml
[functions.firecrawl-search]
verify_jwt = false

[functions.elevenlabs-tts]
verify_jwt = false
```

---

## Part 8: Implementation Order

1. **Create Edge Functions**
   - `firecrawl-search/index.ts`
   - `elevenlabs-tts/index.ts`

2. **Update Config**
   - Add new functions to `supabase/config.toml`

3. **Create Shared Component**
   - `TextToSpeechButton.tsx`

4. **Update Web Rater**
   - Modify `web-rater-search` to use Firecrawl
   - Add TTS button to `WebRater.tsx`

5. **Update Knowledge Base**
   - Add TTS button to article detail view

6. **Update 51Talk Assist**
   - Add TTS button to AI responses

---

## Part 9: User Experience Improvements

### Web Rater with Real Search
- Real-time results from educational websites
- Actual source URLs (not hardcoded)
- Scraped excerpts for verification
- AI synthesis of multiple sources

### Text-to-Speech Benefits
- **Accessibility**: Helps visually impaired users
- **Learning**: Pronunciation assistance
- **Multitasking**: Listen while working
- **Language Learning**: Hear proper English pronunciation

---

## Technical Notes

### Firecrawl API Limits
- Search: Returns up to 10 results
- Scrape: One URL at a time
- Rate limits: Check Firecrawl plan

### ElevenLabs API Considerations
- Text limit: 5000 characters per request
- For longer content: Split into chunks
- Use `eleven_turbo_v2_5` for speed

### Audio Handling
- Use `fetch()` with `.blob()` for audio response
- Create `URL.createObjectURL()` for playback
- Clean up blob URLs after playback

