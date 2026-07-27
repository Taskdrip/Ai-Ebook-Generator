import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { useGetEbook, useListEbookPages, useUploadEbookImage, getGetEbookQueryKey } from "@workspace/api-client-react";
import { UserLayout } from "@/components/layout/user-layout";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { ImagePlus, Download, Pencil, Check, FileDown } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";

// Customizable Image Zone for admins to swap images inline
function CustomizableImage({ src, alt, className, section, isEditing, onUpload }: { 
  src: string | null | undefined, 
  alt: string, 
  className?: string,
  section: "header" | "body" | "sidebar" | "footer",
  isEditing: boolean,
  onUpload: (section: "header" | "body" | "sidebar" | "footer", file: File) => void
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onUpload(section, e.target.files[0]);
    }
  };

  if (!isEditing && !src) return null;

  return (
    <div className={`relative group overflow-hidden ${className}`}>
      {src ? (
        <img src={src} alt={alt} className="w-full h-full object-cover transition-opacity duration-300" />
      ) : (
        <div className="w-full h-full bg-muted/20 border-2 border-dashed border-border flex items-center justify-center">
          <span className="text-sm text-muted-foreground font-medium flex items-center gap-2">
            <ImagePlus className="w-4 h-4" />
            Upload {alt}
          </span>
        </div>
      )}
      
      {isEditing && (
        <>
          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-[2px]">
            <Button 
              variant="secondary" 
              size="sm" 
              className="shadow-xl shadow-black/20"
              onClick={() => fileInputRef.current?.click()}
            >
              Change {alt}
            </Button>
          </div>
          <input 
            type="file" 
            ref={fileInputRef} 
            className="hidden" 
            accept="image/*" 
            onChange={handleChange} 
          />
        </>
      )}
    </div>
  );
}

export default function EbookReader() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const { data: ebook, isLoading: isLoadingEbook } = useGetEbook();
  const { data: pages, isLoading: isLoadingPages } = useListEbookPages();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const uploadImage = useUploadEbookImage();

  const [isEditingCustomImages, setIsEditingCustomImages] = useState(false);

  // Auto-inject CSS variables for custom colors
  useEffect(() => {
    if (ebook) {
      if (ebook.primaryColor) {
        document.documentElement.style.setProperty('--primary', hexToHsl(ebook.primaryColor));
      }
      if (ebook.accentColor) {
        document.documentElement.style.setProperty('--accent', hexToHsl(ebook.accentColor));
      }
    }
    return () => {
      document.documentElement.style.removeProperty('--primary');
      document.documentElement.style.removeProperty('--accent');
    };
  }, [ebook]);

  const handleImageUpload = (section: "header" | "body" | "sidebar" | "footer", file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target?.result as string;
      const base64Data = base64.split(",")[1];
      
      const loadingToast = toast({ title: "Uploading...", description: `Customizing ${section} image` });
      
      uploadImage.mutate({ section, data: { imageData: base64Data, mimeType: file.type } }, {
        onSuccess: () => {
          loadingToast.dismiss();
          toast({ title: "Custom image applied" });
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

  const handleDownload = () => {
    toast({ title: "Opening print dialog…", description: 'Select "Save as PDF" and enable Background Graphics for best results.' });
    setTimeout(() => window.print(), 300);
  };

  if (isLoadingEbook || isLoadingPages) {
    return (
      <UserLayout>
        <div className="flex h-64 w-full items-center justify-center">
          <Spinner className="h-8 w-8 text-primary" />
        </div>
      </UserLayout>
    );
  }

  if (!ebook) {
    return <UserLayout><div className="p-8 text-center text-muted-foreground">Publication not available.</div></UserLayout>;
  }

  // Markdown renderer: bold, italic, headings, lists
  const renderContent = (content: string) => {
    return content.split('\n\n').map((paragraph, idx) => {
      // Heading
      if (paragraph.startsWith('### ')) {
        return <h4 key={idx} className="text-xl font-serif font-bold text-foreground mb-4 mt-6">{paragraph.slice(4)}</h4>;
      }
      if (paragraph.startsWith('## ')) {
        return <h3 key={idx} className="text-2xl font-serif font-bold text-foreground mb-4 mt-8">{paragraph.slice(3)}</h3>;
      }
      if (paragraph.startsWith('# ')) {
        return <h2 key={idx} className="text-3xl font-serif font-bold text-foreground mb-6 mt-8">{paragraph.slice(2)}</h2>;
      }

      let html = paragraph.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
      html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
      
      // List
      if (paragraph.trim().startsWith('- ')) {
        const items = paragraph.trim().split('\n').filter(l => l.trim().startsWith('- ')).map(item => {
          const text = item.slice(2).replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\*(.*?)\*/g, '<em>$1</em>');
          return `<li class="ml-4 mb-2">${text}</li>`;
        }).join('');
        return <ul key={idx} className="list-disc pl-4 mb-6" dangerouslySetInnerHTML={{ __html: items }} />;
      }

      // Numbered list
      if (/^\d+\./.test(paragraph.trim())) {
        const items = paragraph.trim().split('\n').map(item => {
          const text = item.replace(/^\d+\.\s*/, '').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\*(.*?)\*/g, '<em>$1</em>');
          return `<li class="ml-4 mb-2">${text}</li>`;
        }).join('');
        return <ol key={idx} className="list-decimal pl-4 mb-6" dangerouslySetInnerHTML={{ __html: items }} />;
      }
      
      return <p key={idx} className="mb-6 leading-relaxed text-foreground/90" dangerouslySetInnerHTML={{ __html: html }} />;
    });
  };

  return (
    <UserLayout>
      {/* Toolbar — no-print */}
      <div className="py-4 flex justify-between items-center no-print">
        <div className="flex items-center gap-2">
          {isAdmin && (
            <Button
              variant={isEditingCustomImages ? "secondary" : "outline"}
              size="sm"
              onClick={() => setIsEditingCustomImages(!isEditingCustomImages)}
            >
              {isEditingCustomImages ? <><Check className="w-4 h-4 mr-1" /> Done Editing</> : <><Pencil className="w-4 h-4 mr-1" /> Customize Images</>}
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setLocation("/ebook/convert")} size="sm" className="gap-2">
            <FileDown className="w-4 h-4" />
            Export / Convert
          </Button>
          <Button onClick={handleDownload} size="sm" className="gap-2">
            <Download className="w-4 h-4" />
            Download PDF
          </Button>
        </div>
      </div>

      {/* ===== PRINT LAYOUT ===== */}

      {/* Front Cover — full first page in print */}
      {ebook.frontCoverUrl && (
        <div className="print-page-cover print-break-after">
          <img 
            src={ebook.frontCoverUrl} 
            alt="Front Cover" 
            className="w-full h-full object-cover"
            style={{ maxWidth: '100%', display: 'block' }}
          />
        </div>
      )}

      {/* Main Ebook Body */}
      <div className="bg-card shadow-sm border border-border/50 max-w-5xl mx-auto w-full my-4 sm:my-8 overflow-hidden print:shadow-none print:border-none print:my-0 print:max-w-none">
        
        {/* Header Image */}
        <CustomizableImage 
          src={ebook.headerImageUrl} 
          alt="Header" 
          section="header"
          isEditing={isEditingCustomImages}
          onUpload={handleImageUpload}
          className="w-full h-48 md:h-80 bg-muted"
        />

        <div className="flex flex-col md:flex-row">
          {/* Main Content Area */}
          <div className="flex-1 p-8 md:p-16">
            
            {/* Title Block */}
            <div className="text-center mb-16 space-y-4 print-break-inside-avoid">
              <h1 className="text-4xl md:text-6xl font-serif font-bold text-primary leading-tight tracking-tight">{ebook.title}</h1>
              <h2 className="text-xl md:text-2xl font-serif text-muted-foreground italic">{ebook.subtitle}</h2>
              <div className="w-16 h-1 bg-accent mx-auto mt-8 mb-6 rounded-full" />
              <p className="text-sm tracking-widest uppercase font-semibold text-primary/70">by {ebook.authorName}</p>
            </div>

            {/* Contents — a dedicated book front-matter page */}
            <section className="contents-page mb-16 print-break-after print-break-inside-avoid">
              <h2 className="text-3xl font-serif font-bold text-primary border-b-2 border-accent pb-3 mb-6">
                Contents
              </h2>
              <ol className="space-y-3 list-none p-0 m-0">
                {pages?.map((page, idx) => (
                  <li key={page.id} className="flex items-baseline gap-3 text-base font-serif">
                    <span className="font-bold text-accent min-w-7">{idx + 1}.</span>
                    <span>{page.chapterNumber ? `Audit ${page.chapterNumber} — ` : ""}{page.title}</span>
                  </li>
                ))}
              </ol>
            </section>

            {/* Body Image */}
            {ebook.bodyImageUrl && (
               <CustomizableImage 
               src={ebook.bodyImageUrl} 
               alt="Body Section" 
               section="body"
               isEditing={isEditingCustomImages}
               onUpload={handleImageUpload}
               className="w-full aspect-[21/9] rounded-lg mb-16 print-break-inside-avoid"
             />
            )}

            {/* Book sections */}
            <div className="prose prose-stone dark:prose-invert max-w-none prose-headings:font-serif">
              {pages?.map((page, idx) => (
                <div key={page.id} className={`mb-24 ${idx > 0 ? 'print-break-before pt-8' : ''}`}>
                  {/* Audit header + image grouped — kept together in print so the image
                      never floats to its own page. Image is capped to 220px in print CSS. */}
                  <div className="audit-header-block mb-8">
                    {page.chapterNumber && (
                      <span className="text-accent font-bold tracking-widest uppercase text-sm mb-2 block">
                        Audit {page.chapterNumber}
                      </span>
                    )}
                    <h3 className="text-3xl font-serif font-bold text-foreground mb-4">{page.title}</h3>

                    {page.imageUrl && (
                      <img
                        src={page.imageUrl}
                        alt={page.title}
                        className="audit-print-image w-full max-h-72 rounded-md object-cover mt-2 mb-6"
                      />
                    )}
                  </div>

                  <div className="text-lg font-serif">
                    {renderContent(page.content)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Sidebar — hidden in print */}
          <aside className="w-full md:w-72 lg:w-80 bg-muted/30 border-l border-border p-8 md:p-12 shrink-0 no-print">
            <CustomizableImage 
              src={ebook.sidebarImageUrl} 
              alt="Sidebar Artwork" 
              section="sidebar"
              isEditing={isEditingCustomImages}
              onUpload={handleImageUpload}
              className="w-full aspect-square rounded-full mb-8 shadow-sm border-4 border-background"
            />
            {ebook.sidebarContent && (
              <div className="prose prose-sm prose-stone dark:prose-invert font-serif italic text-muted-foreground text-center">
                {renderContent(ebook.sidebarContent)}
              </div>
            )}
          </aside>
        </div>

        {/* Footer Area */}
        <footer className="border-t border-border bg-card p-8 md:p-16 text-center print-break-inside-avoid">
          <div className="max-w-md mx-auto">
            <CustomizableImage 
                src={ebook.footerImageUrl} 
                alt="Footer Logo/Imprint" 
                section="footer"
                isEditing={isEditingCustomImages}
                onUpload={handleImageUpload}
                className="w-24 h-24 mx-auto mb-8 object-contain mix-blend-multiply dark:mix-blend-screen opacity-80"
              />
            {ebook.footerContent && (
              <div className="text-sm text-muted-foreground font-serif">
                {renderContent(ebook.footerContent)}
              </div>
            )}
            <p className="text-xs text-muted-foreground/60 mt-8 font-sans">
              &copy; {new Date().getFullYear()} {ebook.authorName}. All rights reserved.
            </p>
          </div>
        </footer>
      </div>

      {/* Back Cover — full last page in print */}
      {ebook.backCoverUrl && (
        <div className="print-page-cover print-break-before">
          <img 
            src={ebook.backCoverUrl} 
            alt="Back Cover" 
            className="w-full h-full object-cover"
            style={{ maxWidth: '100%', display: 'block' }}
          />
        </div>
      )}
    </UserLayout>
  );
}

// Helper to convert hex #ff0000 to HSL space-separated "0 100% 50%"
function hexToHsl(hex: string) {
  hex = hex.replace(/^#/, '');
  if (hex.length === 3) hex = hex[0]+hex[0]+hex[1]+hex[1]+hex[2]+hex[2];
  
  let r = parseInt(hex.substring(0, 2), 16) / 255;
  let g = parseInt(hex.substring(2, 4), 16) / 255;
  let b = parseInt(hex.substring(4, 6), 16) / 255;

  let max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) / 2;

  if (max !== min) {
    let d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}
