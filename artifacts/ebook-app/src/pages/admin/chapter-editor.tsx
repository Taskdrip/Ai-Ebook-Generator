import { useState, useEffect, useRef } from "react";
import { useLocation, useParams } from "wouter";
import {
  useListEbookPages,
  useCreateEbookPage,
  useUpdateEbookPage,
  useAiGenerateText,
  getListEbookPagesQueryKey,
} from "@workspace/api-client-react";
import { AdminLayout } from "@/components/layout/admin-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Badge } from "@/components/ui/badge";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft,
  Save,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Bold,
  Italic,
  List,
  ListOrdered,
  Heading2,
  Heading3,
  Undo2,
  Eye,
} from "lucide-react";

/* ── Markdown preview renderer ─────────────────────────────────────────── */
function renderMarkdown(md: string): string {
  return md
    .split("\n\n")
    .map((block) => {
      if (block.startsWith("### ")) return `<h3 class="text-xl font-serif font-bold text-foreground mt-6 mb-3">${block.slice(4)}</h3>`;
      if (block.startsWith("## ")) return `<h2 class="text-2xl font-serif font-bold text-foreground mt-8 mb-4">${block.slice(3)}</h2>`;
      if (block.startsWith("# ")) return `<h1 class="text-3xl font-serif font-bold text-foreground mt-8 mb-4">${block.slice(2)}</h1>`;
      if (block.trim().startsWith("- ")) {
        const items = block.trim().split("\n").filter(l => l.trim().startsWith("- "))
          .map(l => `<li class="ml-4 mb-1">${inline(l.slice(2))}</li>`).join("");
        return `<ul class="list-disc pl-4 mb-4">${items}</ul>`;
      }
      if (/^\d+\./.test(block.trim())) {
        const items = block.trim().split("\n")
          .map(l => `<li class="ml-4 mb-1">${inline(l.replace(/^\d+\.\s*/, ""))}</li>`).join("");
        return `<ol class="list-decimal pl-4 mb-4">${items}</ol>`;
      }
      return `<p class="mb-4 leading-relaxed">${inline(block)}</p>`;
    })
    .join("\n");
}

function inline(t: string): string {
  return t.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>").replace(/\*(.*?)\*/g, "<em>$1</em>");
}

/* ── Toolbar button helper ─────────────────────────────────────────────── */
function TB({ icon, title, onClick }: { icon: React.ReactNode; title: string; onClick: () => void }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className="p-1.5 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
    >
      {icon}
    </button>
  );
}

/* ── Main Editor ───────────────────────────────────────────────────────── */
export default function ChapterEditor() {
  const params = useParams<{ id?: string }>();
  const pageId = params.id && params.id !== "new" ? parseInt(params.id) : null;
  const isNew = !pageId;

  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: pages, isLoading } = useListEbookPages();
  const createPage = useCreateEbookPage();
  const updatePage = useUpdateEbookPage();
  const generateText = useAiGenerateText();

  const [title, setTitle] = useState("");
  const [chapterNumber, setChapterNumber] = useState<number | "">("");
  const [content, setContent] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [showAi, setShowAi] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const initialized = useRef(false);

  // Initialise from existing page data
  useEffect(() => {
    if (pages && !initialized.current) {
      if (pageId) {
        const page = pages.find((p) => p.id === pageId);
        if (page) {
          setTitle(page.title);
          setChapterNumber(page.chapterNumber ?? "");
          setContent(page.content);
          initialized.current = true;
        }
      } else {
        setChapterNumber(pages.length + 1);
        initialized.current = true;
      }
    }
  }, [pages, pageId]);

  /* ── Toolbar insert helpers ──────────────────────────────────────────── */
  const insertAt = (before: string, after: string = "") => {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selected = content.slice(start, end);
    const newContent = content.slice(0, start) + before + selected + after + content.slice(end);
    setContent(newContent);
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const insertLine = (prefix: string) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const lineStart = content.lastIndexOf("\n", start - 1) + 1;
    const newContent = content.slice(0, lineStart) + prefix + content.slice(lineStart);
    setContent(newContent);
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(lineStart + prefix.length, lineStart + prefix.length);
    });
  };

  /* ── AI generate ─────────────────────────────────────────────────────── */
  const handleAiGenerate = () => {
    if (!aiPrompt.trim()) return;
    generateText.mutate(
      { data: { prompt: `Write content for a section titled "${title || "this chapter"}" in The Jewellery Business Audit ebook.\n\nSpecifics: ${aiPrompt}` } },
      {
        onSuccess: (data) => {
          setContent((prev) => (prev ? `${prev}\n\n${data.text}` : data.text));
          setAiPrompt("");
          toast({ title: "Content generated", description: "Review and edit as needed." });
        },
        onError: (err) =>
          toast({ variant: "destructive", title: "AI failed", description: err.message }),
      }
    );
  };

  /* ── Save ────────────────────────────────────────────────────────────── */
  const handleSave = async () => {
    if (!title.trim()) { toast({ variant: "destructive", title: "Title is required" }); return; }
    if (!content.trim()) { toast({ variant: "destructive", title: "Content is required" }); return; }

    const data = {
      title: title.trim(),
      content: content.trim(),
      chapterNumber: chapterNumber === "" ? undefined : Number(chapterNumber),
      sortOrder: isNew ? (pages?.length ?? 0) : (pages?.find(p => p.id === pageId)?.sortOrder ?? 0),
    };

    const onSuccess = () => {
      setIsSaved(true);
      queryClient.invalidateQueries({ queryKey: getListEbookPagesQueryKey() });
      toast({ title: isNew ? "Chapter created!" : "Chapter updated!" });
      setTimeout(() => setLocation("/admin/editor"), 800);
    };
    const onError = (err: any) =>
      toast({ variant: "destructive", title: "Save failed", description: err.message });

    if (isNew) {
      createPage.mutate({ data }, { onSuccess, onError });
    } else {
      updatePage.mutate({ id: pageId!, data }, { onSuccess, onError });
    }
  };

  if (isLoading) {
    return (
      <AdminLayout>
        <div className="flex h-64 items-center justify-center">
          <Spinner className="h-8 w-8 text-primary" />
        </div>
      </AdminLayout>
    );
  }

  const isSaving = createPage.isPending || updatePage.isPending;
  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const charCount = content.length;

  return (
    <AdminLayout>
      <div className="max-w-5xl mx-auto pb-12">
        {/* ── Top bar ── */}
        <div className="flex items-center justify-between py-4 mb-6 border-b border-border">
          <Button variant="ghost" size="sm" onClick={() => setLocation("/admin/editor")}>
            <ArrowLeft className="w-4 h-4 mr-2" /> Back to Editor
          </Button>

          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground hidden sm:block">
              {wordCount.toLocaleString()} words · {charCount.toLocaleString()} chars
            </span>
            <Button
              type="button"
              variant={previewMode ? "secondary" : "outline"}
              size="sm"
              onClick={() => setPreviewMode(!previewMode)}
            >
              <Eye className="w-4 h-4 mr-1" />
              {previewMode ? "Edit" : "Preview"}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSave}
              disabled={isSaving || isSaved}
              className="min-w-[120px]"
            >
              {isSaving ? (
                <><Spinner className="w-4 h-4 mr-2" /> Saving…</>
              ) : isSaved ? (
                "✓ Saved!"
              ) : (
                <><Save className="w-4 h-4 mr-2" /> {isNew ? "Create Chapter" : "Update Chapter"}</>
              )}
            </Button>
          </div>
        </div>

        {/* ── Header meta ── */}
        <div className="grid grid-cols-[1fr_120px] gap-4 mb-6">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground uppercase tracking-wider">Chapter Title</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter chapter title…"
              className="text-lg font-semibold border-0 border-b border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-primary bg-transparent"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground uppercase tracking-wider">Chapter #</Label>
            <Input
              type="number"
              value={chapterNumber}
              onChange={(e) => setChapterNumber(e.target.value === "" ? "" : Number(e.target.value))}
              placeholder="—"
              className="border-0 border-b border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-primary bg-transparent"
            />
          </div>
        </div>

        {/* ── AI Panel ── */}
        <div className="rounded-xl border border-primary/20 bg-primary/5 mb-4 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowAi(!showAi)}
            className="w-full flex items-center gap-3 px-4 py-3 text-sm font-semibold text-primary hover:bg-primary/10 transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            AI Writing Assistant
            <Badge variant="outline" className="ml-auto text-xs font-normal">Groq · Llama 3.3 70B</Badge>
            {showAi ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {showAi && (
            <div className="px-4 pb-4 space-y-3 border-t border-primary/10">
              <p className="text-xs text-muted-foreground pt-3">
                Describe what to write — the AI will generate professional content and append it to your chapter.
              </p>
              <div className="flex gap-2">
                <Input
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleAiGenerate(); } }}
                  placeholder="e.g. 'tips for pricing handmade jewellery for profit', 'how to audit your stock levels'"
                  className="flex-1 bg-background"
                />
                <Button
                  type="button"
                  onClick={handleAiGenerate}
                  disabled={generateText.isPending || !aiPrompt.trim()}
                  className="shrink-0"
                >
                  {generateText.isPending ? <><Spinner className="w-4 h-4 mr-2" />Generating…</> : "Generate"}
                </Button>
              </div>
              {generateText.isPending && (
                <p className="text-xs text-muted-foreground italic">Writing your content… this takes a few seconds.</p>
              )}
            </div>
          )}
        </div>

        {/* ── Editor / Preview ── */}
        <div className="rounded-xl border border-border overflow-hidden shadow-sm">
          {/* Formatting toolbar */}
          {!previewMode && (
            <div className="flex items-center gap-1 px-3 py-2 border-b border-border bg-muted/30">
              <TB icon={<Bold className="w-4 h-4" />} title="Bold (wrap selection)" onClick={() => insertAt("**", "**")} />
              <TB icon={<Italic className="w-4 h-4" />} title="Italic (wrap selection)" onClick={() => insertAt("*", "*")} />
              <div className="w-px h-4 bg-border mx-1" />
              <TB icon={<Heading2 className="w-4 h-4" />} title="Heading 2" onClick={() => insertLine("## ")} />
              <TB icon={<Heading3 className="w-4 h-4" />} title="Heading 3" onClick={() => insertLine("### ")} />
              <div className="w-px h-4 bg-border mx-1" />
              <TB icon={<List className="w-4 h-4" />} title="Bullet list item" onClick={() => insertLine("- ")} />
              <TB icon={<ListOrdered className="w-4 h-4" />} title="Numbered list item" onClick={() => insertLine("1. ")} />
              <div className="w-px h-4 bg-border mx-1" />
              <TB icon={<Undo2 className="w-4 h-4" />} title="Undo" onClick={() => document.execCommand("undo")} />
              <span className="ml-auto text-xs text-muted-foreground">Markdown supported</span>
            </div>
          )}

          {previewMode ? (
            /* ── Preview ── */
            <div className="min-h-[60vh] p-8 md:p-12 bg-card">
              {title && (
                <div className="mb-8 pb-6 border-b border-border">
                  {chapterNumber && (
                    <span className="text-accent font-bold tracking-widest uppercase text-sm block mb-2">
                      Chapter {chapterNumber}
                    </span>
                  )}
                  <h2 className="text-3xl md:text-4xl font-serif font-bold text-primary">{title}</h2>
                </div>
              )}
              <div
                className="prose prose-stone dark:prose-invert max-w-none prose-headings:font-serif text-lg font-serif leading-relaxed"
                dangerouslySetInnerHTML={{ __html: renderMarkdown(content) }}
              />
              {!content && (
                <p className="text-muted-foreground italic text-center mt-16">Nothing to preview yet — switch to Edit and start writing.</p>
              )}
            </div>
          ) : (
            /* ── Raw editor ── */
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={`Start writing your chapter content here…\n\nTips:\n• Use **bold** and *italic* for emphasis\n• Use ## for headings, ### for sub-headings\n• Use - for bullet lists\n• Separate paragraphs with a blank line\n\nOr use the AI Assistant above to generate a first draft.`}
              className="w-full min-h-[60vh] p-6 md:p-10 font-mono text-sm leading-relaxed resize-none focus:outline-none bg-card text-foreground placeholder:text-muted-foreground/50"
              spellCheck
              autoFocus={!isLoading}
            />
          )}
        </div>

        {/* ── Bottom save bar ── */}
        <div className="flex items-center justify-between mt-6">
          <Button variant="outline" onClick={() => setLocation("/admin/editor")}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={isSaving || isSaved}
            size="lg"
            className="min-w-[160px]"
          >
            {isSaving ? (
              <><Spinner className="w-4 h-4 mr-2" />Saving…</>
            ) : isSaved ? (
              "✓ Saved!"
            ) : (
              <><Save className="w-4 h-4 mr-2" />{isNew ? "Create Chapter" : "Update Chapter"}</>
            )}
          </Button>
        </div>
      </div>
    </AdminLayout>
  );
}
