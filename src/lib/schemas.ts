import { z } from "zod";

const hexColor = z
  .string()
  .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Cor deve ser hex (#fff ou #ffffff)");

export const ToneSchema = z.enum([
  "educativo",
  "venda",
  "storytelling",
  "autoridade",
]);
export type Tone = z.infer<typeof ToneSchema>;

export const ThemeSchema = z.object({
  primaryColor: hexColor,
  accentColor: hexColor,
  fontFamily: z.string().min(1),
  tone: ToneSchema,
  niche: z.string().min(1),
});
export type Theme = z.infer<typeof ThemeSchema>;

export const PostContentSchema = z.object({
  type: z.literal("post"),
  theme: ThemeSchema,
  hook: z.string().min(1).max(160),
  body: z.string().min(1).max(800),
  cta: z.string().min(1).max(120),
  caption: z.string().min(1).max(2200),
  hashtags: z.array(z.string().regex(/^#?[\wÀ-ſ]+$/)).max(30),
});
export type PostContent = z.infer<typeof PostContentSchema>;

export const SlideKindSchema = z.enum([
  "hook",
  "problem",
  "explain",
  "solution",
  "cta",
]);
export type SlideKind = z.infer<typeof SlideKindSchema>;

export const SlideSchema = z.object({
  kind: SlideKindSchema,
  title: z.string().min(1).max(120),
  body: z.string().min(1).max(400),
});
export type Slide = z.infer<typeof SlideSchema>;

export const CarouselContentSchema = z.object({
  type: z.literal("carousel"),
  theme: ThemeSchema,
  slides: z.array(SlideSchema).min(3).max(10),
  caption: z.string().min(1).max(2200),
  hashtags: z.array(z.string().regex(/^#?[\wÀ-ſ]+$/)).max(30),
});
export type CarouselContent = z.infer<typeof CarouselContentSchema>;

export const ContentSchema = z.discriminatedUnion("type", [
  PostContentSchema,
  CarouselContentSchema,
]);
export type Content = z.infer<typeof ContentSchema>;

export const ViewportSchema = z.object({
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});
export type Viewport = z.infer<typeof ViewportSchema>;

export const POST_VIEWPORT: Viewport = { width: 1080, height: 1080 };
export const CAROUSEL_VIEWPORT: Viewport = { width: 1080, height: 1350 };

export const BrandConfigSchema = z.object({
  brandName: z.string().min(1),
  niche: z.string().min(1),
  tone: ToneSchema,
  primaryColor: hexColor,
  accentColor: hexColor,
  fontFamily: z.string().min(1).default("Inter, 'Segoe UI', system-ui, sans-serif"),
  defaultHashtags: z.array(z.string().regex(/^#?[\wÀ-ſ]+$/)).max(30).default([]),
  voiceNotes: z.string().default(""),
  audience: z.string().default(""),
  instagramHandle: z.string().default(""),
  template: z.enum(["basic", "minimal", "bold", "editorial", "gradient", "brand"]).default("basic"),
  format: z.enum(["portrait", "square"]).default("portrait"),
  logoPath: z.string().min(1).optional(),
  backgroundImagePath: z.string().min(1).optional(),
  customCss: z.string().max(10_000).default(""),
});
export type BrandConfig = z.infer<typeof BrandConfigSchema>;
