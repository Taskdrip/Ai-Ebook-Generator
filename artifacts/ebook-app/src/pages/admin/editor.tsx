import { useState, useRef, useEffect } from "react";
import { 
  useGetEbook, 
  useUpdateEbook, 
  useUploadEbookImage,
  useListEbookPages,
  useCreateEbookPage,
  useUpdateEbookPage,
  useDeleteEbookPage,
  useAiGenerateText,
  useAiGenerateImage,
  getGetEbookQueryKey,
  getListEbookPagesQueryKey
} from "@workspace/api-client-react";
import { AdminLayout } from "@/components/layout/admin-layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Spinner } from "@/components/ui/spinner";
import { Badge } from "@/components/ui/badge";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { ImagePlus, Plus, GripVertical, Trash2, Edit, Sparkles, Image as ImageIcon, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";

// Helper component for Image Upload Zone
function ImageUploadZone({ 
  section, 
  currentUrl, 
  label, 
  onUpload,
  aspectClass = "min-h-[160px]"
}: { 
  section: "header" | "body" | "sidebar" | "footer" | "frontCover" | "backCover", 
  currentUrl: string | null | undefined, 
  label: string,
  onUpload: (section: "header" | "body" | "sidebar" | "footer" | "frontCover" | "backCover", file: File) => void,
  aspectClass?: string
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onUpload(section, e.target.files[0]);
    }
  };

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className={`relative border-2 border-dashed border-border rounded-lg overflow-hidden bg-muted/20 flex flex-col items-center justify-center ${aspectClass} group transition-colors hover:border-primary/50`}>
        {currentUrl ? (
          <>
            <img src={currentUrl} alt={label} className="absolute inset-0 w-full h-full object-cover opacity-60 group-hover:opacity-40 transition-opacity" />
            <Button type="button" variant="secondary" className="relative z-10 shadow-sm" onClick={() => fileInputRef.current?.click()}>
              Change Image
            </Button>
          </>
        ) : (
          <div className="text-center p-6 cursor-pointer flex flex-col items-center" onClick={() => fileInputRef.current?.click()}>
            <ImagePlus className="w-8 h-8 text-muted-foreground mb-2" />
            <span className="text-sm font-medium text-muted-foreground">Click to upload {label}</span>
          </div>
        )}
        <input 
          type="file" 
          ref={fileInputRef} 
          className="hidden" 
          accept="image/*" 
          onChange={handleChange} 
        />
      </div>
    </div>
  );
}

// AI Image Generator Panel
function AiImagePanel({ onSelectImage }: { onSelectImage: (url: string) => void }) {
  const { toast } = useToast();
  const generateImage = useAiGenerateImage();
  const [imagePrompt, setImagePrompt] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const handleGenerate = () => {
    if (!imagePrompt.trim()) return;
    generateImage.mutate({ data: { prompt: imagePrompt } }, {
      onSuccess: (data) => {
        setPreviewUrl(data.url);
        toast({ title: "Image generated!", description: "Click 'Use this image' to apply it." });
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Generation failed", description: err.message });
      }
    });
  };

  return (
    <div className="space-y-3 p-4 bg-muted/30 rounded-lg border">
      <div className="flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-primary" />
        <span className="text-sm font-semibold">AI Image Generator</span>
        <Badge variant="secondary" className="text-xs">Hugging Face</Badge>
      </div>
      <div className="flex gap-2">
        <Input 
          placeholder="Describe the image (e.g. luxury gold jewellery flat lay on white)" 
          value={imagePrompt}
          onChange={e => setImagePrompt(e.target.value)}
          onKeyDown={e => e.key === "Enter" && handleGenerate()}
          className="flex-1 text-sm"
        />
        <Button size="sm" onClick={handleGenerate} disabled={generateImage.isPending || !imagePrompt.trim()}>
          {generateImage.isPending ? <Spinner className="w-4 h-4" /> : "Generate"}
        </Button>
      </div>
      {previewUrl && (
        <div className="space-y-2">
          <img src={previewUrl} alt="AI Generated" className="w-full max-h-48 object-contain rounded border bg-white" />
          <Button size="sm" variant="outline" className="w-full" onClick={() => { onSelectImage(previewUrl); setPreviewUrl(null); setImagePrompt(""); }}>
            <ImageIcon className="w-4 h-4 mr-2" /> Use this image for current section
          </Button>
        </div>
      )}
    </div>
  );
}

export default function AdminEditor() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const { data: ebook, isLoading: isLoadingEbook } = useGetEbook();
  const { data: pages, isLoading: isLoadingPages } = useListEbookPages();
  
  const updateEbook = useUpdateEbook();
  const uploadImage = useUploadEbookImage();
  const createPage = useCreateEbookPage();
  const updatePage = useUpdateEbookPage();
  const deletePage = useDeleteEbookPage();
  const generateText = useAiGenerateText();

  // Ebook Metadata state
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [primaryColor, setPrimaryColor] = useState("");
  const [accentColor, setAccentColor] = useState("");
  const [sidebarContent, setSidebarContent] = useState("");
  const [footerContent, setFooterContent] = useState("");

  const initializedRef = useRef(false);

  useEffect(() => {
    if (ebook && !initializedRef.current) {
      setTitle(ebook.title);
      setSubtitle(ebook.subtitle);
      setAuthorName(ebook.authorName);
      setPrimaryColor(ebook.primaryColor);
      setAccentColor(ebook.accentColor);
      setSidebarContent(ebook.sidebarContent || "");
      setFooterContent(ebook.footerContent || "");
      initializedRef.current = true;
    }
  }, [ebook]);

  const handleSaveMetadata = () => {
    updateEbook.mutate({
      data: {
        title, subtitle, authorName, primaryColor, accentColor, sidebarContent, footerContent
      }
    }, {
      onSuccess: (data) => {
        toast({ title: "Saved successfully" });
        queryClient.setQueryData(getGetEbookQueryKey(), data);
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Error saving", description: err.message });
      }
    });
  };

  const handleImageUpload = (section: "header" | "body" | "sidebar" | "footer" | "frontCover" | "backCover", file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target?.result as string;
      const base64Data = base64.split(",")[1];
      
      const loadingToast = toast({ title: "Uploading image...", description: `Uploading ${section} image` });
      
      uploadImage.mutate({ section, data: { imageData: base64Data, mimeType: file.type } }, {
        onSuccess: () => {
          loadingToast.dismiss();
          toast({ title: "Image uploaded" });
          queryClient.invalidateQueries({ queryKey: getGetEbookQueryKey() });
        },
        onError: (err) => {
          loadingToast.dismiss();
          toast({ variant: "destructive", title: "Upload failed", description: err.message });
        }
      });
    };
    reader.readAsDataURL(file);
  };

  // Page Editor Dialog
  const [editingPage, setEditingPage] = useState<any | null>(null);
  const [isPageDialogOpen, setIsPageDialogOpen] = useState(false);
  const [pageTitle, setPageTitle] = useState("");
  const [pageContent, setPageContent] = useState("");
  const [chapterNumber, setChapterNumber] = useState<number | "">("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [showAiPanel, setShowAiPanel] = useState(false);

  const openAddPage = () => {
    setEditingPage(null);
    setPageTitle("");
    setPageContent("");
    setChapterNumber(pages ? pages.length + 1 : 1);
    setShowAiPanel(false);
    setAiPrompt("");
    setIsPageDialogOpen(true);
  };

  const openEditPage = (p: any) => {
    setEditingPage(p);
    setPageTitle(p.title);
    setPageContent(p.content);
    setChapterNumber(p.chapterNumber || "");
    setShowAiPanel(false);
    setAiPrompt("");
    setIsPageDialogOpen(true);
  };

  const handleAiGenerate = () => {
    if (!aiPrompt.trim()) return;
    const contextPrompt = `Write content for a chapter titled "${pageTitle || "this chapter"}" in The Jewellery Business Audit ebook.\n\nTopic/instructions: ${aiPrompt}`;
    generateText.mutate({ data: { prompt: contextPrompt } }, {
      onSuccess: (data) => {
        setPageContent(prev => prev ? `${prev}\n\n${data.text}` : data.text);
        setAiPrompt("");
        toast({ title: "AI content generated", description: "Review and edit as needed." });
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "AI generation failed", description: err.message });
      }
    });
  };

  const handleSavePage = (e: React.FormEvent) => {
    e.preventDefault();
    const data = {
      title: pageTitle,
      content: pageContent,
      chapterNumber: chapterNumber === "" ? undefined : Number(chapterNumber),
      sortOrder: editingPage ? editingPage.sortOrder : (pages?.length || 0)
    };

    if (editingPage) {
      updatePage.mutate({ id: editingPage.id, data }, {
        onSuccess: () => {
          toast({ title: "Page updated" });
          queryClient.invalidateQueries({ queryKey: getListEbookPagesQueryKey() });
          setIsPageDialogOpen(false);
        },
        onError: (err) => {
          toast({ variant: "destructive", title: "Update failed", description: err.message });
        }
      });
    } else {
      createPage.mutate({ data }, {
        onSuccess: () => {
          toast({ title: "Page created" });
          queryClient.invalidateQueries({ queryKey: getListEbookPagesQueryKey() });
          setIsPageDialogOpen(false);
        },
        onError: (err) => {
          toast({ variant: "destructive", title: "Create failed", description: err.message });
        }
      });
    }
  };

  const handleDeletePage = (id: number) => {
    if(!confirm("Delete this page?")) return;
    deletePage.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Page deleted" });
        queryClient.invalidateQueries({ queryKey: getListEbookPagesQueryKey() });
      }
    });
  };

  if (isLoadingEbook || isLoadingPages) {
    return (
      <AdminLayout>
        <div className="flex h-64 w-full items-center justify-center">
          <Spinner className="h-8 w-8 text-primary" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="max-w-5xl mx-auto space-y-8 pb-12">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-serif font-bold text-foreground">Ebook Editor</h1>
            <p className="text-muted-foreground mt-1">Manage content, layout, and images for the publication.</p>
          </div>
          <Button onClick={handleSaveMetadata} disabled={updateEbook.isPending}>
            {updateEbook.isPending ? <><Spinner className="w-4 h-4 mr-2" />Saving...</> : "Save Global Changes"}
          </Button>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Publication Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Title</Label>
                <Input value={title} onChange={e => setTitle(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Subtitle</Label>
                <Input value={subtitle} onChange={e => setSubtitle(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Author</Label>
                <Input value={authorName} onChange={e => setAuthorName(e.target.value)} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Theme Colors</CardTitle>
              <CardDescription>Hex codes (e.g. #3b82f6)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Primary Color</Label>
                <div className="flex gap-2">
                  <Input type="color" value={primaryColor} onChange={e => setPrimaryColor(e.target.value)} className="w-12 p-1" />
                  <Input value={primaryColor} onChange={e => setPrimaryColor(e.target.value)} className="flex-1" />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Accent Color</Label>
                <div className="flex gap-2">
                  <Input type="color" value={accentColor} onChange={e => setAccentColor(e.target.value)} className="w-12 p-1" />
                  <Input value={accentColor} onChange={e => setAccentColor(e.target.value)} className="flex-1" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Cover Images */}
        <Card>
          <CardHeader>
            <CardTitle>Ebook Covers</CardTitle>
            <CardDescription>Upload front and back covers — these appear as the first and last pages when downloaded as PDF.</CardDescription>
          </CardHeader>
          <CardContent className="grid sm:grid-cols-2 gap-6">
            <ImageUploadZone 
              section="frontCover" 
              label="Front Cover" 
              currentUrl={ebook?.frontCoverUrl} 
              onUpload={handleImageUpload} 
              aspectClass="min-h-[280px]"
            />
            <ImageUploadZone 
              section="backCover" 
              label="Back Cover" 
              currentUrl={ebook?.backCoverUrl} 
              onUpload={handleImageUpload}
              aspectClass="min-h-[280px]"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Interior Images & Artwork</CardTitle>
            <CardDescription>Upload visuals for different sections of the publication interior.</CardDescription>
          </CardHeader>
          <CardContent className="grid sm:grid-cols-2 gap-6">
            <ImageUploadZone section="header" label="Header Hero" currentUrl={ebook?.headerImageUrl} onUpload={handleImageUpload} />
            <ImageUploadZone section="body" label="Body Primary" currentUrl={ebook?.bodyImageUrl} onUpload={handleImageUpload} />
            <ImageUploadZone section="sidebar" label="Sidebar Artwork" currentUrl={ebook?.sidebarImageUrl} onUpload={handleImageUpload} />
            <ImageUploadZone section="footer" label="Footer Imprint" currentUrl={ebook?.footerImageUrl} onUpload={handleImageUpload} />
          </CardContent>
        </Card>

        {/* AI Image Generator */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-primary" />
              AI Image Generator
              <Badge variant="secondary">Hugging Face SDXL</Badge>
            </CardTitle>
            <CardDescription>Generate custom images with AI and upload them to any section above.</CardDescription>
          </CardHeader>
          <CardContent>
            <AiImagePanel onSelectImage={(url) => {
              // Copy generated URL to clipboard for manual use
              navigator.clipboard?.writeText(url).catch(() => {});
              toast({ title: "Generated image URL copied!", description: "You can also right-click the preview above to save and upload it." });
            }} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Global Content</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label>Sidebar Content (Markdown/Text)</Label>
              <Textarea value={sidebarContent} onChange={e => setSidebarContent(e.target.value)} className="min-h-[120px]" />
            </div>
            <div className="space-y-2">
              <Label>Footer Content</Label>
              <Textarea value={footerContent} onChange={e => setFooterContent(e.target.value)} className="min-h-[80px]" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Chapters & Pages</CardTitle>
              <CardDescription>Manage the main flow of the ebook.</CardDescription>
            </div>
            <Button size="sm" onClick={openAddPage}><Plus className="w-4 h-4 mr-2" /> Add Page</Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {pages?.map((page) => (
                <div key={page.id} className="flex items-center justify-between p-4 border rounded-lg bg-card hover:bg-muted/30 transition-colors">
                  <div className="flex items-center gap-4">
                    <GripVertical className="w-5 h-5 text-muted-foreground cursor-grab active:cursor-grabbing" />
                    <div>
                      <h4 className="font-semibold text-foreground">
                        {page.chapterNumber !== null && <span className="text-primary mr-2">Chapter {page.chapterNumber}</span>}
                        {page.title}
                      </h4>
                      <p className="text-sm text-muted-foreground truncate max-w-md">{page.content.substring(0, 80)}...</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="icon" onClick={() => openEditPage(page)} title="Edit page">
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10" onClick={() => handleDeletePage(page.id)} title="Delete page">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
              {pages?.length === 0 && (
                <div className="text-center py-8 text-muted-foreground border rounded-lg bg-muted/10 border-dashed">
                  No pages added yet. Click "Add Page" to begin.
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Page Editor Dialog */}
        <Dialog open={isPageDialogOpen} onOpenChange={setIsPageDialogOpen}>
          <DialogContent className="max-w-3xl h-[90vh] flex flex-col">
            <form onSubmit={handleSavePage} className="flex flex-col h-full">
              <DialogHeader>
                <DialogTitle>{editingPage ? "Edit Page" : "Add Page"}</DialogTitle>
              </DialogHeader>
              <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-2">
                <div className="grid grid-cols-4 gap-4">
                  <div className="col-span-3 space-y-2">
                    <Label>Title</Label>
                    <Input value={pageTitle} onChange={e => setPageTitle(e.target.value)} required placeholder="Chapter title" />
                  </div>
                  <div className="col-span-1 space-y-2">
                    <Label>Chapter No.</Label>
                    <Input type="number" value={chapterNumber} onChange={e => setChapterNumber(e.target.value === "" ? "" : Number(e.target.value))} />
                  </div>
                </div>

                {/* AI Text Assistant */}
                <div className="rounded-lg border bg-muted/20 p-3 space-y-3">
                  <button 
                    type="button"
                    className="flex items-center gap-2 text-sm font-semibold text-primary w-full text-left"
                    onClick={() => setShowAiPanel(!showAiPanel)}
                  >
                    <Sparkles className="w-4 h-4" />
                    AI Writing Assistant
                    <Badge variant="outline" className="text-xs ml-auto">Groq · Llama 3.3</Badge>
                    <span className="text-muted-foreground text-xs">{showAiPanel ? "▲" : "▼"}</span>
                  </button>
                  {showAiPanel && (
                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <Input
                          placeholder="Describe what to write (e.g. 'tips for pricing handmade jewellery')"
                          value={aiPrompt}
                          onChange={e => setAiPrompt(e.target.value)}
                          onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleAiGenerate(); }}}
                          className="flex-1 text-sm"
                        />
                        <Button type="button" size="sm" onClick={handleAiGenerate} disabled={generateText.isPending || !aiPrompt.trim()}>
                          {generateText.isPending ? <Spinner className="w-4 h-4" /> : "Generate"}
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground">AI content will be appended to the editor below. Always review before saving.</p>
                    </div>
                  )}
                </div>

                <div className="space-y-2 flex-1 flex flex-col">
                  <Label>Content (Markdown supported)</Label>
                  <Textarea 
                    value={pageContent} 
                    onChange={e => setPageContent(e.target.value)} 
                    required 
                    className="flex-1 min-h-[300px] font-mono text-sm leading-relaxed"
                    placeholder="Write your chapter content here, or use the AI assistant above..."
                  />
                </div>
              </div>
              <DialogFooter className="pt-4 flex gap-2">
                <Button type="button" variant="outline" onClick={() => setIsPageDialogOpen(false)}>
                  <X className="w-4 h-4 mr-2" /> Cancel
                </Button>
                <Button type="submit" disabled={createPage.isPending || updatePage.isPending}>
                  {createPage.isPending || updatePage.isPending ? <><Spinner className="w-4 h-4 mr-2" />Saving...</> : (editingPage ? "Update Page" : "Create Page")}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
}
