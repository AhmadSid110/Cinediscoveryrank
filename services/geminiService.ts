import { GoogleGenAI, Type } from "@google/genai";
import { SearchFilters, AIAnalysisResult } from "../types";

// Initialize the client
// NOTE: Process.env.API_KEY must be set in the environment
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

const SYSTEM_INSTRUCTION = `
You are a sophisticated media expert and database query translator.
Your goal is to translate natural language user requests into structured search parameters compatible with The Movie Database (TMDB) API concepts.

Supported Genres map:
Action: 28, Adventure: 12, Animation: 16, Comedy: 35, Crime: 80, Documentary: 99, Drama: 18, Family: 10751, Fantasy: 14, History: 36, Horror: 27, Music: 10402, Mystery: 9648, Romance: 10749, Science Fiction: 878, TV Movie: 10770, Thriller: 53, War: 10752, Western: 37.
TV Genres: Action & Adventure: 10759, Animation: 16, Comedy: 35, Crime: 80, Documentary: 99, Drama: 18, Family: 10751, Kids: 10762, Mystery: 9648, News: 10763, Reality: 10764, Sci-Fi & Fantasy: 10765, Soap: 10766, Talk: 10767, War & Politics: 10768, Western: 37.

Rules:
1. If the user asks for "90s movies", set year to 1990-1999 logic (or just a representative year if schema is limited, but here use keywords).
2. 'sort_by' options: 'popularity.desc', 'vote_average.desc', 'primary_release_date.desc'.
3. 'media_type' must be 'movie' or 'tv'. Default to 'movie' if ambiguous.
4. Extract 2-3 short, highly relevant keywords for a text search backup.
`;

export const analyzeUserQuery = async (userQuery: string): Promise<AIAnalysisResult> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: userQuery,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            thoughtProcess: {
              type: Type.STRING,
              description: "Brief explanation of how you interpreted the user's intent.",
            },
            relevantKeywords: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "List of 2-3 important keywords from the query for fallback text search.",
            },
            suggestedFilters: {
              type: Type.OBJECT,
              properties: {
                query: { type: Type.STRING, description: "Main search term if specific title mentioned" },
                year: { type: Type.NUMBER, description: "Specific release year if mentioned" },
                with_genres: { type: Type.STRING, description: "Comma separated genre IDs" },
                sort_by: { type: Type.STRING, description: "Sorting logic" },
                media_type: { type: Type.STRING, enum: ["movie", "tv"], description: "Target media type" }
              },
              required: ["media_type", "sort_by"]
            }
          },
          required: ["thoughtProcess", "suggestedFilters", "relevantKeywords"]
        }
      }
    });

    if (response.text) {
      return JSON.parse(response.text) as AIAnalysisResult;
    }
    throw new Error("Empty response from Gemini");
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    // Fallback if AI fails
    return {
      thoughtProcess: "AI service unavailable. Performing simple text search.",
      relevantKeywords: [userQuery],
      suggestedFilters: {
        media_type: 'movie',
        sort_by: 'popularity.desc',
        query: userQuery
      }
    };
  }
};
