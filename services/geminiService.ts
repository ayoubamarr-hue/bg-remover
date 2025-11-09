import { GoogleGenAI, Modality, GenerateContentResponse } from "@google/genai";

const API_KEY = process.env.API_KEY;
if (!API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

const fileToGenerativePart = (base64: string, mimeType: string) => {
  return {
    inlineData: {
      data: base64.split(',')[1],
      mimeType
    },
  };
};

export const removeBackground = async (base64Image: string, mimeType: string): Promise<string> => {
  try {
    const imagePart = fileToGenerativePart(base64Image, mimeType);
    
    const systemInstruction = "You are an AI image editor specializing in professional-grade background removal. Remove the background from the given image with pixel-level accuracy.";
    const userInstruction = `Remove the background from this image with studio-quality precision. Follow these rules strictly:

1. Segmentation Quality:
- Perfectly separate the subject (person, object, or animal) from its background.
- Preserve fine details such as hair strands, fingers, fur, and small accessories.
- No blur, no soft edges, no cut-off parts.

2. Edge Cleanup:
- Eliminate any green, white, or gray halo around the subject.
- Apply subtle color decontamination to neutralize background hue near edges.
- Maintain crisp, natural contours — no glowing or color bleed.

3. Output Transparency:
- Output must be a full-resolution transparent PNG (RGBA) with clean alpha.
- Do not add or replace the background with solid color.

4. Image Fidelity:
- Keep full resolution of the original image.
- Preserve lighting, contrast, and shadows on the subject.

5. Style Target:
- Aim for ‘studio cutout’ look: sharp, clear, high-contrast edges, and full subject preservation.
- Avoid ‘cartoonish’ or low-detail masks.

Return only the processed transparent PNG.`;

    const response: GenerateContentResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          imagePart,
          { text: userInstruction },
        ],
      },
      config: {
        systemInstruction: systemInstruction,
        responseModalities: [Modality.IMAGE],
      },
    });

    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      }
    }
    throw new Error("No image returned from API");
  } catch (error) {
    console.error("Error removing background:", error);
    throw new Error("Failed to remove background. Please try again.");
  }
};

export const editImage = async (base64Image: string, mimeType: string, prompt: string): Promise<string> => {
  try {
    const imagePart = fileToGenerativePart(base64Image, mimeType);
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [imagePart, { text: prompt }],
      },
      config: {
        responseModalities: [Modality.IMAGE],
      },
    });

    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      }
    }
    throw new Error("No image returned from API");
  } catch (error) {
    console.error("Error editing image:", error);
    throw new Error("Failed to edit image. Please try again.");
  }
};

export const analyzeImage = async (base64Image: string, mimeType: string): Promise<string> => {
    try {
        const imagePart = fileToGenerativePart(base64Image, mimeType);
        const response: GenerateContentResponse = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: {
                parts: [
                    imagePart,
                    { text: "Describe this image in detail, focusing on its main subjects and composition." }
                ]
            }
        });
        return response.text;
    } catch (error) {
        console.error("Error analyzing image:", error);
        throw new Error("Failed to analyze image. Please try again.");
    }
};


export const generateImage = async (prompt: string): Promise<string> => {
  try {
    const response = await ai.models.generateImages({
      model: 'imagen-4.0-generate-001',
      prompt: prompt,
      config: {
        numberOfImages: 1,
        outputMimeType: 'image/png',
        aspectRatio: '1:1',
      },
    });
    const base64ImageBytes = response.generatedImages[0].image.imageBytes;
    return `data:image/png;base64,${base64ImageBytes}`;
  } catch (error) {
    console.error("Error generating image:", error);
    throw new Error("Failed to generate image. Please try again.");
  }
};