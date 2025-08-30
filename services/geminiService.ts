import { GoogleGenAI, Type } from "@google/genai";
import type { Character } from '../types';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const battleResultSchema = {
    type: Type.OBJECT,
    properties: {
        winnerName: {
            type: Type.STRING,
            description: "The name of the character who wins the battle. Must be one of the two provided character names.",
        },
        reason: {
            type: Type.STRING,
            description: "A brief, dramatic, one-sentence explanation for why the winner won.",
        },
    },
    required: ["winnerName", "reason"],
};

export async function simulateBattle(charA: Character, charB: Character): Promise<{ winnerName: string; reason: string; }> {
    const prompt = `
        Analyze the hypothetical battle between two characters: ${charA.name} and ${charB.name}.
        Consider their powers, skills, weaknesses, and typical power levels from their respective universes.
        Based on this analysis, determine a winner.
        The winner's name must be exactly '${charA.name}' or '${charB.name}'.
        Provide a brief, dramatic, one-sentence explanation for the outcome.
    `;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: battleResultSchema,
                thinkingConfig: { thinkingBudget: 0 }
            },
        });

        const resultJson = response.text.trim();
        const result = JSON.parse(resultJson);

        if (result && typeof result.winnerName === 'string' && typeof result.reason === 'string') {
            if (result.winnerName !== charA.name && result.winnerName !== charB.name) {
                console.warn(`AI returned an invalid winner name: ${result.winnerName}. Defaulting to ${charA.name}.`);
                result.winnerName = charA.name;
            }
            return result;
        } else {
            throw new Error('Invalid JSON structure from Gemini API');
        }

    } catch (error) {
        console.error("Error simulating battle:", error);
        return {
            winnerName: charA.name,
            reason: "The connection to the battle simulator was lost; the king defends by default!",
        };
    }
}


export async function generateFusionName(charA: Character, charB: Character): Promise<string> {
    const prompt = `
        Create a cool and powerful-sounding fusion name for two characters: '${charA.name}' and '${charB.name}'.
        The name should be short, memorable, and sound like a single, new entity.
        Only return the name itself, with no extra text or quotation marks. For example: "Omega Sentinel" or "Chrono-Shadow".
    `;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                thinkingConfig: { thinkingBudget: 0 }
            },
        });

        const fusionName = response.text.trim();
        if (fusionName) {
            return fusionName.replace(/["']/g, ''); // remove quotes just in case
        }
        throw new Error("Generated name was empty.");

    } catch (error) {
        console.error("Error generating fusion name:", error);
        // Fallback name
        return `${charA.name} & ${charB.name}`;
    }
}