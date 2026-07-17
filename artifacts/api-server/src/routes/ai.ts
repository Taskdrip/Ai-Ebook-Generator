import { Router } from "express";
import { requireAdmin, type AuthRequest } from "../middlewares/auth";
import path from "path";
import fs from "fs";

const router = Router();

// POST /api/ai/generate-text
router.post("/generate-text", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { prompt, systemPrompt } = req.body as {
      prompt: string;
      systemPrompt?: string;
    };

    if (!prompt) {
      res.status(400).json({ error: "prompt is required" });
      return;
    }

    const apiKey = process.env["GROQ_API_KEY"];
    if (!apiKey) {
      res.status(503).json({ error: "AI text service not configured. Please set GROQ_API_KEY." });
      return;
    }

    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [
          {
            role: "system",
            content:
              systemPrompt ||
              "You are an expert writer helping create content for 'The Jewellery Business Audit' ebook by Aisha Ochuwa. Write in a professional, insightful, and engaging tone suited for jewellery business owners. Use Markdown formatting where appropriate (bold, italic, lists).",
          },
          { role: "user", content: prompt },
        ],
        max_tokens: 1500,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      console.error("Groq API error:", err);
      res.status(502).json({ error: "AI text generation failed. Please try again." });
      return;
    }

    const data = (await response.json()) as {
      choices: Array<{ message: { content: string } }>;
    };
    const text = data.choices?.[0]?.message?.content ?? "";
    res.json({ text });
  } catch (err) {
    console.error("AI generate-text error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/ai/generate-image
router.post("/generate-image", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { prompt } = req.body as { prompt: string };

    if (!prompt) {
      res.status(400).json({ error: "prompt is required" });
      return;
    }

    const apiKey = process.env["HF_API_KEY"];
    if (!apiKey) {
      res.status(503).json({ error: "AI image service not configured. Please set HF_API_KEY." });
      return;
    }

    // Use Stable Diffusion XL via HF Inference API
    const response = await fetch(
      "https://api-inference.huggingface.co/models/stabilityai/stable-diffusion-xl-base-1.0",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          inputs: `${prompt}, high quality, professional photography, luxury jewellery aesthetic`,
          parameters: {
            width: 1024,
            height: 1024,
            num_inference_steps: 30,
            guidance_scale: 7.5,
          },
        }),
      }
    );

    if (!response.ok) {
      const err = await response.text();
      console.error("HF API error:", err);
      // Handle model loading
      if (response.status === 503) {
        res.status(503).json({ error: "AI image model is loading. Please try again in 20-30 seconds." });
        return;
      }
      res.status(502).json({ error: "AI image generation failed. Please try again." });
      return;
    }

    // HF returns binary image data
    const imageBuffer = Buffer.from(await response.arrayBuffer());

    // Save to uploads directory
    const uploadsDir = path.join(process.cwd(), "uploads");
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const filename = `ai-generated-${Date.now()}.png`;
    const filepath = path.join(uploadsDir, filename);
    fs.writeFileSync(filepath, imageBuffer);

    const url = `/api/uploads/${filename}`;
    res.json({ url });
  } catch (err) {
    console.error("AI generate-image error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
